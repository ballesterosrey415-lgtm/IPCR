<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ipcr_form_templates', function (Blueprint $table) {
            $table->string('director_signature_path')->nullable();
            $table->string('chairperson_signature_path')->nullable();
            $table->date('approval_date')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('ipcr_form_templates', function (Blueprint $table) {
            $table->dropColumn([
                'director_signature_path',
                'chairperson_signature_path',
                'approval_date',
            ]);
        });
    }
};
