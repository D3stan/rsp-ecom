import type { Page } from '@inertiajs/core';

/**
 * Inertia title callback. The server's SEOMeta title (shared as `seoTitle`) wins over the page's <Head title>:
 * Inertia replaces the server-rendered <title> on hydration, so without this Google, which runs the JS, indexes
 * whatever the page renders before its translations load (e.g. "products.title - Laravel").
 * Pages without a server title get "<title> - <store name>".
 */
export function pageTitle(title: string, page?: Page): string {
    const { seoTitle, name } = (page?.props ?? {}) as { seoTitle?: string | null; name?: string | null };

    if (seoTitle) {
        return seoTitle;
    }

    return [title, name].filter(Boolean).join(' - ');
}
