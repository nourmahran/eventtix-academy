<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Employee extends Model
{
    protected $fillable = [
        'employee_number',
        'name',
        'position',
        'basic_salary',
        'allowances',
        'deductions',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'basic_salary' => 'decimal:2',
            'allowances' => 'decimal:2',
            'deductions' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function eventAllowances(): HasMany
    {
        return $this->hasMany(EventAllowance::class);
    }

public function payrollItems(): HasMany
{
    return $this->hasMany(PayrollItem::class);
}

public function payrollPayments(): HasMany
{
    return $this->hasManyThrough(
        SalaryPayment::class,
        PayrollItem::class
    );
   }

}
