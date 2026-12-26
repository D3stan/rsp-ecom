<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Services\MarkdownRenderer;
use App\Support\CatalogPagination;
use Artesaos\SEOTools\Facades\JsonLd;
use Artesaos\SEOTools\Facades\OpenGraph;
use Artesaos\SEOTools\Facades\SEOMeta;
use Artesaos\SEOTools\Facades\TwitterCard;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class ProductsController extends Controller
{
    /**
     * Display a listing of products with search, filters, and pagination.
     */
    public function index(Request $request): Response
    {
        // Set SEO for products listing page
        $pageTitle = 'Products';
        $metaDescription = 'Shop LED headlights, angel eye lights and motorcycle lighting accessories for motard and enduro bikes. Prices include VAT.';

        if ($search = $request->get('search')) {
            $pageTitle = "Search results for '{$search}'";
            $metaDescription = "Search results for '{$search}' - Find the products you're looking for.";
        }

        $seoCategory = null;
        if ($categorySlug = $request->get('category')) {
            $seoCategory = Category::where('slug', $categorySlug)->first();
            if ($seoCategory) {
                $pageTitle = $seoCategory->name.' Products';
                $metaDescription = $seoCategory->description ?? "Browse our {$seoCategory->name} collection. Find the perfect products in this category.";
            }
        }

        // A plain active category is the category's landing page (/categories/{slug} redirects here and the sitemap
        // lists it), so it is indexed with a canonical of just the category. Search, price and sort variants are not.
        $isCategoryLanding = $seoCategory?->is_active && ! $request->hasAny(['search', 'min_price', 'max_price', 'sort']);

        SEOMeta::setTitle($pageTitle.' – '.settings('store.name'));
        SEOMeta::setDescription(Str::limit($metaDescription, 160));
        $canonical = $isCategoryLanding ? route('products', ['category' => $seoCategory->slug]) : route('products', $request->except('page'));
        SEOMeta::setCanonical($canonical);

        if (! $isCategoryLanding && $request->hasAny(['search', 'category', 'min_price', 'max_price', 'sort'])) {
            SEOMeta::addMeta('robots', 'noindex,follow', 'name');
        }

        OpenGraph::setType('website');
        OpenGraph::setUrl($canonical);
        OpenGraph::setTitle($pageTitle.' – '.settings('store.name'));
        OpenGraph::setDescription(Str::limit($metaDescription, 300));

        TwitterCard::setType('summary');
        TwitterCard::setTitle($pageTitle.' – '.settings('store.name'));
        TwitterCard::setDescription(Str::limit($metaDescription, 200));

        $query = Product::with(['category', 'approvedReviews', 'defaultVariant'])
            ->active()
            ->inStock();

        // Search functionality
        if ($search = $request->get('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%");
            });
        }

        // Category filter
        if ($categorySlug = $request->get('category')) {
            $category = Category::where('slug', $categorySlug)->first();
            if ($category) {
                $query->where('category_id', $category->id);
            }
        }

        // Price range filter
        if ($minPrice = $request->get('min_price')) {
            $query->where('price', '>=', $minPrice);
        }
        if ($maxPrice = $request->get('max_price')) {
            $query->where('price', '<=', $maxPrice);
        }

        // Sorting
        $sortBy = $request->get('sort', 'name');
        $sortDirection = $request->get('direction', 'asc');

        switch ($sortBy) {
            case 'price':
                $query->orderBy('price', $sortDirection);
                break;
            case 'name':
                $query->orderBy('name', $sortDirection);
                break;
            case 'newest':
                $query->orderBy('created_at', 'desc');
                break;
            case 'rating':
                // Order by average rating (calculated from reviews)
                $query->withAvg('approvedReviews', 'rating')
                    ->orderBy('approved_reviews_avg_rating', 'desc');
                break;
            case 'popular':
                // Order by number of reviews as popularity indicator
                $query->withCount('approvedReviews')
                    ->orderBy('approved_reviews_count', 'desc');
                break;
            case 'most_bought':
                // Order by total quantity sold from order items
                $query->withSum('orderItems', 'quantity')
                    ->orderBy('order_items_sum_quantity', 'desc');
                break;
            default:
                $query->orderBy('name', 'asc');
        }

        // Pagination
        $perPage = CatalogPagination::perPage($request);
        $products = $query->paginate($perPage)->withQueryString();

        // Transform products for frontend
        $productsData = $products->through(function (Product $product) {
            // Handle empty image arrays - use default image
            $imageUrl = '/images/product.png';
            if (! empty($product->images)) {
                $mainImage = $product->main_image_url;
                if ($mainImage && $this->imageExists($mainImage)) {
                    $imageUrl = $mainImage;
                }
            }

            // Check if product is in user's wishlist (for authenticated users)
            $inWishlist = false;
            if (auth()->check()) {
                $inWishlist = auth()->user()->hasInWishlist($product);
            }

            return [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'price' => $product->defaultVariant?->price ?? $product->price,
                'originalPrice' => $product->compare_price,
                'rating' => round($product->average_rating, 1),
                'reviews' => $product->review_count,
                'image' => $product->defaultVariant?->main_image_url ?? $imageUrl,
                'badge' => $this->getProductBadge($product),
                'inStock' => ($product->defaultVariant?->stock_quantity ?? $product->stock_quantity) > 0,
                'stockQuantity' => $product->defaultVariant?->stock_quantity ?? $product->stock_quantity,
                'inWishlist' => $inWishlist,
                'category' => $product->category ? [
                    'id' => $product->category->id,
                    'name' => $product->category->name,
                    'slug' => $product->category->slug,
                ] : null,
                'defaultVariantId' => $product->defaultVariant?->id,
                'variants' => $product->activeVariants->map(fn ($v) => [
                    'id' => $v->id,
                    'name' => $v->name,
                    'price' => $v->price,
                    'stock_quantity' => $v->stock_quantity,
                    'image' => $v->main_image_url,
                ]),
            ];
        });

        // Get categories for filter dropdown
        $categories = Category::active()
            ->withCount(['products' => function ($query) {
                $query->active()->inStock();
            }])
            ->orderBy('name')
            ->get()
            ->filter(fn (Category $category) => $category->products_count > 0)
            ->values()
            ->map(function (Category $category) {
                return [
                    'id' => $category->id,
                    'name' => $category->name,
                    'slug' => $category->slug,
                    'count' => $category->products_count,
                ];
            });

        // Get price range for filter
        $priceRange = [
            'min' => Product::active()->inStock()->min('price') ?? 0,
            'max' => Product::active()->inStock()->max('price') ?? 1000,
        ];

        return Inertia::render('products', [
            'products' => $productsData,
            'categories' => $categories,
            'priceRange' => $priceRange,
            'filters' => [
                'search' => $request->get('search', ''),
                'category' => $request->get('category', ''),
                'min_price' => $request->get('min_price', ''),
                'max_price' => $request->get('max_price', ''),
                'sort' => $request->get('sort', 'name'),
                'direction' => $request->get('direction', 'asc'),
                'per_page' => $perPage,
            ],
            'pagination' => [
                'total' => $products->total(),
                'per_page' => $products->perPage(),
                'current_page' => $products->currentPage(),
                'last_page' => $products->lastPage(),
                'from' => $products->firstItem() ?? 0,
                'to' => $products->lastItem() ?? 0,
            ],
        ]);
    }

    /**
     * Display the specified product.
     */
    public function show(string $slug, MarkdownRenderer $markdown): Response
    {
        $product = Product::with(['category', 'approvedReviews.user', 'approvedReviews.approvedMedia', 'size', 'activeVariants', 'defaultVariant'])
            ->withAvg('approvedReviews', 'rating')
            ->withCount('approvedReviews')
            ->where('slug', $slug)
            ->purchasable()
            ->firstOrFail();

        // Set SEO meta tags for product page
        $pageTitle = $product->seo_title ?: $product->name;
        $metaDescription = $product->seo_description
            ?: $markdown->toPlainText($product->description ?: $product->defaultVariant?->description);

        // the route binds by slug: route('products.show', $product) would print the id, a URL that 404s
        $productUrl = route('products.show', $product->slug);

        SEOMeta::setTitle($pageTitle.' – '.settings('store.name'));
        SEOMeta::setDescription(Str::limit($metaDescription, 160));
        SEOMeta::setCanonical($productUrl);

        // reachable by direct link only; setRobots replaces the config default (addMeta would print a second robots tag)
        if ($product->status === 'unlisted') {
            SEOMeta::setRobots('noindex,nofollow');
        }

        // Open Graph for product
        OpenGraph::setType('product');
        OpenGraph::setUrl($productUrl);
        OpenGraph::setTitle($pageTitle.' – '.settings('store.name'));
        OpenGraph::setDescription(Str::limit($metaDescription, 300));

        // Get the main product image for social sharing
        $socialImageUrl = $product->social_image_url ?: $product->main_image_url;
        if ($socialImageUrl && ! filter_var($socialImageUrl, FILTER_VALIDATE_URL)) {
            $socialImageUrl = url($socialImageUrl);
        }

        if ($socialImageUrl) {
            OpenGraph::addImage($socialImageUrl);
            TwitterCard::setImage($socialImageUrl);
        }

        // Twitter Card
        TwitterCard::setType('summary_large_image');
        TwitterCard::setTitle($pageTitle.' – '.settings('store.name'));
        TwitterCard::setDescription(Str::limit($metaDescription, 200));

        // JSON-LD Product structured data, from the active variants (price, stock and images live there, not on products)
        $variants = $product->activeVariants;
        $defaultVariant = $variants->firstWhere('is_default', true) ?? $variants->first();

        JsonLd::setType('Product');
        JsonLd::addValue('name', $product->name);
        JsonLd::addValue('description', Str::limit($metaDescription, 300));
        JsonLd::addValue('sku', $product->base_sku ? $product->base_sku.$defaultVariant?->sku_suffix : $product->sku);

        $productImages = $variants
            ->flatMap(fn (ProductVariant $variant): array => is_array($variant->images) && $variant->images !== [] ? $variant->image_urls : [])
            ->map(fn (string $imageUrl): string => filter_var($imageUrl, FILTER_VALIDATE_URL) ? $imageUrl : url($imageUrl))
            ->unique()
            ->values()
            ->all();
        if ($productImages === [] && $socialImageUrl) {
            $productImages = [$socialImageUrl];
        }
        if ($productImages !== []) {
            JsonLd::addValue('image', $productImages);
        }

        JsonLd::addValue('brand', [
            '@type' => 'Brand',
            'name' => settings('store.name'),
        ]);

        if ($product->category) {
            JsonLd::addValue('category', $product->category->name);
        }

        $offer = [
            'priceCurrency' => 'EUR',
            'availability' => ($variants->isEmpty() ? $product->stock_quantity > 0 : $variants->contains(fn (ProductVariant $variant): bool => $variant->stock_quantity > 0))
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
            'itemCondition' => 'https://schema.org/NewCondition',
            'url' => $productUrl,
            'seller' => [
                '@type' => 'Organization',
                'name' => settings('store.name'),
            ],
        ];
        $prices = $variants->pluck('price')->map(fn ($price): float => (float) $price);
        if ($prices->unique()->count() > 1) {
            $offer = ['@type' => 'AggregateOffer', 'lowPrice' => (string) $prices->min(), 'highPrice' => (string) $prices->max(), 'offerCount' => $variants->count()] + $offer;
        } else {
            $offer = ['@type' => 'Offer', 'price' => (string) ($prices->first() ?? $product->price)] + $offer;
        }
        JsonLd::addValue('offers', $offer);

        // Add aggregated rating if reviews exist
        if ($product->review_count > 0) {
            JsonLd::addValue('aggregateRating', [
                '@type' => 'AggregateRating',
                'ratingValue' => round($product->average_rating, 1),
                'reviewCount' => $product->review_count,
                'bestRating' => 5,
                'worstRating' => 1,
            ]);
        }

        // Format product for frontend with variants
        $productData = [
            'id' => $product->id,
            'name' => $product->name,
            'slug' => $product->slug,
            'category' => $product->category ? [
                'id' => $product->category->id,
                'name' => $product->category->name,
                'slug' => $product->category->slug,
            ] : null,
            // GPSR product identifier (the selected variant's SKU, else base_sku) and safety text: ProductSafety.tsx
            'base_sku' => $product->base_sku,
            'safety_information' => $product->safety_information,
            // Optional product text shown above the selected variant's description, for every variant
            'description_html' => $markdown->toHtml($product->description),
            'description_text' => $markdown->toPlainText($product->description),
            'variants' => $product->activeVariants->map(fn ($v) => [
                'id' => $v->id,
                'name' => $v->name,
                'sku' => $product->base_sku ? $product->base_sku.$v->sku_suffix : null,
                'price' => $v->price,
                'stock_quantity' => $v->stock_quantity,
                'images' => $v->image_urls,
                'description' => $v->description,
                'description_html' => $markdown->toHtml($v->description),
                'description_text' => $markdown->toPlainText($v->description),
                'is_default' => $v->is_default,
            ]),
            'shipping' => [
                'size' => $product->size?->name,
            ],
            // Approved reviews only (null average when there are none)
            'average_rating' => $product->approved_reviews_count > 0 ? round((float) $product->approved_reviews_avg_rating, 1) : null,
            'review_count' => (int) $product->approved_reviews_count,
            // Count of approved reviews per star (5..1); always sums to review_count
            'rating_distribution' => collect([5, 4, 3, 2, 1])
                ->mapWithKeys(fn (int $star) => [(string) $star => $product->approvedReviews->where('rating', $star)->count()])
                ->all(),
            // Same check as the product list: the wishlist heart starts from the real state
            'inWishlist' => auth()->check() && auth()->user()->hasInWishlist($product),
        ];

        // Get reviews with user information
        $reviews = $product->approvedReviews->map(function ($review) {
            return [
                'id' => $review->id,
                'user' => $review->user ? $review->user->name : 'Anonymous',
                'rating' => $review->rating,
                'comment' => $review->comment,
                'date' => $review->created_at->toDateString(),
                // Every review comes from a buyer of a delivered order (ReviewController), so all are verified
                'verified_purchase' => true,
                // Moderated photos only: pending/rejected ones never leave the admin
                'photos' => $review->approvedMedia->map->toStorefrontArray()->values(),
            ];
        });

        // Up to 5 review entries in the Product JSON-LD, the same reviews (and order) shown on the page
        $schemaReviews = $reviews->take(5)->map(fn (array $review) => [
            '@type' => 'Review',
            'author' => ['@type' => 'Person', 'name' => $review['user']],
            'reviewRating' => ['@type' => 'Rating', 'ratingValue' => (string) $review['rating'], 'bestRating' => 5, 'worstRating' => 1],
            'reviewBody' => (string) $review['comment'],
            'datePublished' => $review['date'],
        ])->values()->all();

        if ($schemaReviews !== []) {
            JsonLd::addValue('review', $schemaReviews);
        }

        // Get related products (using default variant for pricing)
        $relatedProducts = Product::with('defaultVariant')
            ->where('category_id', $product->category_id)
            ->where('id', '!=', $product->id)
            ->where('status', 'active')
            ->limit(4)
            ->get()
            ->map(fn ($p) => [
                'id' => $p->id,
                'name' => $p->name,
                'slug' => $p->slug,
                'price' => $p->defaultVariant?->price ?? 0,
                'image' => $p->defaultVariant?->main_image_url ?? '/images/product.png',
            ]);

        // Generate breadcrumb
        $breadcrumb = ['Home', 'Products'];
        if ($product->category) {
            $breadcrumb[] = $product->category->name;
        }
        $breadcrumb[] = $product->name;

        return Inertia::render('product', [
            'product' => $productData,
            'reviews' => $reviews,
            'relatedProducts' => $relatedProducts,
            'breadcrumb' => $breadcrumb,
            'compliance' => $this->compliance(),
        ]);
    }

    /**
     * Manufacturer block of the product page (GPSR, Regulation (EU) 2023/988). Each compliance.* setting falls back to
     * the store's own identity (the shop is treated as the manufacturer / EU importer until the admin fills them in).
     *
     * @return array{manufacturer_name: string|null, manufacturer_address: string|null, manufacturer_email: string|null, eu_responsible_person: string|null}
     */
    private function compliance(): array
    {
        $first = function (string ...$keys): ?string {
            foreach ($keys as $key) {
                $value = trim((string) settings($key, ''));

                if ($value !== '') {
                    return $value;
                }
            }

            return null;
        };

        return [
            'manufacturer_name' => $first('compliance.manufacturer_name', 'store.legal_name', 'store.name'),
            'manufacturer_address' => $first('compliance.manufacturer_address', 'store.address'),
            'manufacturer_email' => $first('compliance.manufacturer_email', 'contact.support_email'),
            'eu_responsible_person' => $first('compliance.eu_responsible_person'),
        ];
    }

    /**
     * Get badge text for a product based on its properties.
     */
    private function getProductBadge(Product $product): ?string
    {
        // Check if product has a discount
        if ($product->compare_price && $product->compare_price > $product->price) {
            $discountPercent = round((($product->compare_price - $product->price) / $product->compare_price) * 100);
            if ($discountPercent >= 20) {
                return 'Sale';
            }
        }

        // Check if product is newly added (within last 30 days)
        if ($product->created_at && $product->created_at->diffInDays(now()) <= 30) {
            return 'New';
        }

        // Check if product has high rating and many reviews (best seller)
        if ($product->average_rating >= 4.5 && $product->review_count >= 50) {
            return 'Best Seller';
        }

        return null;
    }

    /**
     * Get full image path for a product image
     */
    private function getFullImagePath(string $imagePath, int $productId): string
    {
        // If it's already a full URL, return as is
        if (filter_var($imagePath, FILTER_VALIDATE_URL)) {
            return $imagePath;
        }

        return Storage::url("products/{$productId}/{$imagePath}");
    }

    /**
     * Check if an image file exists
     */
    private function imageExists(?string $imageUrl): bool
    {
        if (! $imageUrl) {
            return false;
        }

        // If it's a full URL, check if it's accessible
        if (filter_var($imageUrl, FILTER_VALIDATE_URL)) {
            return true; // Assume external URLs are valid
        }

        // For storage URLs, check if the file exists
        if (str_starts_with($imageUrl, '/storage/')) {
            $filePath = str_replace('/storage/', '', $imageUrl);

            return \Storage::disk('public')->exists($filePath);
        }

        // For other paths, check if the public file exists
        $publicPath = public_path($imageUrl);

        return file_exists($publicPath);
    }
}
