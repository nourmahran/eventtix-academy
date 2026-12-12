<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StudentFee extends Model
{
    protected $fillable = [
        'student_number',
        'student_name',
        'total_fees',
        'opening_paid_amount',
        'user_id',
    ];

    protected function casts(): array
    {
        return [
            'total_fees' => 'decimal:2',
            'opening_paid_amount' => 'decimal:2',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    public function getPaidAmountAttribute(): float
    {
        return (float) $this->opening_paid_amount
            + (float) $this->invoices()
                ->with('payments')
                ->get()
                ->sum(fn ($invoice) => $invoice->payments->sum('amount'));
    }
}
