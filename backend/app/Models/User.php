
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use HasFactory, Notifiable, SoftDeletes;

    protected $attributes = ['role' => 'student'];

    protected $fillable = [
        'name',
        'username',
        'preferences',
        'profile_picture',
        'sample_card',
        'email',
        'password',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'preferences' => 'array',
            'event_updates_subscribed_at' => 'datetime',
        ];
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function isAccounting(): bool
    {
        return $this->role === 'accounting';
    }

    public function isStudent(): bool
    {
        return $this->role === 'student';
    }

    // Member 2: Bookings relationship
    public function bookings(): HasMany
    {
        return $this->hasMany(Booking::class);
    }

    // Member 3: Student Fees relationship
    public function studentFee(): HasOne
    {
        return $this->hasOne(StudentFee::class);
    }
}
