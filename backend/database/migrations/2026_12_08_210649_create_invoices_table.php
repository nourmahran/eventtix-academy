
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_fee_id')
                ->constrained('student_fees')
                ->restrictOnDelete();

            $table->string('invoice_number')->unique();
            $table->string('description');
            $table->decimal('amount', 12, 2);
            $table->date('due_date');
            $table->enum('status', ['Unpaid', 'Paid'])->default('Unpaid');

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('invoices');
    }
};
