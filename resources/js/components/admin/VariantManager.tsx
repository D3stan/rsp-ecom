import { MarkdownEditor } from '@/components/admin/MarkdownEditor';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/hooks/useTranslation';
import { GripVertical, Plus, Star, Trash2, X } from 'lucide-react';
import { useRef } from 'react';

interface Variant {
    id?: number;
    name: string;
    sku_suffix: string;
    price: string;
    stock_quantity: string;
    description: string;
    is_default: boolean;
    sort_order: number;
    images: File[];
    existing_images?: string[];
}

interface VariantManagerProps {
    variants: Variant[];
    baseSku: string;
    onVariantsChange: (variants: Variant[]) => void;
    validationErrors?: Record<string, boolean>;
    uploadLimits: {
        maxFileSize: string;
        maxFileSizeBytes: number;
        maxFilesPerVariant: number;
    };
}

export function VariantManager({ variants, baseSku, onVariantsChange, validationErrors = {}, uploadLimits }: VariantManagerProps) {
    const { t } = useTranslation();
    // Previews are derived from each variant's own File list, so removing a variant cannot leave them under another one.
    const previewUrls = useRef(new WeakMap<File, string>());
    const previewUrl = (file: File) => {
        let url = previewUrls.current.get(file);
        if (!url) {
            url = URL.createObjectURL(file);
            previewUrls.current.set(file, url);
        }
        return url;
    };

    const addVariant = () => {
        const newVariant: Variant = {
            name: '',
            sku_suffix: '',
            price: '',
            stock_quantity: '',
            description: '',
            is_default: variants.length === 0,
            sort_order: variants.length,
            images: [],
        };
        onVariantsChange([...variants, newVariant]);
    };

    const updateVariant = (index: number, updates: Partial<Variant>) => {
        const updated = [...variants];
        updated[index] = { ...updated[index], ...updates };

        // Ensure only one default
        if (updates.is_default) {
            updated.forEach((v, i) => {
                if (i !== index) v.is_default = false;
            });
        }

        onVariantsChange(updated);
    };

    const removeVariant = (index: number) => {
        if (variants.length <= 1) {
            alert(t('admin.products.variants.at_least_one_required'));
            return;
        }

        const updated = variants.filter((_, i) => i !== index);

        // Ensure at least one default
        if (!updated.some((v) => v.is_default)) {
            updated[0].is_default = true;
        }

        onVariantsChange(updated);
    };

    const handleImageChange = (variantIndex: number, files: FileList | null) => {
        if (!files) return;

        const newFiles = Array.from(files);
        const currentImages = variants[variantIndex].images;
        const totalImages = currentImages.length + newFiles.length;

        if (totalImages > uploadLimits.maxFilesPerVariant) {
            alert(t('admin.products.variants.max_images_per_variant', { max: uploadLimits.maxFilesPerVariant }));
            return;
        }

        updateVariant(variantIndex, { images: [...currentImages, ...newFiles] });
    };

    const removeImage = (variantIndex: number, imageIndex: number, isExisting: boolean) => {
        if (isExisting) {
            const variant = variants[variantIndex];
            const updatedExisting = variant.existing_images?.filter((_, i) => i !== imageIndex) || [];
            updateVariant(variantIndex, { existing_images: updatedExisting });
            return;
        }

        const variant = variants[variantIndex];
        const updatedImages = variant.images.filter((_, i) => i !== imageIndex);
        updateVariant(variantIndex, { images: updatedImages });
    };

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>{t('admin.products.variants.title')}</CardTitle>
                <Button type="button" onClick={addVariant} size="sm">
                    <Plus className="mr-2 h-4 w-4" />
                    {t('admin.products.variants.add_variant')}
                </Button>
            </CardHeader>
            <CardContent className="space-y-4">
                {variants.map((variant, index) => (
                    <Card key={index} className={variant.is_default ? 'border-blue-500' : ''}>
                        <CardContent className="space-y-4 pt-4">
                            <div className="flex items-start gap-2">
                                <GripVertical className="mt-2 h-5 w-5 cursor-move text-muted-foreground" />

                                <div className="grid flex-1 grid-cols-1 gap-4 md:grid-cols-2">
                                    {/* Name */}
                                    <div>
                                        <Label>{t('admin.products.variants.name_required')}</Label>
                                        <Input
                                            value={variant.name}
                                            onChange={(e) => updateVariant(index, { name: e.target.value })}
                                            placeholder={t('admin.products.variants.name_placeholder')}
                                            className={validationErrors[`variant_${index}_name`] ? 'border-red-500' : ''}
                                        />
                                        {validationErrors[`variant_${index}_name`] && (
                                            <p className="mt-1 text-sm text-red-500">{t('admin.products.variants.name_error')}</p>
                                        )}
                                    </div>

                                    {/* SKU */}
                                    <div>
                                        <Label>{t('admin.products.variants.sku')}</Label>
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm text-muted-foreground">
                                                {baseSku || t('admin.products.variants.base_sku_fallback')}
                                            </span>
                                            <Input
                                                value={variant.sku_suffix}
                                                onChange={(e) => updateVariant(index, { sku_suffix: e.target.value })}
                                                placeholder={t('admin.products.variants.sku_placeholder')}
                                                className="flex-1"
                                            />
                                        </div>
                                    </div>

                                    {/* Price */}
                                    <div>
                                        <Label>{t('admin.products.variants.price_required')}</Label>
                                        <Input
                                            type="number"
                                            step="0.01"
                                            value={variant.price}
                                            onChange={(e) => updateVariant(index, { price: e.target.value })}
                                            placeholder={t('admin.products.variants.price_placeholder')}
                                            className={validationErrors[`variant_${index}_price`] ? 'border-red-500' : ''}
                                        />
                                        {validationErrors[`variant_${index}_price`] && (
                                            <p className="mt-1 text-sm text-red-500">{t('admin.products.variants.price_error')}</p>
                                        )}
                                    </div>

                                    {/* Stock */}
                                    <div>
                                        <Label>{t('admin.products.variants.stock_required')}</Label>
                                        <Input
                                            type="number"
                                            value={variant.stock_quantity}
                                            onChange={(e) => updateVariant(index, { stock_quantity: e.target.value })}
                                            placeholder={t('admin.products.variants.stock_placeholder')}
                                            className={validationErrors[`variant_${index}_stock`] ? 'border-red-500' : ''}
                                        />
                                        {validationErrors[`variant_${index}_stock`] && (
                                            <p className="mt-1 text-sm text-red-500">{t('admin.products.variants.stock_error')}</p>
                                        )}
                                    </div>

                                    {/* Description */}
                                    <div className="md:col-span-2">
                                        <Label>{t('admin.products.variants.description')}</Label>
                                        <MarkdownEditor
                                            value={variant.description}
                                            onChange={(description) => updateVariant(index, { description })}
                                            placeholder={t('admin.products.variants.description_placeholder')}
                                        />
                                    </div>

                                    {/* Images */}
                                    <div className="md:col-span-2">
                                        <Label>{t('admin.products.variants.images_label', { max: uploadLimits.maxFilesPerVariant })}</Label>
                                        <Input
                                            type="file"
                                            multiple
                                            accept="image/*"
                                            onChange={(e) => {
                                                handleImageChange(index, e.target.files);
                                                // the thumbnails show the picked files; a cleared picker cannot show a stale name after a variant is removed
                                                e.target.value = '';
                                            }}
                                            disabled={variant.images.length >= uploadLimits.maxFilesPerVariant}
                                        />

                                        {/* Preview existing + new images */}
                                        <div className="mt-2 flex flex-wrap gap-2">
                                            {variant.existing_images?.map((img, imgIndex) => (
                                                <div key={`existing-${imgIndex}`} className="relative h-20 w-20">
                                                    <img src={img} alt="" className="h-full w-full rounded object-cover" />
                                                    <button
                                                        type="button"
                                                        onClick={() => removeImage(index, imgIndex, true)}
                                                        className="absolute -top-2 -right-2 rounded-full bg-red-500 p-1 text-white"
                                                    >
                                                        <X className="h-3 w-3" />
                                                    </button>
                                                </div>
                                            ))}
                                            {variant.images.map((file, imgIndex) => (
                                                <div key={`new-${imgIndex}`} className="relative h-20 w-20">
                                                    <img src={previewUrl(file)} alt="" className="h-full w-full rounded object-cover" />
                                                    <button
                                                        type="button"
                                                        onClick={() => removeImage(index, imgIndex, false)}
                                                        className="absolute -top-2 -right-2 rounded-full bg-red-500 p-1 text-white"
                                                    >
                                                        <X className="h-3 w-3" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Actions */}
                                <div className="flex flex-col gap-2">
                                    <Button
                                        type="button"
                                        variant={variant.is_default ? 'default' : 'outline'}
                                        size="sm"
                                        onClick={() => updateVariant(index, { is_default: true })}
                                    >
                                        <Star className={`mr-2 h-4 w-4 ${variant.is_default ? 'fill-current' : ''}`} />
                                        {variant.is_default ? t('admin.products.variants.default') : t('admin.products.variants.set_default')}
                                    </Button>

                                    <Button
                                        type="button"
                                        variant="destructive"
                                        size="sm"
                                        onClick={() => removeVariant(index)}
                                        disabled={variants.length <= 1}
                                    >
                                        <Trash2 className="mr-2 h-4 w-4" />
                                        {t('admin.products.variants.delete')}
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </CardContent>
        </Card>
    );
}
