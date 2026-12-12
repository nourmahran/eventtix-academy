<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PayrollTest extends TestCase
{
    use RefreshDatabase;

    public function test_accounting_can_generate_list_and_view_payroll(): void
    {
        $accounting = User::factory()->create(['role' => 'accounting']);
        $this->actingAs($accounting, 'web');

        $this->postJson('/api/finance/payroll/employees', [
            'name' => 'Test Lecturer',
            'position' => 'Lecturer',
            'basicSalary' => 5000,
            'allowances' => 500,
            'deductions' => 200,
        ])->assertCreated();

        $run = $this->postJson('/api/finance/payroll/runs', ['month' => '2026-12'])
            ->assertCreated()
            ->assertJsonPath('payroll.month', '2026-12');

        $id = $run->json('payroll.id');

        $this->getJson('/api/finance/payroll/runs')
            ->assertOk()
            ->assertJsonCount(1, 'runs');

        $this->getJson('/api/finance/payroll/runs/'.$id)
            ->assertOk()
            ->assertJsonPath('payroll.month', '2026-12');

        $this->postJson('/api/finance/payroll/runs', ['month' => '2026-12'])
            ->assertStatus(422);
    }

    public function test_student_cannot_use_payroll(): void
    {
        $student = User::factory()->create(['role' => 'student']);

        $this->actingAs($student, 'web')
            ->getJson('/api/finance/payroll/runs')
            ->assertForbidden();
    }
}
