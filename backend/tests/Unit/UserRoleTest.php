<?php

namespace Tests\Unit;

use App\Models\User;
use PHPUnit\Framework\TestCase;

class UserRoleTest extends TestCase
{
    public function test_a_new_user_is_a_student(): void
    {
        $user = new User;

        $this->assertTrue($user->isStudent());
        $this->assertFalse($user->isAdmin());
        $this->assertFalse($user->isAccounting());
    }

    public function test_role_cannot_be_mass_assigned(): void
    {
        $this->assertTrue((new User(['role' => 'admin']))->isStudent());
    }

    public function test_staff_roles_are_recognised(): void
    {
        $this->assertTrue((new User)->forceFill(['role' => 'admin'])->isAdmin());
        $this->assertTrue((new User)->forceFill(['role' => 'accounting'])->isAccounting());
    }
}
