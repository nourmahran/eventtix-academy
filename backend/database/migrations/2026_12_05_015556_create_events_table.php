
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('events', function (Blueprint $table) {
            $table->id();

            $table->string('title');
            $table->string('category');
            $table->string('status')->default('draft');
            $table->date('date');
            $table->time('time')->nullable();
            $table->string('location');
            $table->decimal('price', 10, 2);
            $table->string('image')->nullable();
            $table->text('description');
            $table->unsignedSmallInteger('capacity');

            $table->timestamps();

            $table->index(['date', 'category']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('events');
    }
};
