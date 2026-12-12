<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EventFinanceEntry extends Model
{
    protected $fillable = ['event_id', 'type', 'description', 'amount'];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2'];
    }
}
