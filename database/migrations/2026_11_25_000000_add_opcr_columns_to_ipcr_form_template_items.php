<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ipcr_form_template_items', function (Blueprint $table) {
            $table->string('allotted_budget')->nullable();
            $table->text('divisions_accountable')->nullable();
            $table->text('actual_accomplishments')->nullable();
            $table->decimal('rating_quality', 3, 2)->nullable();
            $table->decimal('rating_efficiency', 3, 2)->nullable();
            $table->decimal('rating_timeliness', 3, 2)->nullable();
            $table->decimal('average', 3, 2)->nullable();
            $table->text('remarks')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('ipcr_form_template_items', function (Blueprint $table) {
            $table->dropColumn([
                'allotted_budget',
                'divisions_accountable',
                'actual_accomplishments',
                'rating_quality',
                'rating_efficiency',
                'rating_timeliness',
                'average',
                'remarks',
            ]);
        });
    }
};
