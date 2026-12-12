<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DepartmentTransaction extends Model
{
    protected $fillable = ['department_id', 'type', 'description', 'amount'];

    protected function casts(): array
    {
        return ['amount' => 'decimal:2'];
    }
}
