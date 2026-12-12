<?php

namespace Tests\Feature;

use App\Models\Booking;
use App\Models\Event;
use App\Models\Ticket;
use App\Models\TicketTier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BudgetTest extends TestCase
{
    use RefreshDatabase;

    public function test_accounting_manages_department_budgets(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'accounting']), 'web');

        $created = $this->postJson('/api/finance/departments', ['name' => 'Marketing'])
            ->assertCreated()
            ->assertJsonPath('name', 'Marketing');

        $this->postJson('/api/finance/departments', ['name' => 'Marketing'])->assertStatus(422);

        $id = $created->json('id');

        $this->postJson("/api/finance/departments/{$id}/transactions", [
            'type' => 'income', 'description' => 'Grant', 'amount' => 900,
        ])->assertCreated();

        $this->postJson("/api/finance/departments/{$id}/transactions", [
            'type' => 'expense', 'description' => 'Posters', 'amount' => 250.5,
        ])->assertCreated();

        $this->postJson("/api/finance/departments/{$id}/transactions", [
            'type' => 'expense', 'description' => 'Bad', 'amount' => 0,
        ])->assertStatus(422);

        $this->getJson('/api/finance/departments')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonCount(2, '0.transactions');
    }

    public function test_event_finance_uses_real_booking_revenue_and_saved_entries(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'accounting']), 'web');

        $event = Event::create([
            'title' => 'Finance Event', 'category' => 'Concert', 'status' => 'published',
            'date' => now()->addDays(10)->toDateString(), 'location' => 'Cairo',
            'price' => 100, 'description' => 'x', 'capacity' => 40,
        ]);
        $tier = TicketTier::create([
            'event_id' => $event->id, 'name' => 'General', 'price' => 100,
            'total_seats' => 40, 'available_seats' => 38, 'student_discount_percent' => 0,
        ]);
        $booking = Booking::create([
            'user_id' => User::factory()->create()->id,
            'booking_reference' => 'BK-TEST', 'subtotal' => 200,
            'discount_amount' => 0, 'total_amount' => 200, 'status' => 'confirmed',
        ]);
        foreach (['A1', 'A2'] as $seat) {
            Ticket::create([
                'booking_id' => $booking->id, 'event_id' => $event->id,
                'ticket_tier_id' => $tier->id, 'seat_number' => $seat,
                'ticket_reference' => 'T-'.$seat, 'status' => 'confirmed',
            ]);
        }

        $this->postJson("/api/finance/event-finance/{$event->id}/entries", [
            'type' => 'sponsor', 'description' => 'Sponsor', 'amount' => 500,
        ])->assertCreated();
        $this->postJson("/api/finance/event-finance/{$event->id}/entries", [
            'type' => 'expense', 'description' => 'Venue', 'amount' => 300,
        ])->assertCreated();

        $row = collect($this->getJson('/api/finance/event-finance')->assertOk()->json())
            ->firstWhere('id', $event->id);

        $this->assertSame(200.0, (float) $row['ticketRevenue']);
        $this->assertSame(500.0, (float) $row['sponsorship']);
        $this->assertCount(1, $row['expenses']);
    }

    public function test_students_cannot_use_budget_endpoints(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'student']), 'web');

        $this->getJson('/api/finance/departments')->assertForbidden();
        $this->getJson('/api/finance/event-finance')->assertForbidden();
    }
}
