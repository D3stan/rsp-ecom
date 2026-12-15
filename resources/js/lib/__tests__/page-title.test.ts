import type { Page } from '@inertiajs/core';
import { describe, expect, it } from 'vitest';
import { pageTitle } from '../page-title';

const page = (props: Record<string, unknown>) => ({ props }) as unknown as Page;

describe('pageTitle', () => {
    it('keeps the page title, with the store name, over the server title', () => {
        expect(pageTitle('Carrello (3)', page({ seoTitle: 'Shopping Cart – RSP', name: 'RSP' }))).toBe('Carrello (3) - RSP');
    });

    it('uses the server title when the page sets none', () => {
        expect(pageTitle('', page({ seoTitle: 'Fari LED Products – RSP', name: 'RSP' }))).toBe('Fari LED Products – RSP');
    });

    it('falls back to whichever part exists', () => {
        expect(pageTitle('', page({ seoTitle: '', name: 'RSP' }))).toBe('RSP');
        expect(pageTitle('Log in', undefined)).toBe('Log in');
    });
});
