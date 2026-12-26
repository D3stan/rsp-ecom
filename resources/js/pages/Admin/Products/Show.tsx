import RichText from '@/components/product/RichText';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useSetting } from '@/hooks/use-setting';
import { useTranslation } from '@/hooks/useTranslation';
import AdminLayout from '@/layouts/admin-layout';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { Check, DollarSign, Edit2, Link2, MessageSquare, Package, Percent, Plus, Star, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { route } from 'ziggy-js';

interface Product {
    id: number;
    name: string;
    slug: string;
    description?: string;
    /** Server-rendered markdown of description. */
    description_html?: string;
    price: number;
    compare_price?: number;
    stock_quantity: number;
    sku?: string;
    images: string[];
    status: 'active' | 'inactive' | 'draft' | 'unlisted';
    featured: boolean;
    category_id?: number;
    size_id?: number;
    created_at: string;
    updated_at: string;
    category?: {
        id: number;
        name: string;
        slug: string;
    };
    size?: {
        id: number;
        name: string;
    };
    main_image_url: string;
    image_urls: string[];
    discount_percentage?: number;
    average_rating: number;
    review_count: number;
    reviews?: Array<{
        id: number;
        rating: number;
        comment: string;
        user: {
            name: string;
        };
        created_at: string;
    }>;
}

interface Props {
    product: Product;
}

export default function ProductsShow({ product }: Props) {
    const { t, locale } = useTranslation();
    const lowStockThreshold = useSetting('inventory.low_stock_threshold', 10);
    const [isRestocking, setIsRestocking] = useState(false);
    // The list's "Flash Discount" action links here with ?discount=1 to open the form directly
    const { url } = usePage();
    const [isDiscounting, setIsDiscounting] = useState(() => new URLSearchParams(url.split('?')[1]).has('discount'));
    const [isAddingReview, setIsAddingReview] = useState(false);

    // Quick restock form
    const {
        data: restockData,
        setData: setRestockData,
        put: restockPut,
        processing: restockProcessing,
    } = useForm({
        stock_quantity: product.stock_quantity.toString(),
    });

    // Quick discount form
    const {
        data: discountData,
        setData: setDiscountData,
        patch: discountPatch,
        processing: discountProcessing,
        errors: discountErrors,
    } = useForm({
        compare_price: product.compare_price?.toString() || '',
    });

    // Add review form
    const {
        data: reviewData,
        setData: setReviewData,
        post: reviewPost,
        processing: reviewProcessing,
        reset: reviewReset,
    } = useForm({
        rating: '5',
        comment: '',
        user_name: '',
    });

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: 'EUR',
        }).format(amount);
    };

    const [linkCopied, setLinkCopied] = useState(false);

    // the only way to reach an unlisted product: it appears in no storefront list
    const copyPublicLink = async () => {
        try {
            await navigator.clipboard.writeText(route('products.show', product.slug));
            setLinkCopied(true);
            setTimeout(() => setLinkCopied(false), 2000);
        } catch {
            // clipboard blocked (insecure context): nothing to recover
        }
    };

    const getStatusBadge = (status: string) => {
        const variants = {
            active: 'default',
            inactive: 'secondary',
            draft: 'outline',
            unlisted: 'secondary',
        } as const;

        const colors = {
            active: 'border-transparent bg-green-100 text-green-800 dark:bg-green-950/40 dark:text-green-300',
            inactive: 'border-transparent bg-muted text-foreground',
            draft: 'border-transparent bg-yellow-100 text-yellow-800 dark:bg-yellow-950/40 dark:text-yellow-300',
            unlisted: 'border-transparent bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300',
        };

        const labels: Record<string, string> = {
            active: t('admin.products.status_active'),
            inactive: t('admin.products.status_inactive'),
            draft: t('admin.products.status_draft'),
            unlisted: t('admin.products.status_unlisted'),
        };

        return (
            <Badge variant={variants[status as keyof typeof variants]} className={colors[status as keyof typeof colors]}>
                {labels[status] || status.charAt(0).toUpperCase() + status.slice(1)}
            </Badge>
        );
    };

    const getStockBadge = (stock: number) => {
        if (stock === 0) {
            return <Badge variant="destructive">{t('admin.products.stock_out_of_stock')}</Badge>;
        }
        if (stock <= lowStockThreshold) {
            return (
                <Badge variant="outline" className="border-orange-600 text-orange-700 dark:border-orange-400 dark:text-orange-400">
                    {t('admin.products.stock_low_stock')}
                </Badge>
            );
        }
        return (
            <Badge variant="default" className="bg-green-700 text-white">
                {t('admin.products.stock_in_stock')}
            </Badge>
        );
    };

    const handleQuickRestock = (e: React.FormEvent) => {
        e.preventDefault();
        restockPut(route('admin.products.quick-stock', product.id), {
            onSuccess: () => setIsRestocking(false),
        });
    };

    const handleQuickDiscount = (e: React.FormEvent) => {
        e.preventDefault();
        discountPatch(route('admin.products.quick-discount', product.id), {
            onSuccess: () => setIsDiscounting(false),
        });
    };

    const handleAddReview = (e: React.FormEvent) => {
        e.preventDefault();
        reviewPost(route('admin.products.reviews.store', product.id), {
            onSuccess: () => {
                setIsAddingReview(false);
                reviewReset();
            },
        });
    };

    return (
        <AdminLayout
            breadcrumbs={[
                { title: t('admin.nav.admin'), href: '/admin/dashboard' },
                { title: t('admin.products.title'), href: '/admin/products' },
                { title: product.name, href: route('admin.products.show', product.id) },
            ]}
        >
            <Head title={t('admin.products.head_show', { name: product.name })} />

            <div className="space-y-6 p-4 sm:p-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold text-foreground">{product.name}</h1>
                        <p className="text-muted-foreground">
                            {t('admin.products.sku_display', { sku: product.sku || t('admin.products.not_available') })}
                        </p>
                    </div>
                    <div className="flex gap-2">
                        <Button size="sm" variant="outline" onClick={copyPublicLink}>
                            {linkCopied ? <Check className="mr-2 h-4 w-4" /> : <Link2 className="mr-2 h-4 w-4" />}
                            {linkCopied ? t('admin.products.link_copied') : t('admin.products.copy_link')}
                        </Button>
                        <Button size="sm" asChild>
                            <Link href={route('admin.products.edit', product.id)}>
                                <Edit2 className="mr-2 h-4 w-4" />
                                {t('admin.products.edit')}
                            </Link>
                        </Button>
                    </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                    {/* Product Images */}
                    <Card>
                        <CardHeader className="pb-4">
                            <CardTitle className="text-lg">{t('admin.products.product_images')}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {product.image_urls.length > 0 ? (
                                <div className="space-y-4">
                                    <div className="aspect-square overflow-hidden rounded-lg bg-muted">
                                        <img
                                            src={product.main_image_url}
                                            alt={product.name}
                                            className="h-full w-full object-cover"
                                            onError={(e) => {
                                                e.currentTarget.src = '/images/product.png';
                                            }}
                                        />
                                    </div>
                                    {product.image_urls.length > 1 && (
                                        <div className="grid grid-cols-4 gap-2">
                                            {product.image_urls.slice(1).map((image, index) => (
                                                <div key={index} className="aspect-square overflow-hidden rounded-lg bg-muted">
                                                    <img
                                                        src={image}
                                                        alt={`${product.name} ${index + 2}`}
                                                        className="h-full w-full object-cover"
                                                        onError={(e) => {
                                                            e.currentTarget.src = '/images/product.png';
                                                        }}
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="flex aspect-square items-center justify-center rounded-lg bg-muted">
                                    <Package className="h-12 w-12 text-muted-foreground" />
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Product Information */}
                    <Card>
                        <CardHeader className="pb-4">
                            <div className="flex items-center gap-2">
                                <Package className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                                <CardTitle className="text-lg">{t('admin.products.product_information')}</CardTitle>
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <span className="text-sm font-medium text-muted-foreground">{t('admin.products.status')}</span>
                                    <div className="mt-1">{getStatusBadge(product.status)}</div>
                                </div>

                                <div>
                                    <span className="text-sm font-medium text-muted-foreground">{t('admin.products.stock')}</span>
                                    <div className="mt-1 flex items-center gap-2">
                                        <span className="font-bold">{product.stock_quantity}</span>
                                        {getStockBadge(product.stock_quantity)}
                                    </div>
                                </div>

                                <div>
                                    <span className="text-sm font-medium text-muted-foreground">{t('admin.products.category')}</span>
                                    <div className="mt-1">{product.category?.name || t('admin.products.no_category')}</div>
                                </div>

                                <div>
                                    <span className="text-sm font-medium text-muted-foreground">{t('admin.products.size')}</span>
                                    <div className="mt-1">{product.size?.name || t('admin.products.no_size')}</div>
                                </div>
                            </div>

                            {product.featured && (
                                <div className="mt-4">
                                    <Badge
                                        variant="outline"
                                        className="border-yellow-600 text-yellow-700 dark:border-yellow-400 dark:text-yellow-400"
                                    >
                                        <Star className="mr-1 h-3 w-3" />
                                        {t('admin.products.featured_product')}
                                    </Badge>
                                </div>
                            )}

                            {/* Quick Restock */}
                            <div className="mt-6 border-t pt-4">
                                {!isRestocking ? (
                                    <Button variant="outline" size="sm" onClick={() => setIsRestocking(true)} className="w-full">
                                        <TrendingUp className="mr-2 h-4 w-4" />
                                        {t('admin.products.quick_restock')}
                                    </Button>
                                ) : (
                                    <form onSubmit={handleQuickRestock} className="space-y-3">
                                        <Label htmlFor="stock_quantity" className="text-sm">
                                            {t('admin.products.new_stock_quantity')}
                                        </Label>
                                        <Input
                                            id="stock_quantity"
                                            type="number"
                                            value={restockData.stock_quantity}
                                            onChange={(e) => setRestockData('stock_quantity', e.target.value)}
                                            placeholder={t('admin.products.placeholder_new_stock')}
                                        />
                                        <div className="flex gap-2">
                                            <Button type="submit" size="sm" disabled={restockProcessing} className="flex-1">
                                                {restockProcessing ? t('admin.products.updating') : t('admin.products.update_stock')}
                                            </Button>
                                            <Button type="button" variant="outline" size="sm" onClick={() => setIsRestocking(false)}>
                                                {t('admin.products.cancel')}
                                            </Button>
                                        </div>
                                    </form>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Pricing */}
                <Card>
                    <CardHeader className="pb-4">
                        <div className="flex items-center gap-2">
                            <DollarSign className="h-5 w-5 text-green-700 dark:text-green-400" />
                            <CardTitle className="text-lg">{t('admin.products.pricing')}</CardTitle>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                            <div>
                                <span className="text-sm font-medium text-muted-foreground">{t('admin.products.current_price')}</span>
                                <div className="mt-1 text-2xl font-bold">{formatCurrency(product.price)}</div>
                            </div>

                            {product.compare_price && product.compare_price > product.price && (
                                <>
                                    <div>
                                        <span className="text-sm font-medium text-muted-foreground">{t('admin.products.compare_price')}</span>
                                        <div className="mt-1 text-lg text-muted-foreground line-through">{formatCurrency(product.compare_price)}</div>
                                    </div>
                                    {product.discount_percentage && (
                                        <div>
                                            <span className="text-sm font-medium text-muted-foreground">{t('admin.products.discount')}</span>
                                            <div className="mt-1">
                                                <Badge variant="destructive" className="text-lg">
                                                    -{product.discount_percentage}%
                                                </Badge>
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        {/* Quick Discount */}
                        <div className="mt-6 border-t pt-4">
                            {!isDiscounting ? (
                                <Button variant="outline" size="sm" onClick={() => setIsDiscounting(true)} className="w-full">
                                    <Percent className="mr-2 h-4 w-4" />
                                    {t('admin.products.quick_discount')}
                                </Button>
                            ) : (
                                <form onSubmit={handleQuickDiscount} className="space-y-3">
                                    <Label htmlFor="compare_price" className="text-sm">
                                        {t('admin.products.compare_price_for_discount')}
                                    </Label>
                                    <Input
                                        id="compare_price"
                                        type="number"
                                        step="0.01"
                                        value={discountData.compare_price}
                                        onChange={(e) => setDiscountData('compare_price', e.target.value)}
                                        placeholder={t('admin.products.placeholder_compare_price')}
                                    />
                                    {discountErrors.compare_price && (
                                        <p className="text-sm text-red-600 dark:text-red-400">{discountErrors.compare_price}</p>
                                    )}
                                    <div className="flex gap-2">
                                        <Button type="submit" size="sm" disabled={discountProcessing} className="flex-1">
                                            {discountProcessing ? t('admin.products.updating') : t('admin.products.set_discount')}
                                        </Button>
                                        <Button type="button" variant="outline" size="sm" onClick={() => setIsDiscounting(false)}>
                                            {t('admin.products.cancel')}
                                        </Button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Description */}
                {product.description_html && (
                    <Card>
                        <CardHeader className="pb-4">
                            <CardTitle className="text-lg">{t('admin.products.description')}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <RichText html={product.description_html} />
                        </CardContent>
                    </Card>
                )}

                {/* Reviews */}
                <Card>
                    <CardHeader className="pb-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Star className="h-5 w-5 text-yellow-500" />
                                <CardTitle className="text-lg">{t('admin.products.reviews')}</CardTitle>
                            </div>
                            <Button variant="outline" size="sm" onClick={() => setIsAddingReview(true)}>
                                <Plus className="mr-2 h-4 w-4" />
                                {t('admin.products.add_review')}
                            </Button>
                        </div>
                        <CardDescription>{t('admin.products.reviews_description')}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {/* Review Summary */}
                        <div className="flex items-center gap-4 rounded-lg bg-muted/50 p-4">
                            <div className="flex items-center gap-1">
                                <Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
                                <span className="text-lg font-bold">{product.average_rating.toFixed(1)}</span>
                            </div>
                            <div className="text-muted-foreground">
                                {product.review_count === 1
                                    ? t('admin.products.review_count_singular', { count: product.review_count })
                                    : t('admin.products.review_count_plural', { count: product.review_count })}
                            </div>
                        </div>

                        {/* Add Review Form */}
                        {isAddingReview && (
                            <form onSubmit={handleAddReview} className="space-y-4 rounded-lg border bg-muted/50 p-4">
                                <h4 className="font-medium">{t('admin.products.add_new_review')}</h4>
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                    <div>
                                        <Label htmlFor="user_name">{t('admin.products.customer_name')}</Label>
                                        <Input
                                            id="user_name"
                                            value={reviewData.user_name}
                                            onChange={(e) => setReviewData('user_name', e.target.value)}
                                            placeholder={t('admin.products.placeholder_customer_name')}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <Label htmlFor="rating">{t('admin.products.rating')}</Label>
                                        <Select value={reviewData.rating} onValueChange={(value) => setReviewData('rating', value)}>
                                            <SelectTrigger>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {[5, 4, 3, 2, 1].map((rating) => (
                                                    <SelectItem key={rating} value={rating.toString()}>
                                                        <div className="flex items-center gap-1">
                                                            {Array.from({ length: rating }, (_, i) => (
                                                                <Star key={i} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                                                            ))}
                                                            <span className="ml-2">{t('admin.products.stars_count', { count: rating })}</span>
                                                        </div>
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                                <div>
                                    <Label htmlFor="comment">{t('admin.products.review_comment')}</Label>
                                    <Textarea
                                        id="comment"
                                        value={reviewData.comment}
                                        onChange={(e) => setReviewData('comment', e.target.value)}
                                        placeholder={t('admin.products.placeholder_review_comment')}
                                        rows={3}
                                        required
                                    />
                                </div>
                                <div className="flex gap-2">
                                    <Button type="submit" size="sm" disabled={reviewProcessing} className="flex-1">
                                        {reviewProcessing ? t('admin.products.adding') : t('admin.products.add_review')}
                                    </Button>
                                    <Button type="button" variant="outline" size="sm" onClick={() => setIsAddingReview(false)}>
                                        {t('admin.products.cancel')}
                                    </Button>
                                </div>
                            </form>
                        )}

                        {/* Recent Reviews */}
                        {product.reviews && product.reviews.length > 0 ? (
                            <div className="space-y-4">
                                {product.reviews.slice(0, 5).map((review) => (
                                    <div key={review.id} className="border-b pb-4 last:border-b-0">
                                        <div className="mb-2 flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <span className="font-medium">{review.user.name}</span>
                                                <div className="flex items-center">
                                                    {Array.from({ length: 5 }, (_, i) => (
                                                        <Star
                                                            key={i}
                                                            className={`h-4 w-4 ${
                                                                i < review.rating
                                                                    ? 'fill-yellow-400 text-yellow-400'
                                                                    : 'text-gray-300 dark:text-gray-600'
                                                            }`}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                            <span className="text-sm text-muted-foreground">
                                                {new Date(review.created_at).toLocaleDateString(locale)}
                                            </span>
                                        </div>
                                        <p className="text-muted-foreground">{review.comment}</p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <div className="py-8 text-center text-muted-foreground">
                                <MessageSquare className="mx-auto mb-4 h-12 w-12 text-gray-300 dark:text-gray-600" />
                                <p>{t('admin.products.no_reviews_yet')}</p>
                                <p className="text-sm">{t('admin.products.be_first_to_review')}</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </AdminLayout>
    );
}
