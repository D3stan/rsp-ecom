import type { Page } from '@inertiajs/core';

/**
 * Inertia title callback: "<page title> - <store name>". A page that renders <Head> without a title gets the
 * server's SEOMeta title (shared as `seoTitle`): home, the product list and product pages do, because there the
 * server title carries what search should see (keywords, category name, seo_title). Inertia replaces the
 * server-rendered <title> on hydration and Google runs the JS, so the client title is the indexed one.
 */
export function pageTitle(title: string, page?: Page): string {
    const { seoTitle, name } = (page?.props ?? {}) as { seoTitle?: string | null; name?: string | null };

    if (title) {
        return [title, name].filter(Boolean).join(' - ');
    }

    return seoTitle || name || '';
}
