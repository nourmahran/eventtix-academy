<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TicketTier extends Model
{
    protected $fillable = [
        'event_id',
        'name',
        'price',
        'total_seats',
        'available_seats',
        'student_discount_percent',
    ];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'total_seats' => 'integer',
            'available_seats' => 'integer',
            'student_discount_percent' => 'integer',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
