<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ipcr_form_templates', function (Blueprint $table) {
            $table->string('director_name')->nullable()->default('EDNA IMELDA F. LEGAZPI');
            $table->string('chairperson_name')->nullable()->default('SHIRLEY C. AGRUPIS, Ph.D.');
        });
    }

    public function down(): void
    {
        Schema::table('ipcr_form_templates', function (Blueprint $table) {
            $table->dropColumn(['director_name', 'chairperson_name']);
        });
    }
};
