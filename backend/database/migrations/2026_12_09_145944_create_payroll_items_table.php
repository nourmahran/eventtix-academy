
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payroll_items', function (Blueprint $table) {
            $table->id();

            $table->foreignId('payroll_run_id')
                ->constrained('payroll_runs')
                ->cascadeOnDelete();

            // Nullable so historical records survive employee deletion.
            $table->foreignId('employee_id')
                ->nullable()
                ->constrained('employees')
                ->nullOnDelete();

            // Employee information snapshot.
            $table->string('employee_number', 30);
            $table->string('employee_name');
            $table->string('position');

            // Salary snapshot.
            $table->decimal('basic_salary', 12, 2);
            $table->decimal('regular_allowances', 12, 2)->default(0);
            $table->decimal('event_allowances', 12, 2)->default(0);
            $table->decimal('deductions', 12, 2)->default(0);
            $table->decimal('net_salary', 12, 2);

            // Payment tracking.
            $table->string('payment_status')->default('Pending');

            $table->timestamps();

            $table->index(['payroll_run_id', 'employee_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payroll_items');
    }
};
