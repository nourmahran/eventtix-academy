<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->string('status')->default('Unpaid')->change();
        });
    }

    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->string('status')->default('Unpaid')->change();
        });

        \Illuminate\Support\Facades\DB::table('invoices')
            ->where('status', 'Partial')
            ->update(['status' => 'Unpaid']);
    }
};
