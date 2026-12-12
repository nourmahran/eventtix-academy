<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Event extends Model
{
    protected $fillable = [
        'title',
        'category',
        'status',
        'date',
        'time',
        'location',
        'price',
        'image',
        'description',
        'capacity',
    ];

    protected function casts(): array
    {
        return [
            'date' => 'date',
            'price' => 'decimal:2',
            'capacity' => 'integer',
        ];
    }

    public function ticketTiers(): HasMany
    {
        return $this->hasMany(TicketTier::class);
    }
}
