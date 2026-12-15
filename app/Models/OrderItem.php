<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderItem extends Model
{
    use HasFactory;

    protected $fillable = [
        'order_id',
        'product_id', // Can be null for guest orders where we don't have a proper product reference
        'product_variant_id',
        'product_name',
        'variant_name', // as sold: survives the variant being renamed or deleted (product_variant_id is then null)
        'size_id',
        'quantity',
        'price',
        'total',
        'oversold_qty',
        'restocked_qty',
    ];

    /** Internal: shown to admins only (Admin\OrdersController::show). */
    protected $hidden = ['oversold_qty', 'restocked_qty'];

    protected $casts = [
        'oversold_qty' => 'integer',
        'restocked_qty' => 'integer',
        'price' => 'decimal:2',
        'total' => 'decimal:2',
        'quantity' => 'integer',
    ];

    // Relationships
    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class)->withDefault([
            'id' => $this->product_id,
            'name' => $this->product_name ?? 'Unknown Product',
            'price' => $this->price,
            'image_url' => null,
        ]);
    }

    public function size(): BelongsTo
    {
        return $this->belongsTo(Size::class);
    }

    public function productVariant(): BelongsTo
    {
        return $this->belongsTo(ProductVariant::class);
    }

    // Accessors
    public function getCalculatedTotalAttribute(): float
    {
        return $this->quantity * $this->price;
    }

    // Check if the stored total matches calculated total
    public function getIsTotalCorrectAttribute(): bool
    {
        return abs($this->total - $this->calculated_total) < 0.01;
    }
}
