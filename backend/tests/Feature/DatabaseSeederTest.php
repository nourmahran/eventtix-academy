<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use RuntimeException;
use Tests\TestCase;

class DatabaseSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_seeding_creates_one_account_per_role_and_can_be_repeated(): void
    {
        config(['eventtix.demo_password' => 'Seed-Test-Only!1']);

        $this->seed();
        $this->seed();

        $this->assertSame(3, User::count());
        $this->assertEqualsCanonicalizing(['admin', 'accounting', 'student'], User::pluck('role')->all());
    }

    public function test_seeding_without_a_password_creates_nothing(): void
    {
        config(['eventtix.demo_password' => null]);

        try {
            $this->seed();
            $this->fail('Seeding should require a password.');
        } catch (RuntimeException) {
            $this->assertSame(0, User::count());
        }
    }
}
