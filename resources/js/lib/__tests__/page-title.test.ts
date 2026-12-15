import type { Page } from '@inertiajs/core';
import { describe, expect, it } from 'vitest';
import { pageTitle } from '../page-title';

const page = (props: Record<string, unknown>) => ({ props }) as unknown as Page;

describe('pageTitle', () => {
    it('uses the server SEO title over the page title', () => {
        expect(pageTitle('products.title', page({ seoTitle: 'Products – RSP', name: 'RSP' }))).toBe('Products – RSP');
    });

    it('appends the store name when the server set no title', () => {
        expect(pageTitle('Log in', page({ seoTitle: '', name: 'RSP' }))).toBe('Log in - RSP');
    });

    it('falls back to whichever part exists', () => {
        expect(pageTitle('', page({ name: 'RSP' }))).toBe('RSP');
        expect(pageTitle('Log in', undefined)).toBe('Log in');
    });
});
