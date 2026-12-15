<?php

namespace App\Http\Middleware;

use App\Models\Order;
use App\Settings\Settings;
use App\Shipping\Support\ShippingAlerts;
use App\Support\Locales;
use Artesaos\SEOTools\Facades\SEOMeta;
use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Middleware;
use Tighten\Ziggy\Ziggy;
use Whitecube\LaravelCookieConsent\CookiesManager;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        [$message, $author] = str(Inspiring::quotes()->random())->explode('-');

        return [
            ...parent::share($request),
            'name' => settings('store.name'),
            // the controller's SEOMeta title, used as the document title by resources/js/lib/page-title.ts
            'seoTitle' => fn (): string => (string) SEOMeta::getTitle(),
            'supportedLocales' => Locales::supported(),
            // Admin settings marked public in config/settings.php, typed (numbers, booleans, lists), keyed by setting key
            'settings' => fn (): array => app(Settings::class)->public(),
            'quote' => ['message' => trim($message), 'author' => trim($author)],
            'auth' => [
                'user' => $request->user(),
            ],
            'csrf_token' => $request->hasSession() ? csrf_token() : '',
            'sentry' => [
                'dsn' => config('sentry.frontend_dsn'),
                'environment' => config('sentry.environment') ?? app()->environment(),
                'release' => config('sentry.release'),
                // A fresh manager (not the Cookies facade, which keeps the instance built at boot, before the
                // consent cookie was decrypted) so the visitor's current choice is what is read.
                'replay' => app(CookiesManager::class)->hasConsentFor('sentry_replay'),
            ],
            // Whether the visitor accepted the optional interface preferences (theme, sidebar, language); the browser
            // only stores those after this is true (resources/js/lib/cookie-consent.ts). Fresh manager, as above.
            'cookieConsent' => [
                'preferences' => app(CookiesManager::class)->hasConsentFor('appearance'),
            ],
            'ziggy' => fn (): array => [
                ...(new Ziggy)->toArray(),
                'location' => $request->url(),
            ],
            // Admin sidebar badge; lazy so it only runs for admins and only when a page reads it.
            'adminPendingOrders' => fn (): ?int => $request->user()?->isAdmin() ? Order::pending()->count() : null,
            // Shipping problems the admin must not miss (carrier in test mode, failed label purchase): a banner on every
            // admin page until solved. Read from cache only, never a carrier call per request.
            'shippingAlerts' => fn (): array => $request->user()?->isAdmin() ? app(ShippingAlerts::class)->all() : [],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            // Session flashes set by controllers (->with('success'|'error'|'warning', ...)); rendered as toasts by the
            // FlashToaster. `id` is fresh per flash (null when there is no message) so the client shows each one once.
            'flash' => function () use ($request): array {
                $flash = [
                    'success' => $this->flashMessage($request, 'success'),
                    'error' => $this->flashMessage($request, 'error'),
                    'warning' => $this->flashMessage($request, 'warning'),
                ];

                return [...$flash, 'id' => array_filter($flash) !== [] ? (string) Str::uuid() : null];
            },
        ];
    }

    /**
     * A flashed message as plain text, or null when there is none (or it is not a string).
     */
    private function flashMessage(Request $request, string $key): ?string
    {
        if (! $request->hasSession()) {
            return null;
        }

        $message = $request->session()->get($key);

        return is_string($message) && $message !== '' ? $message : null;
    }
}
