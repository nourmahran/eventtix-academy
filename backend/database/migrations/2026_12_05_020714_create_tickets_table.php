
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tickets', function (Blueprint $table) {
            $table->id();

            $table->foreignId('booking_id')
                ->constrained()
                ->cascadeOnDelete();
            $table->foreignId('event_id')
                ->constrained()
                ->restrictOnDelete();

            $table->foreignId('ticket_tier_id')
                ->constrained()
                ->restrictOnDelete();

            $table->string('seat_number', 5);
            $table->string('ticket_reference')->unique();
            $table->text('qr_code_data')->nullable();

            $table->string('status')->default('confirmed');

            $table->timestamps();

            $table->unique(['event_id', 'seat_number']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tickets');
    }
};
