<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use RuntimeException;

class DatabaseSeeder extends Seeder
{
    /**
     * Creates one demo account per role. Existing accounts are never changed.
     */
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            throw new RuntimeException('Demo accounts can only be seeded locally.');
        }

        $password = (string) config('eventtix.demo_password');
        if (strlen($password) < 8) {
            throw new RuntimeException('Set EVENTTIX_DEMO_PASSWORD (at least 8 characters) before seeding.');
        }

        foreach (['admin', 'accounting', 'student'] as $role) {
            $email = "demo-{$role}@example.test";
            if (User::withTrashed()->where('email', $email)->exists()) {
                continue;
            }

            (new User)->forceFill([
                'name' => 'Demo '.ucfirst($role),
                'username' => "demo_{$role}",
                'email' => $email,
                'password' => $password,
                'role' => $role,
            ])->save();
        }
    }
}
