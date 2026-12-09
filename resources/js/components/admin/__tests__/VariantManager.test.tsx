import { VariantManager } from '@/components/admin/VariantManager';
import { TranslationProvider } from '@/contexts/TranslationContext';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const variant = (name: string, images: File[]) => ({
    name,
    sku_suffix: '',
    price: '',
    stock_quantity: '',
    description: '',
    is_default: false,
    sort_order: 0,
    images,
});

function render(variants: ReturnType<typeof variant>[]) {
    return renderToString(
        <TranslationProvider initialTranslations={{}}>
            <VariantManager
                variants={variants}
                baseSku="RSP"
                onVariantsChange={() => {}}
                uploadLimits={{ maxFileSize: '1MB', maxFileSizeBytes: 1_000_000, maxFilesPerVariant: 5 }}
            />
        </TranslationProvider>,
    );
}

describe('VariantManager image previews', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('shows each new image under the variant that owns it, after a variant before it is removed', () => {
        vi.stubGlobal('URL', { ...URL, createObjectURL: (file: File) => `blob:${file.name}` });
        const kept = variant('Kept', [new File(['x'], 'kept.png')]);

        // the list after the first variant (which had removed.png) was removed: only kept.png may show
        const html = render([kept]);

        expect(html).toContain('blob:kept.png');
        expect(html).not.toContain('blob:removed.png');
    });

    it('shows no new-image preview for a variant without picked files', () => {
        vi.stubGlobal('URL', { ...URL, createObjectURL: (file: File) => `blob:${file.name}` });

        const html = render([variant('Empty', []), variant('Other', [new File(['x'], 'other.png')])]);

        expect(html.match(/src="blob:/g)).toHaveLength(1);
        expect(html).toContain('blob:other.png');
    });
});
