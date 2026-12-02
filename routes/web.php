<?php

use App\Http\Controllers\Api\PromotionController;
use App\Http\Controllers\CartController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\CheckoutController;
use App\Http\Controllers\CheckoutRecoveryController;
use App\Http\Controllers\ContactController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GuestOrderController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\Newsletter\NewsletterController;
use App\Http\Controllers\PageController;
use App\Http\Controllers\ProductsController;
use App\Http\Controllers\RestockUnsubscribeController;
use App\Http\Controllers\ReviewController;
use App\Http\Controllers\WishlistController;
use App\Shipping\Tracking\Http\TrackingWebhookController;
use App\Support\Locales;
use Artesaos\SEOTools\Facades\SEOMeta;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Session;
use Inertia\Inertia;
use Laravel\Cashier\Http\Controllers\WebhookController as CashierWebhookController;

Route::get('/', [HomeController::class, 'index'])->name('home');

Route::get('/products', [ProductsController::class, 'index'])->name('products');
Route::get('/products/{slug}', [ProductsController::class, 'show'])->name('products.show');

// Category routes
Route::get('/categories/{slug}', [CategoryController::class, 'show'])->name('categories.show');

// Cart routes
Route::get('/cart', [CartController::class, 'index'])->name('cart');
Route::post('/cart/add', [CartController::class, 'add'])->name('cart.add');
Route::put('/cart/items/{cartItem}', [CartController::class, 'update'])->name('cart.update');
Route::delete('/cart/items/{cartItem}', [CartController::class, 'remove'])->name('cart.remove');
Route::delete('/cart/clear', [CartController::class, 'clear'])->name('cart.clear');
Route::get('/cart/count', [CartController::class, 'count'])->name('cart.count');
// Each try costs a Stripe lookup and reveals whether a code exists, so tries are limited
Route::post('/cart/apply-coupon', [CartController::class, 'applyCoupon'])->middleware('throttle:10,1')->name('cart.apply-coupon');
Route::delete('/cart/remove-coupon', [CartController::class, 'removeCoupon'])->name('cart.remove-coupon');

// CSRF token endpoint for AJAX requests
Route::get('/csrf-token', function () {
    return response()->json(['token' => csrf_token()]);
})->name('csrf.token');

// Generic checkout route - redirects to checkout details page
Route::get('/checkout', function (Request $request) {
    if ($request->user()) {
        return redirect()->route('checkout.details');
    } else {
        return redirect()->route('guest.checkout.details');
    }
})->name('checkout');

// Checkout details pages (new intermediate step)
Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/checkout/details', [CheckoutController::class, 'showDetails'])->name('checkout.details');
});

Route::get('/guest/checkout/details', [CheckoutController::class, 'showGuestDetails'])->name('guest.checkout.details');

// Add missing guest checkout route that redirects to details
Route::get('/guest/checkout', function (Request $request) {
    return redirect()->route('guest.checkout.details');
})->name('guest.checkout.redirect');

// Cart-based checkout routes (bridges cart workflow with Cashier)
Route::middleware(['auth', 'verified'])->group(function () {
    Route::post('/checkout/cart', [CheckoutController::class, 'cartCheckout'])->name('checkout.cart');
});

// Guest cart checkout
Route::post('/guest/checkout/cart', [CheckoutController::class, 'guestCartCheckout'])->name('guest.cart.checkout');

// Success and cancel pages - accessible to both authenticated and guest users
Route::get('/checkout/success', [CheckoutController::class, 'success'])->name('checkout.success');
Route::get('/checkout/cancel', [CheckoutController::class, 'cancel'])->name('checkout.cancel');

// "Complete your order" link of the abandoned-checkout reminder (signed, 7 days): rebuilds the cart
Route::get('/checkout/recover/{snapshot}', CheckoutRecoveryController::class)->middleware(['signed', 'throttle:30,1'])->name('checkout.recover');

// Order-status page for guests, reached through the signed link in the emails (Order::publicUrl())
Route::get('/orders/{order}', [GuestOrderController::class, 'show'])
    ->middleware('throttle:60,1')
    ->name('orders.guest.show');

// Unsubscribe from back-in-stock emails (signed link): GET asks to confirm, only POST acts (page button or RFC 8058
// one-click from mail clients; CSRF-exempt, the signature protects it)
Route::match(['get', 'post'], '/restock/unsubscribe/{user}', RestockUnsubscribeController::class)
    ->whereNumber('user')
    ->middleware('throttle:30,1')
    ->name('restock.unsubscribe');

// Remove test route since it was causing Inertia issues

// Stripe webhook. Cashier's own routes are disabled (Cashier::ignoreRoutes() in AppServiceProvider::register) so that
// its public payment page (/stripe/payment/{id}) does not exist; only the webhook is declared here, exactly as the
// package does (same controller; its constructor adds VerifyWebhookSignature when STRIPE_WEBHOOK_SECRET is set, and
// StripeWebhookListener refuses every event in production without a secret). Like the package's route it runs without
// the web group (no session / cookies); it is also listed in the CSRF exceptions in bootstrap/app.php.
// Configure in the Stripe Dashboard to point to: /stripe/webhook
Route::post('stripe/webhook', [CashierWebhookController::class, 'handleWebhook'])
    ->withoutMiddleware('web')
    ->name('cashier.webhook');

// Carrier tracking webhooks. Only drivers implementing SupportsWebhooks answer (404 otherwise), the driver
// authenticates the request; CSRF-exempt in bootstrap/app.php. See .ai/rules/shipping.md.
Route::post('/webhooks/tracking/{driver}', TrackingWebhookController::class)
    ->where('driver', '[A-Za-z0-9_-]+')
    ->middleware('throttle:120,1')
    ->name('webhooks.tracking');

Route::get('/about', [PageController::class, 'about'])->name('about');

Route::get('/cylinder-heads', [PageController::class, 'cylinderHeads'])->name('cylinder-heads');

Route::get('/contact', [ContactController::class, 'index'])->name('contact');
Route::post('/contact', [ContactController::class, 'store'])->middleware('throttle:5,1')->name('contact.store');

Route::get('/privacy', [PageController::class, 'privacy'])->name('privacy');

Route::get('/cookies', [PageController::class, 'cookies'])->name('cookies');

Route::get('/shipping-returns', [PageController::class, 'shippingReturns'])->name('shipping-returns');

Route::get('/terms', [PageController::class, 'terms'])->name('terms');

Route::get('/faq', [PageController::class, 'faq'])->name('faq');

// Newsletter: sign-up + double opt-in (only while newsletter.enabled), unsubscribe (always; signed link from every
// marketing email; the POST is also the RFC 8058 one-click target, CSRF-exempt in bootstrap/app.php)
Route::post('/newsletter/subscribe', [NewsletterController::class, 'subscribe'])->middleware('throttle:5,1')->name('newsletter.subscribe');
Route::get('/newsletter/confirm/{token}', [NewsletterController::class, 'showConfirm'])->middleware('throttle:30,1')->name('newsletter.confirm');
Route::post('/newsletter/confirm/{token}', [NewsletterController::class, 'confirm'])->middleware('throttle:10,1')->name('newsletter.confirm.store');
Route::get('/newsletter/unsubscribe/{subscriber}', [NewsletterController::class, 'showUnsubscribe'])->middleware(['signed', 'throttle:60,1'])->name('newsletter.unsubscribe');
Route::post('/newsletter/unsubscribe/{subscriber}', [NewsletterController::class, 'unsubscribe'])->middleware(['signed', 'throttle:60,1'])->name('newsletter.unsubscribe.store');

// API routes for AJAX calls
Route::prefix('api')->group(function () {
    Route::post('/promotion/validate', [PromotionController::class, 'validate'])->middleware('throttle:10,1')->name('api.promotion.validate');
});

Route::get('/api/translations/{locale}', function ($locale) {
    if (! Locales::isSupported($locale)) {
        $locale = Locales::fallback();
    }

    // English fills in any key the locale lacks (Locales::translations)
    $translations = Locales::translations($locale);

    if ($translations === []) {
        return response()->json(['error' => 'Translations not found'], 404);
    }

    return response()->json($translations);
})->name('translations');

// Language switching route
Route::post('/change-language', function (Request $request) {
    $locale = $request->input('locale');
    if (Locales::isSupported($locale)) {
        Session::put('locale', $locale);
        App::setLocale($locale);
    }

    return back();
})->name('change-language');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', function () {
        // Set noindex for user dashboard
        SEOMeta::addMeta('robots', 'noindex,nofollow', 'name');
        SEOMeta::setTitle('Dashboard – '.settings('store.name'));

        // Redirect admin users to admin dashboard
        if (auth()->user()->isAdmin()) {
            return redirect()->route('admin.dashboard');
        }

        $user = auth()->user();

        // Get recent orders with items and products
        $recentOrders = $user->orders()
            ->with(['orderItems.product', 'orderItems.size', 'orderItems.productVariant', 'trackingEvents'])
            ->latest()
            ->limit(5)
            ->get()
            ->map(function ($order) {
                // Whitelisted fields only: the order row also holds internal notes and Stripe ids
                $orderData = $order->toCustomerArray() + $order->customerTrackingArray();
                $orderData['total'] = $order->total_amount; // Add alias for backward compatibility
                $orderData['order_items'] = $order->orderItems->map(function ($item) {
                    return [
                        'id' => $item->id,
                        'order_id' => $item->order_id,
                        'product_id' => $item->product_id,
                        'product_name' => $item->product_name,
                        'variant_name' => $item->productVariant?->name,
                        'quantity' => $item->quantity,
                        'price' => (float) $item->price,
                        'total' => (float) $item->total,
                        'product' => $item->product ? [
                            'id' => $item->product->id,
                            'name' => $item->product->name,
                            'slug' => $item->product->slug,
                            'image_url' => $item->product->image_url,
                        ] : null,
                        'size' => $item->size,
                    ];
                })->toArray();

                return $orderData;
            });

        // Calculate order statistics
        $orderStats = [
            'total' => $user->orders()->count(),
            'pending' => $user->orders()->where('status', 'pending')->count(),
            'completed' => $user->orders()->where('status', 'delivered')->count(),
        ];

        // Get wishlist count and items
        $wishlistItems = $user->wishlist()
            ->with('product')
            ->limit(5)
            ->get()
            ->map(function ($wishlistItem) {
                return [
                    'id' => $wishlistItem->id,
                    'product' => [
                        'id' => $wishlistItem->product->id,
                        'name' => $wishlistItem->product->name,
                        'slug' => $wishlistItem->product->slug,
                        'price' => (float) $wishlistItem->product->price,
                        'image' => $wishlistItem->product->image_url,
                        'rating' => $wishlistItem->product->rating ?? null,
                    ],
                ];
            });

        $wishlistCount = $user->wishlist()->count();

        return Inertia::render('Dashboard/Dashboard', [
            'recentOrders' => $recentOrders,
            'orderStats' => $orderStats,
            'wishlistItems' => $wishlistItems,
            'wishlistCount' => $wishlistCount,
        ]);
    })->name('dashboard');
    Route::get('dashboard/orders', [DashboardController::class, 'orders'])->name('orders.index');
    Route::get('dashboard/wishlist', [DashboardController::class, 'wishlist'])->name('wishlist.index');
    Route::delete('dashboard/wishlist/{wishlist}', [WishlistController::class, 'destroy'])->name('wishlist.destroy');

    // Wishlist API-like routes for AJAX calls with CSRF protection
    Route::post('wishlist/toggle', [WishlistController::class, 'toggle'])->name('wishlist.toggle');
    Route::post('wishlist/add', [WishlistController::class, 'store'])->name('wishlist.store');
    Route::delete('wishlist/remove', [WishlistController::class, 'destroyByProduct'])->name('wishlist.remove');
    Route::post('wishlist/check', [WishlistController::class, 'check'])->name('wishlist.check');
    Route::get('wishlist/count', [WishlistController::class, 'count'])->name('wishlist.count');

    // Review routes
    Route::get('reviews', [ReviewController::class, 'index'])->name('reviews.index');
    Route::get('reviews/create/{product}', [ReviewController::class, 'create'])->name('reviews.create');
    Route::post('reviews', [ReviewController::class, 'store'])->name('reviews.store');
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
require __DIR__.'/admin.php';

Route::get('/robots.txt', function () {
    // Only production may be indexed: the sandbox is publicly reachable.
    $content = app()->isProduction() ? 'User-agent: *
Disallow: /admin/
Disallow: /dashboard/
Disallow: /cart/
Disallow: /checkout/
Disallow: /api/

# Allow all other pages
Allow: /

# Sitemap location
Sitemap: '.url('/sitemap.xml') : "User-agent: *\nDisallow: /";

    return response($content)
        ->header('Content-Type', 'text/plain');
})->name('robots');

// Fallback route for 404 errors - must be last. The status is 404 (not a soft 404), for Inertia visits too.
Route::fallback(function (Request $request) {
    return Inertia::render('Errors/NotFound')->toResponse($request)->setStatusCode(404);
});
