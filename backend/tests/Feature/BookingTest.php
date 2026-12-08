<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Event;
use App\Models\Ticket;
use App\Models\TicketTier;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class BookingTest extends TestCase
{
    use RefreshDatabase;

    public function test_student_can_book_seats_and_receive_student_discount(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        [$event, $tier] = $this->createEventAndTier();

        $response = $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1'],
        ]);

        $response->assertCreated()
            ->assertJsonPath('message', 'Booking created successfully.')
            ->assertJsonPath('booking.total_amount', '315.00');

        $this->assertDatabaseHas('bookings', [
            'user_id' => $student->id,
            'subtotal' => 350,
            'discount_amount' => 35,
            'total_amount' => 315,
        ]);

        $this->assertDatabaseHas('tickets', [
            'event_id' => $event->id,
            'seat_number' => 'A1',
        ]);

        $this->assertDatabaseHas('ticket_tiers', [
            'id' => $tier->id,
            'available_seats' => 39,
        ]);
    }

    public function test_each_ticket_receives_a_unique_svg_qr_code(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        [$event, $tier] = $this->createEventAndTier();

        $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1', 'A2'],
        ])->assertCreated();

        $tickets = Ticket::where('event_id', $event->id)->get();

        $this->assertCount(2, $tickets);

        foreach ($tickets as $ticket) {
            $this->assertNotNull($ticket->qr_code_data);
            $this->assertStringContainsString('<svg', $ticket->qr_code_data);
            $this->assertStringContainsString('<path', $ticket->qr_code_data);
        }

        $this->assertNotSame(
            $tickets[0]->qr_code_data,
            $tickets[1]->qr_code_data
        );
    }

    public function test_guest_cannot_create_a_booking(): void
    {
        [$event, $tier] = $this->createEventAndTier();

        $this->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1'],
        ])->assertUnauthorized();

        $this->assertDatabaseCount('bookings', 0);
    }

    public function test_student_cannot_book_an_already_booked_seat(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        [$event, $tier] = $this->createEventAndTier();

        $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1'],
        ])->assertCreated();

        $this->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1'],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('selected_seats');

        $this->assertDatabaseCount('bookings', 1);
        $this->assertDatabaseCount('tickets', 1);
    }

    public function test_student_cannot_book_an_event_that_has_already_passed(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        [$event, $tier] = $this->createEventAndTier();

        $event->update([
            'date' => now()->subDay()->toDateString(),
        ]);

        $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1'],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('event_id');

        $this->assertDatabaseCount('bookings', 0);
        $this->assertDatabaseHas('ticket_tiers', [
            'id' => $tier->id,
            'available_seats' => 40,
        ]);
    }

    public function test_student_can_book_multiple_seats_in_one_booking(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        [$event, $tier] = $this->createEventAndTier();

        $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1', 'A2'],
        ])->assertCreated()
            ->assertJsonPath('booking.subtotal', '700.00')
            ->assertJsonPath('booking.discount_amount', '70.00')
            ->assertJsonPath('booking.total_amount', '630.00');

        $this->assertDatabaseCount('bookings', 1);
        $this->assertDatabaseCount('tickets', 2);

        $this->assertDatabaseHas('tickets', [
            'event_id' => $event->id,
            'seat_number' => 'A1',
        ]);

        $this->assertDatabaseHas('tickets', [
            'event_id' => $event->id,
            'seat_number' => 'A2',
        ]);

        $this->assertDatabaseHas('ticket_tiers', [
            'id' => $tier->id,
            'available_seats' => 38,
        ]);
    }

    public function test_student_cannot_book_invalid_seat_numbers(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        [$event, $tier] = $this->createEventAndTier();

        $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['F1'],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('selected_seats.0');

        $this->assertDatabaseCount('bookings', 0);
        $this->assertDatabaseCount('tickets', 0);
    }

    public function test_student_cannot_use_a_ticket_tier_from_another_event(): void
    {
        $student = User::factory()->create(['role' => 'student']);

        [$eventOne] = $this->createEventAndTier();
        [$eventTwo, $tierTwo] = $this->createEventAndTier();

        $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $eventOne->id,
            'ticket_tier_id' => $tierTwo->id,
            'selected_seats' => ['A1'],
        ])->assertNotFound();

        $this->assertDatabaseCount('bookings', 0);
        $this->assertDatabaseCount('tickets', 0);
    }

    public function test_student_cannot_book_more_seats_than_are_available(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        [$event, $tier] = $this->createEventAndTier();

        $tier->update(['available_seats' => 1]);

        $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1', 'A2'],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('selected_seats');

        $this->assertDatabaseCount('bookings', 0);
        $this->assertDatabaseCount('tickets', 0);

        $this->assertDatabaseHas('ticket_tiers', [
            'id' => $tier->id,
            'available_seats' => 1,
        ]);
    }

    public function test_database_rejects_duplicate_seats_for_the_same_event(): void
    {
        $student = User::factory()->create();
        [$event, $tier] = $this->createEventAndTier();

        $booking = Booking::create([
            'user_id' => $student->id,
            'booking_reference' => 'BK-TEST-001',
            'subtotal' => 350,
            'discount_amount' => 0,
            'total_amount' => 350,
            'status' => 'confirmed',
        ]);

        $ticketData = [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'seat_number' => 'A1',
            'ticket_reference' => 'ET-TEST-001',
            'qr_code_data' => 'ET-TEST-001',
            'status' => 'confirmed',
        ];

        $booking->tickets()->create($ticketData);

        $this->expectException(QueryException::class);

        $booking->tickets()->create([
            ...$ticketData,
            'ticket_reference' => 'ET-TEST-002',
            'qr_code_data' => 'ET-TEST-002',
        ]);
    }

    public function test_student_cannot_book_a_seat_beyond_event_capacity(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        [$event, $tier] = $this->createEventAndTier();

        $event->update(['capacity' => 4]);

        $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A5'],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('selected_seats');

        $this->assertDatabaseCount('bookings', 0);
        $this->assertDatabaseCount('tickets', 0);
    }

    public function test_student_cannot_book_a_cancelled_event(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        [$event, $tier] = $this->createEventAndTier();

        $event->update(['status' => 'cancelled']);

        $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1'],
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('event_id');

        $this->assertDatabaseCount('bookings', 0);
        $this->assertDatabaseCount('tickets', 0);
    }

    public function test_students_can_only_view_their_own_bookings(): void
    {
        $studentOne = User::factory()->create(['role' => 'student']);
        $studentTwo = User::factory()->create(['role' => 'student']);

        [$event, $tier] = $this->createEventAndTier();

        $this->actingAs($studentOne, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1'],
        ])->assertCreated();

        $this->getJson('/api/bookings')
            ->assertOk()
            ->assertJsonCount(1, 'bookings');

        Auth::forgetGuards();

        $this->actingAs($studentTwo, 'web')->getJson('/api/bookings')
            ->assertOk()
            ->assertJsonCount(0, 'bookings');
    }

    public function test_student_cannot_view_another_students_booking_details(): void
    {
        $studentOne = User::factory()->create(['role' => 'student']);
        $studentTwo = User::factory()->create(['role' => 'student']);

        [$event, $tier] = $this->createEventAndTier();

        $this->actingAs($studentOne, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1'],
        ])->assertCreated();

        $booking = Booking::firstOrFail();

        Auth::forgetGuards();

        $this->actingAs($studentTwo, 'web')
            ->getJson('/api/bookings/'.$booking->id)
            ->assertForbidden();
    }

    public function test_student_can_cancel_their_own_booking(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        [$event, $tier] = $this->createEventAndTier();

        $response = $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1', 'A2'],
        ]);

        $response->assertCreated();

        $booking = Booking::firstOrFail();

        $this->deleteJson('/api/bookings/'.$booking->id)
            ->assertOk()
            ->assertJsonPath('message', 'Booking cancelled successfully.');

        $this->assertDatabaseHas('bookings', [
            'id' => $booking->id,
            'status' => 'cancelled',
        ]);
    }

    public function test_cancelling_booking_restores_available_seats(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        [$event, $tier] = $this->createEventAndTier();

        $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1', 'A2'],
        ])->assertCreated();

        $booking = Booking::firstOrFail();

        $this->assertDatabaseHas('ticket_tiers', [
            'id' => $tier->id,
            'available_seats' => 38,
        ]);

        $this->deleteJson('/api/bookings/'.$booking->id)
            ->assertOk();

        $this->assertDatabaseHas('ticket_tiers', [
            'id' => $tier->id,
            'available_seats' => 40,
        ]);
    }

    public function test_cancelling_booking_marks_its_tickets_as_cancelled(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        [$event, $tier] = $this->createEventAndTier();

        $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1', 'A2'],
        ])->assertCreated();

        $booking = Booking::firstOrFail();

        $this->deleteJson('/api/bookings/'.$booking->id)
            ->assertOk();

        $this->assertDatabaseHas('tickets', [
            'booking_id' => $booking->id,
            'status' => 'cancelled',
        ]);

        $this->assertSame(
            2,
            Ticket::where('booking_id', $booking->id)
                ->where('status', 'cancelled')
                ->count()
        );
    }

    public function test_student_cannot_cancel_another_students_booking(): void
    {
        $studentOne = User::factory()->create(['role' => 'student']);
        $studentTwo = User::factory()->create(['role' => 'student']);

        [$event, $tier] = $this->createEventAndTier();

        $this->actingAs($studentOne, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1'],
        ])->assertCreated();

        $booking = Booking::firstOrFail();

        Auth::forgetGuards();

        $this->actingAs($studentTwo, 'web')
            ->deleteJson('/api/bookings/'.$booking->id)
            ->assertForbidden();

        $this->assertDatabaseHas('bookings', [
            'id' => $booking->id,
            'status' => 'confirmed',
        ]);

        $this->assertDatabaseHas('ticket_tiers', [
            'id' => $tier->id,
            'available_seats' => 39,
        ]);
    }

    public function test_student_cannot_cancel_the_same_booking_twice(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        [$event, $tier] = $this->createEventAndTier();

        $this->actingAs($student, 'web')->postJson('/api/bookings', [
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'selected_seats' => ['A1'],
        ])->assertCreated();

        $booking = Booking::firstOrFail();

        $this->deleteJson('/api/bookings/'.$booking->id)
            ->assertOk();

        $this->deleteJson('/api/bookings/'.$booking->id)
            ->assertUnprocessable();

        $this->assertDatabaseHas('ticket_tiers', [
            'id' => $tier->id,
            'available_seats' => 40,
        ]);
    }

    private function createEventAndTier(): array
    {
        $event = Event::create([
            'title' => 'Test Event',
            'category' => 'Concert',
            'status' => 'published',
            'date' => now()->addDays(10)->toDateString(),
            'location' => 'Cairo',
            'description' => 'Test event description',
            'price' => 350,
            'capacity' => 40,
        ]);

        $tier = TicketTier::create([
            'event_id' => $event->id,
            'name' => 'General',
            'price' => 350,
            'total_seats' => 40,
            'available_seats' => 40,
            'student_discount_percent' => 10,
        ]);

        return [$event, $tier];
    }
}
