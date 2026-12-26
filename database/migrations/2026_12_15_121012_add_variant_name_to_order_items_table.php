<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Order lines keep the variant name they were sold with: a deleted variant nulls product_variant_id and a renamed
     * one would rewrite history. Existing lines are filled from the variant as it is now (deleted ones stay null).
     */
    public function up(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->string('variant_name')->nullable()->after('product_name');
        });

        DB::statement('UPDATE order_items SET variant_name = (SELECT name FROM product_variants WHERE product_variants.id = order_items.product_variant_id) WHERE product_variant_id IS NOT NULL');
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('order_items', function (Blueprint $table) {
            $table->dropColumn('variant_name');
        });
    }
};
