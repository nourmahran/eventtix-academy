<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Event;
use App\Models\Ticket;
use App\Models\TicketTier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EventTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_can_view_published_events(): void
    {
        $published = $this->createEvent(['status' => 'published']);
        $this->createEvent(['status' => 'draft']);

        $this->getJson('/api/events')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonFragment(['title' => $published->title]);
    }

    public function test_public_can_search_events_by_title_and_location(): void
    {
        $this->createEvent([
            'title' => 'Cairo Music Festival',
            'location' => 'Cairo',
            'status' => 'published',
        ]);

        $this->createEvent([
            'title' => 'Technology Summit',
            'location' => 'New Cairo',
            'status' => 'published',
        ]);

        $this->getJson('/api/events?search=Music')
            ->assertOk()
            ->assertJsonCount(1);

        $this->getJson('/api/events?search=New Cairo')
            ->assertOk()
            ->assertJsonCount(1);
    }

    public function test_public_can_filter_events_by_category(): void
    {
        $this->createEvent([
            'category' => 'Concert',
            'status' => 'published',
        ]);

        $this->createEvent([
            'category' => 'Workshop',
            'status' => 'published',
        ]);

        $this->getJson('/api/events?category=Concert')
            ->assertOk()
            ->assertJsonCount(1);
    }

    public function test_public_can_view_published_event_details(): void
    {
        $event = $this->createEvent(['status' => 'published']);

        $this->getJson('/api/events/'.$event->id)
            ->assertOk()
            ->assertJsonPath('title', $event->title);
    }

    public function test_public_cannot_view_draft_event_details(): void
    {
        $event = $this->createEvent(['status' => 'draft']);

        $this->getJson('/api/events/'.$event->id)
            ->assertNotFound();
    }

    public function test_admin_can_create_update_and_delete_events(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin, 'web')
            ->postJson('/api/events', [
                'title' => 'New Test Event',
                'category' => 'Concert',
                'status' => 'published',
                'date' => now()->addDays(20)->toDateString(),
                'location' => 'Cairo',
                'price' => 300,
                'description' => 'A test event.',
                'capacity' => 40,
            ])
            ->assertCreated()
            ->assertJsonPath('title', 'New Test Event');

        $event = Event::where('title', 'New Test Event')->firstOrFail();

        $this->putJson('/api/events/'.$event->id, [
            'title' => 'Updated Test Event',
        ])->assertOk()
            ->assertJsonPath('title', 'Updated Test Event');

        $this->deleteJson('/api/events/'.$event->id)
            ->assertOk();

        $this->assertDatabaseMissing('events', [
            'id' => $event->id,
        ]);
    }

    public function test_new_event_gets_a_ticket_tier_and_edits_keep_it_in_step(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin, 'web')
            ->postJson('/api/events', [
                'title' => 'Tier Test Event',
                'category' => 'Workshop',
                'status' => 'published',
                'date' => now()->addDays(20)->toDateString(),
                'location' => 'Cairo',
                'price' => 120,
                'description' => 'Checks the default ticket tier.',
                'capacity' => 30,
            ])
            ->assertCreated()
            ->assertJsonCount(1, 'ticket_tiers');

        $event = Event::where('title', 'Tier Test Event')->firstOrFail();

        $this->assertDatabaseHas('ticket_tiers', [
            'event_id' => $event->id,
            'total_seats' => 30,
            'available_seats' => 30,
        ]);

        $this->putJson('/api/events/'.$event->id, ['price' => 150, 'capacity' => 20])
            ->assertOk();

        $this->assertDatabaseHas('ticket_tiers', [
            'event_id' => $event->id,
            'price' => 150,
            'total_seats' => 20,
            'available_seats' => 20,
        ]);
    }

    public function test_student_cannot_manage_events(): void
    {
        $student = User::factory()->create(['role' => 'student']);
        $event = $this->createEvent();

        $this->actingAs($student, 'web')
            ->postJson('/api/events', [
                'title' => 'Unauthorized Event',
                'category' => 'Concert',
                'date' => now()->addDays(20)->toDateString(),
                'location' => 'Cairo',
                'price' => 300,
                'description' => 'A test event.',
                'capacity' => 40,
            ])->assertForbidden();

        $this->putJson('/api/events/'.$event->id, [
            'title' => 'Unauthorized Update',
        ])->assertForbidden();

        $this->deleteJson('/api/events/'.$event->id)
            ->assertForbidden();
    }

    public function test_admin_cannot_reduce_capacity_below_issued_tickets(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $student = User::factory()->create(['role' => 'student']);

        $event = $this->createEvent(['capacity' => 40]);

        $tier = TicketTier::create([
            'event_id' => $event->id,
            'name' => 'General',
            'price' => 350,
            'total_seats' => 40,
            'available_seats' => 38,
            'student_discount_percent' => 10,
        ]);

        $booking = Booking::create([
            'user_id' => $student->id,
            'booking_reference' => 'BK-TEST-001',
            'subtotal' => 700,
            'discount_amount' => 70,
            'total_amount' => 630,
            'status' => 'confirmed',
        ]);

        foreach (['A1', 'A2'] as $seat) {
            Ticket::create([
                'booking_id' => $booking->id,
                'event_id' => $event->id,
                'ticket_tier_id' => $tier->id,
                'seat_number' => $seat,
                'ticket_reference' => 'ET-TEST-'.$seat,
                'qr_code_data' => 'ET-TEST-'.$seat,
                'status' => 'confirmed',
            ]);
        }

        $this->actingAs($admin, 'web')
            ->putJson('/api/events/'.$event->id, [
                'capacity' => 1,
            ])
            ->assertUnprocessable();

        $this->assertDatabaseHas('events', [
            'id' => $event->id,
            'capacity' => 40,
        ]);
    }

    public function test_admin_cannot_delete_event_with_issued_tickets(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $student = User::factory()->create(['role' => 'student']);

        $event = $this->createEvent();

        $tier = TicketTier::create([
            'event_id' => $event->id,
            'name' => 'General',
            'price' => 350,
            'total_seats' => 40,
            'available_seats' => 39,
            'student_discount_percent' => 10,
        ]);

        $booking = Booking::create([
            'user_id' => $student->id,
            'booking_reference' => 'BK-TEST-002',
            'subtotal' => 350,
            'discount_amount' => 35,
            'total_amount' => 315,
            'status' => 'confirmed',
        ]);

        Ticket::create([
            'booking_id' => $booking->id,
            'event_id' => $event->id,
            'ticket_tier_id' => $tier->id,
            'seat_number' => 'A1',
            'ticket_reference' => 'ET-TEST-DELETE',
            'qr_code_data' => 'ET-TEST-DELETE',
            'status' => 'confirmed',
        ]);

        $this->actingAs($admin, 'web')
            ->deleteJson('/api/events/'.$event->id)
            ->assertStatus(409);

        $this->assertDatabaseHas('events', [
            'id' => $event->id,
        ]);
    }

    private function createEvent(array $overrides = []): Event
    {
        return Event::create(array_merge([
            'title' => 'Test Event',
            'category' => 'Concert',
            'status' => 'published',
            'date' => now()->addDays(10)->toDateString(),
            'location' => 'Cairo',
            'price' => 350,
            'description' => 'Test event description.',
            'capacity' => 40,
        ], $overrides));
    }
}
