<?php

use App\Settings\Settings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\Support\CatalogFixtures;

uses(RefreshDatabase::class);

/*
 * The product page's canonical, og:url and Product JSON-LD. The route binds by slug, so these once pointed at
 * /products/{id}, a URL that 404s; the JSON-LD also read the legacy product columns and had no image.
 */

function productJsonLd(string $html): array
{
    preg_match('#<script type="application/ld\+json">(.*?)</script>#s', $html, $match);

    return json_decode($match[1], true);
}

beforeEach(function () {
    app(Settings::class)->set('store.name', 'RSP Industries');
});

it('points the canonical, og:url and offer url at the slug URL', function () {
    $product = CatalogFixtures::product(['slug' => 'faro-led-test']);
    $html = $this->get('/products/faro-led-test')->assertOk()->getContent();

    expect($html)->toContain('<link rel="canonical" href="'.url('/products/faro-led-test').'"')
        ->toContain('<meta property="og:url" content="'.url('/products/faro-led-test').'"')
        ->and(productJsonLd($html)['offers']['url'])->toBe(url('/products/faro-led-test'));

    $this->get(parse_url(productJsonLd($html)['offers']['url'], PHP_URL_PATH))->assertOk();
});

it('builds the offer, images and brand from the active variant', function () {
    $product = CatalogFixtures::product();
    $product->defaultVariant->update(['price' => 90, 'stock_quantity' => 3, 'images' => ['front.png']]);

    $jsonLd = productJsonLd($this->get(route('products.show', $product->slug))->getContent());

    expect($jsonLd['offers'])->toMatchArray([
        '@type' => 'Offer',
        'price' => '90',
        'availability' => 'https://schema.org/InStock',
        'itemCondition' => 'https://schema.org/NewCondition',
    ])
        ->and($jsonLd['image'])->toBe([url("/storage/products/{$product->id}/variants/{$product->defaultVariant->id}/front.png")])
        ->and($jsonLd['brand']['name'])->toBe('RSP Industries');
});

it('uses an aggregate offer when variants differ in price and marks it out of stock when none has stock', function () {
    $product = CatalogFixtures::product();
    $product->defaultVariant->update(['price' => 90, 'stock_quantity' => 0]);
    CatalogFixtures::variant($product, ['price' => 120, 'stock_quantity' => 0, 'is_default' => false]);

    $offers = productJsonLd($this->get(route('products.show', $product->slug))->getContent())['offers'];

    expect($offers)->toMatchArray([
        '@type' => 'AggregateOffer',
        'lowPrice' => '90',
        'highPrice' => '120',
        'offerCount' => 2,
        'availability' => 'https://schema.org/OutOfStock',
    ])->not->toHaveKey('price');
});

it('shares the server title so the client keeps it as the document title', function () {
    $product = CatalogFixtures::product(['name' => 'Faro LED', 'seo_title' => null]);

    $this->get(route('products.show', $product->slug))
        ->assertInertia(fn (AssertableInertia $page) => $page->where('seoTitle', 'Faro LED – RSP Industries'));
});

it('shares an empty server title on a page that sets none, so the client uses the page title', function () {
    $this->get('/login')
        ->assertInertia(fn (AssertableInertia $page) => $page->where('seoTitle', ''));
});

it('names the site after the store in og:site_name', function () {
    app()->forgetInstance('seotools.opengraph');

    expect($this->get('/faq')->getContent())->toContain('<meta property="og:site_name" content="RSP Industries">');
});
