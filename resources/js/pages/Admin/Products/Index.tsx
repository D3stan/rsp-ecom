import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { useSetting } from '@/hooks/use-setting';
import { useTranslation } from '@/hooks/useTranslation';
import AdminLayout from '@/layouts/admin-layout';
import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ChevronDown,
    ChevronUp,
    DollarSign,
    Edit,
    Eye,
    Filter,
    Minus,
    MoreHorizontal,
    Package,
    Plus,
    Search,
    Tag,
    Trash2,
    TrendingUp,
    Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';

interface Product {
    id: number;
    name: string;
    slug: string;
    description?: string;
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
    discount_percentage?: number;
    average_rating: number;
    review_count: number;
}

interface Category {
    id: number;
    name: string;
    slug: string;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Props {
    // Laravel paginator as serialised by Inertia: the pagination fields sit next to `data` (no `meta`)
    products: {
        data: Product[];
        total: number;
        per_page: number;
        current_page: number;
        last_page: number;
        from: number | null;
        to: number | null;
        links: PaginationLink[];
    };
    categories: Category[];
    filters: {
        search?: string;
        category?: string;
        status?: string;
        stock_filter?: string;
        sort?: string;
        direction?: 'asc' | 'desc';
        page?: string;
    };
    stats: {
        total_products: number;
        active_products: number;
        low_stock_count: number;
        total_value: number;
    };
}

const statusColors = {
    active: 'bg-green-100 text-green-800 dark:bg-green-950/40 dark:text-green-300',
    inactive: 'bg-muted text-foreground',
    draft: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-950/40 dark:text-yellow-300',
    unlisted: 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300',
};

export default function ProductsIndex({ products, categories, filters, stats }: Props) {
    const { t, locale } = useTranslation();
    const lowStockThreshold = useSetting('inventory.low_stock_threshold', 10);
    const [search, setSearch] = useState(filters.search || '');
    const [categoryFilter, setCategoryFilter] = useState(filters.category || '');
    const [statusFilter, setStatusFilter] = useState(filters.status || '');
    const [stockFilter, setStockFilter] = useState(filters.stock_filter || '');
    const [isStatsOpen, setIsStatsOpen] = useState(false);

    // Add safety checks for products data
    const productsData = products?.data || [];
    const productsMeta = {
        total: products?.total ?? 0,
        per_page: products?.per_page ?? 20,
        current_page: products?.current_page ?? 1,
        last_page: products?.last_page ?? 1,
        from: products?.from ?? 0,
        to: products?.to ?? 0,
    };
    const productsLinks = products?.links || [];

    // Instant filtering - apply filters immediately on change
    useEffect(() => {
        // Pagination remounts the page: without this check the effect would reload it without `page` (back to page 1)
        if (
            search === (filters.search || '') &&
            categoryFilter === (filters.category || '') &&
            statusFilter === (filters.status || '') &&
            stockFilter === (filters.stock_filter || '')
        ) {
            return;
        }

        const timeoutId = setTimeout(() => {
            router.get(
                '/admin/products',
                {
                    search: search || undefined,
                    category: categoryFilter || undefined,
                    status: statusFilter || undefined,
                    stock_filter: stockFilter || undefined,
                },
                {
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                },
            );
        }, 300); // 300ms debounce for search

        return () => clearTimeout(timeoutId);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- deps are the local filter state; filters.* is only compared to skip redundant reloads
    }, [search, categoryFilter, statusFilter, stockFilter]);

    const clearFilters = () => {
        setSearch('');
        setCategoryFilter('');
        setStatusFilter('');
        setStockFilter('');
        router.get('/admin/products');
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: 'EUR',
        }).format(amount);
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString(locale, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    const getStatusBadge = (status: string) => {
        const labels: Record<string, string> = {
            active: t('admin.products.status_active'),
            inactive: t('admin.products.status_inactive'),
            draft: t('admin.products.status_draft'),
            unlisted: t('admin.products.status_unlisted'),
        };
        return (
            <Badge className={statusColors[status as keyof typeof statusColors]} variant="secondary">
                {labels[status] || status.charAt(0).toUpperCase() + status.slice(1)}
            </Badge>
        );
    };

    const getStockBadge = (stock: number) => {
        if (stock === 0) {
            return (
                <Badge className="bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-300" variant="secondary">
                    {t('admin.products.stock_out_of_stock')}
                </Badge>
            );
        }
        if (stock <= lowStockThreshold) {
            return (
                <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-950/40 dark:text-orange-300" variant="secondary">
                    {t('admin.products.stock_low_stock')}
                </Badge>
            );
        }
        return (
            <Badge className="bg-green-100 text-green-800 dark:bg-green-950/40 dark:text-green-300" variant="secondary">
                {t('admin.products.stock_in_stock')}
            </Badge>
        );
    };

    const handleQuickStock = (productId: number, increment: boolean) => {
        router.patch(
            `/admin/products/${productId}/quick-stock`,
            {
                increment,
            },
            {
                preserveState: true,
                preserveScroll: true,
            },
        );
    };

    const handleDeleteProduct = (productId: number, productName: string) => {
        if (window.confirm(t('admin.products.delete_confirm', { name: productName }))) {
            router.delete(`/admin/products/${productId}`, {
                preserveState: true,
                onSuccess: () => {
                    // Optional: Show success message or refresh data
                },
                onError: (errors) => {
                    console.error('Error deleting product:', errors);
                },
            });
        }
    };

    return (
        <AdminLayout
            breadcrumbs={[
                { title: t('admin.nav.admin'), href: '/admin/dashboard' },
                { title: t('admin.products.title'), href: '/admin/products' },
            ]}
        >
            <Head title={t('admin.products.head_title')} />

            <div className="space-y-4 p-4 md:p-6">
                {/* Mobile-First Page Header */}
                <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{t('admin.products.title')}</h1>
                        <p className="text-sm text-muted-foreground md:text-base">{t('admin.products.manage_description')}</p>
                    </div>
                    <Button asChild>
                        <Link href="/admin/products/create">
                            <Plus className="mr-2 h-4 w-4" />
                            {t('admin.products.add_product')}
                        </Link>
                    </Button>
                </div>

                {/* Collapsible Stats Cards */}
                <Collapsible open={isStatsOpen} onOpenChange={setIsStatsOpen}>
                    <CollapsibleTrigger asChild>
                        <Button variant="outline" className="w-full justify-between" size="sm">
                            <span className="flex items-center gap-2">
                                <TrendingUp className="h-4 w-4" />
                                {t('admin.products.quick_stats')}
                            </span>
                            {isStatsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="mt-4 space-y-4">
                        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                            <Card className="p-4">
                                <div className="mb-2 flex items-center space-x-2">
                                    <Package className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                    <h3 className="text-xs font-medium">{t('admin.products.stats_total')}</h3>
                                </div>
                                <div>
                                    <p className="text-lg font-bold">{stats.total_products}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {t('admin.products.stats_active_count', { count: stats.active_products })}
                                    </p>
                                </div>
                            </Card>

                            <Card className="p-4">
                                <div className="mb-2 flex items-center space-x-2">
                                    <DollarSign className="h-4 w-4 text-green-700 dark:text-green-400" />
                                    <h3 className="text-xs font-medium">{t('admin.products.stats_value')}</h3>
                                </div>
                                <div>
                                    <p className="text-lg font-bold">{formatCurrency(stats.total_value)}</p>
                                    <p className="text-xs text-muted-foreground">{t('admin.products.stats_inventory')}</p>
                                </div>
                            </Card>

                            <Card className="p-4">
                                <div className="mb-2 flex items-center space-x-2">
                                    <AlertTriangle className="h-4 w-4 text-orange-700 dark:text-orange-400" />
                                    <h3 className="text-xs font-medium">{t('admin.products.stats_low_stock')}</h3>
                                </div>
                                <div>
                                    <p className="text-lg font-bold text-orange-700 dark:text-orange-400">{stats.low_stock_count}</p>
                                    <p className="text-xs text-muted-foreground">{t('admin.products.stats_need_attention')}</p>
                                </div>
                            </Card>

                            <Card className="p-4">
                                <div className="mb-2 flex items-center space-x-2">
                                    <Tag className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                                    <h3 className="text-xs font-medium">{t('admin.products.stats_categories')}</h3>
                                </div>
                                <div>
                                    <p className="text-lg font-bold">{categories.length}</p>
                                    <p className="text-xs text-muted-foreground">{t('admin.products.stats_active')}</p>
                                </div>
                            </Card>
                        </div>
                    </CollapsibleContent>
                </Collapsible>

                {/* Mobile-First Filters */}
                <Card className="p-4">
                    <div className="space-y-3">
                        {/* Search Bar */}
                        <div className="relative">
                            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 transform text-muted-foreground" />
                            <Input
                                placeholder={t('admin.products.search_placeholder')}
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="pl-10"
                            />
                        </div>

                        {/* Filter Dropdowns */}
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">{t('admin.products.category')}</label>
                                <select
                                    value={categoryFilter}
                                    onChange={(e) => setCategoryFilter(e.target.value)}
                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                >
                                    <option value="">{t('admin.products.all_categories')}</option>
                                    {categories.map((category) => (
                                        <option key={category.id} value={category.slug}>
                                            {category.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">{t('admin.products.status')}</label>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                >
                                    <option value="">{t('admin.products.all_status')}</option>
                                    <option value="active">{t('admin.products.status_active')}</option>
                                    <option value="inactive">{t('admin.products.status_inactive')}</option>
                                    <option value="draft">{t('admin.products.status_draft')}</option>
                                    <option value="unlisted">{t('admin.products.status_unlisted')}</option>
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-muted-foreground">{t('admin.products.stock')}</label>
                                <select
                                    value={stockFilter}
                                    onChange={(e) => setStockFilter(e.target.value)}
                                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                >
                                    <option value="">{t('admin.products.all_stock')}</option>
                                    <option value="in-stock">{t('admin.products.stock_in_stock')}</option>
                                    <option value="low-stock">{t('admin.products.stock_low_stock')}</option>
                                    <option value="out-of-stock">{t('admin.products.stock_out_of_stock')}</option>
                                </select>
                            </div>

                            <div className="flex items-end">
                                {(search || categoryFilter || statusFilter || stockFilter) && (
                                    <Button onClick={clearFilters} variant="outline" size="sm" className="w-full">
                                        {t('admin.products.clear_filters')}
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>
                </Card>

                {/* Mobile-First Products Table */}
                <Card>
                    {/* Desktop Table View */}
                    <div className="hidden overflow-x-auto md:block">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b">
                                    <th className="p-4 text-left font-medium">{t('admin.products.table_product')}</th>
                                    <th className="p-4 text-left font-medium">{t('admin.products.table_category')}</th>
                                    <th className="p-4 text-left font-medium">{t('admin.products.table_price')}</th>
                                    <th className="p-4 text-left font-medium">{t('admin.products.table_stock')}</th>
                                    <th className="p-4 text-left font-medium">{t('admin.products.table_status')}</th>
                                    <th className="p-4 text-left font-medium">{t('admin.products.table_date')}</th>
                                    <th className="p-4 text-right font-medium">{t('admin.products.table_actions')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {productsData.length > 0 ? (
                                    productsData.map((product) => (
                                        <tr key={product.id} className="border-b hover:bg-muted/50">
                                            <td className="p-4">
                                                <div className="flex items-center space-x-3">
                                                    <div className="h-10 w-10 flex-shrink-0 overflow-hidden rounded-lg bg-muted">
                                                        <img
                                                            src={product.main_image_url}
                                                            alt={product.name}
                                                            className="h-full w-full object-cover"
                                                            onError={(e) => {
                                                                e.currentTarget.src = '/images/product.png';
                                                            }}
                                                        />
                                                    </div>
                                                    <div>
                                                        <Link
                                                            href={`/admin/products/${product.id}`}
                                                            className="font-medium text-primary hover:underline"
                                                        >
                                                            {product.name}
                                                        </Link>
                                                        <p className="text-sm text-muted-foreground">{product.sku || t('admin.products.no_sku')}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                <span className="text-sm">{product.category?.name || t('admin.products.no_category')}</span>
                                            </td>
                                            <td className="p-4">
                                                <div>
                                                    <span className="font-medium">{formatCurrency(product.price)}</span>
                                                    {product.compare_price && product.compare_price > product.price && (
                                                        <p className="text-xs text-muted-foreground line-through">
                                                            {formatCurrency(product.compare_price)}
                                                        </p>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                <div className="flex items-center space-x-2">
                                                    <span className="font-medium">{product.stock_quantity}</span>
                                                    {getStockBadge(product.stock_quantity)}
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                <div className="space-y-1">
                                                    {getStatusBadge(product.status)}
                                                    {product.featured && (
                                                        <div>
                                                            <Badge
                                                                className="bg-yellow-100 text-yellow-800 dark:bg-yellow-950/40 dark:text-yellow-300"
                                                                variant="secondary"
                                                            >
                                                                {t('admin.products.featured')}
                                                            </Badge>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                <span className="text-sm">{formatDate(product.created_at)}</span>
                                            </td>
                                            <td className="p-4 text-right">
                                                <div className="flex items-center justify-end space-x-1">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => handleQuickStock(product.id, false)}
                                                        className="h-7 w-7 p-0"
                                                    >
                                                        <Minus className="h-3 w-3" />
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => handleQuickStock(product.id, true)}
                                                        className="h-7 w-7 p-0"
                                                    >
                                                        <Plus className="h-3 w-3" />
                                                    </Button>
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button variant="ghost" size="sm">
                                                                <MoreHorizontal className="h-4 w-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem asChild>
                                                                <Link href={`/admin/products/${product.id}`}>
                                                                    <Eye className="mr-2 h-4 w-4" />
                                                                    {t('admin.products.view_details')}
                                                                </Link>
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem asChild>
                                                                <Link href={`/admin/products/${product.id}/edit`}>
                                                                    <Edit className="mr-2 h-4 w-4" />
                                                                    {t('admin.products.edit_product')}
                                                                </Link>
                                                            </DropdownMenuItem>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem asChild>
                                                                <Link href={`/admin/products/${product.id}?discount=1`}>
                                                                    <Zap className="mr-2 h-4 w-4" />
                                                                    {t('admin.products.flash_discount')}
                                                                </Link>
                                                            </DropdownMenuItem>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem
                                                                className="text-red-600 dark:text-red-400"
                                                                onClick={() => handleDeleteProduct(product.id, product.name)}
                                                            >
                                                                <Trash2 className="mr-2 h-4 w-4" />
                                                                {t('admin.products.delete_product')}
                                                            </DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan={7} className="py-8 text-center text-muted-foreground">
                                            {t('admin.products.no_products_found')}
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Card View */}
                    <div className="space-y-3 p-3 md:hidden">
                        {productsData.length > 0 ? (
                            productsData.map((product) => (
                                <Card key={product.id} className="p-4">
                                    <div className="mb-3 flex items-start justify-between">
                                        <div className="flex items-center space-x-3">
                                            <div className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-lg bg-muted">
                                                <img
                                                    src={product.main_image_url}
                                                    alt={product.name}
                                                    className="h-full w-full object-cover"
                                                    onError={(e) => {
                                                        e.currentTarget.src = '/images/product.png';
                                                    }}
                                                />
                                            </div>
                                            <div>
                                                <Link href={`/admin/products/${product.id}`} className="font-medium text-primary hover:underline">
                                                    {product.name}
                                                </Link>
                                                <p className="text-sm text-muted-foreground">{product.sku || t('admin.products.no_sku')}</p>
                                            </div>
                                        </div>
                                        <div className="flex gap-2">
                                            {getStatusBadge(product.status)}
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="sm">
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem asChild>
                                                        <Link href={`/admin/products/${product.id}`}>
                                                            <Eye className="mr-2 h-4 w-4" />
                                                            {t('admin.products.view_details')}
                                                        </Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem asChild>
                                                        <Link href={`/admin/products/${product.id}/edit`}>
                                                            <Edit className="mr-2 h-4 w-4" />
                                                            {t('admin.products.edit_product')}
                                                        </Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem asChild>
                                                        <Link href={`/admin/products/${product.id}?discount=1`}>
                                                            <Zap className="mr-2 h-4 w-4" />
                                                            {t('admin.products.flash_discount')}
                                                        </Link>
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem
                                                        className="text-red-600 dark:text-red-400"
                                                        onClick={() => handleDeleteProduct(product.id, product.name)}
                                                    >
                                                        <Trash2 className="mr-2 h-4 w-4" />
                                                        {t('admin.products.delete_product')}
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-muted-foreground">{t('admin.products.label_category')}</span>
                                            <span className="text-sm">{product.category?.name || t('admin.products.no_category')}</span>
                                        </div>

                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-muted-foreground">{t('admin.products.label_price')}</span>
                                            <div className="text-right">
                                                <span className="font-bold">{formatCurrency(product.price)}</span>
                                                {product.compare_price && product.compare_price > product.price && (
                                                    <p className="text-xs text-muted-foreground line-through">
                                                        {formatCurrency(product.compare_price)}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-muted-foreground">{t('admin.products.label_stock')}</span>
                                            <div className="flex items-center space-x-2">
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => handleQuickStock(product.id, false)}
                                                    className="h-6 w-6 p-0"
                                                >
                                                    <Minus className="h-3 w-3" />
                                                </Button>
                                                <span className="text-sm font-bold">{product.stock_quantity}</span>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => handleQuickStock(product.id, true)}
                                                    className="h-6 w-6 p-0"
                                                >
                                                    <Plus className="h-3 w-3" />
                                                </Button>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between">
                                            <span className="text-sm text-muted-foreground">{t('admin.products.label_stock_status')}</span>
                                            {getStockBadge(product.stock_quantity)}
                                        </div>

                                        {product.featured && (
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm text-muted-foreground">{t('admin.products.label_featured')}</span>
                                                <Badge
                                                    className="bg-yellow-100 text-yellow-800 dark:bg-yellow-950/40 dark:text-yellow-300"
                                                    variant="secondary"
                                                >
                                                    {t('admin.products.featured')}
                                                </Badge>
                                            </div>
                                        )}
                                    </div>
                                </Card>
                            ))
                        ) : (
                            <div className="py-8 text-center text-muted-foreground">{t('admin.products.no_products_found')}</div>
                        )}
                    </div>

                    {/* Mobile-First Pagination */}
                    {productsMeta.last_page > 1 && (
                        <div className="border-t px-4 py-4">
                            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                                <p className="text-center text-sm text-muted-foreground md:text-left">
                                    {t('admin.products.pagination_showing', {
                                        from: productsMeta.from,
                                        to: productsMeta.to,
                                        total: productsMeta.total,
                                    })}
                                </p>
                                <div className="flex items-center justify-center space-x-1 md:space-x-2">
                                    {productsLinks.map((link, index) => (
                                        <Button
                                            key={index}
                                            variant={link.active ? 'default' : 'outline'}
                                            size="sm"
                                            onClick={() => link.url && router.get(link.url)}
                                            disabled={!link.url}
                                            dangerouslySetInnerHTML={{ __html: link.label }}
                                            className="h-8 min-w-[32px]"
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </Card>

                {/* Mobile Bottom Navigation */}
                <div className="safe-area-pb fixed right-0 bottom-0 left-0 border-t bg-background p-4 md:hidden">
                    <div className="flex justify-center gap-4">
                        <Button variant="outline" size="sm" onClick={() => setIsStatsOpen(!isStatsOpen)} className="flex-1">
                            <TrendingUp className="mr-2 h-4 w-4" />
                            {t('admin.products.mobile_nav_stats')}
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="flex-1">
                            <Filter className="mr-2 h-4 w-4" />
                            {t('admin.products.mobile_nav_filters')}
                        </Button>
                        <Button variant="outline" size="sm" asChild className="flex-1">
                            <Link href="/admin/products/create">
                                <Plus className="mr-2 h-4 w-4" />
                                {t('admin.products.mobile_nav_add')}
                            </Link>
                        </Button>
                    </div>
                </div>

                {/* Add bottom padding to account for fixed navigation */}
                <div className="h-20 md:hidden"></div>
            </div>
        </AdminLayout>
    );
}
