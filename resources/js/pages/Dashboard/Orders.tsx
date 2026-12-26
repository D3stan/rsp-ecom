import OrderStatusTimeline from '@/components/orders/OrderStatusTimeline';
import OrderTracking from '@/components/orders/OrderTracking';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useMoney } from '@/hooks/use-money';
import useTranslation from '@/hooks/useTranslation';
import AppLayout from '@/layouts/app-layout';
import { type BreadcrumbItem, type Order } from '@/types';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Calendar, CheckCircle, Clock, CreditCard, Download, MapPin, Package, ShoppingBag, Star, Truck } from 'lucide-react';
import React from 'react';

interface OrdersPageProps {
    orders: Order[];
    userReviews?: { product_id: number }[]; // Products the user has already reviewed
}

const OrdersPage: React.FC<OrdersPageProps> = ({ orders, userReviews = [] }) => {
    const { t, locale } = useTranslation();

    const breadcrumbs: BreadcrumbItem[] = [
        {
            title: t('dashboard.title'),
            href: route('dashboard'),
        },
        {
            title: t('orders.title'),
            href: route('orders.index'),
        },
    ];
    const formatCurrency = useMoney();

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString(locale, {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    const getOrderStatusIcon = (status: string) => {
        switch (status.toLowerCase()) {
            case 'pending':
                return <Clock className="h-4 w-4" />;
            case 'processing':
                return <Package className="h-4 w-4" />;
            case 'shipped':
                return <Truck className="h-4 w-4" />;
            case 'delivered':
                return <CheckCircle className="h-4 w-4" />;
            default:
                return <Package className="h-4 w-4" />;
        }
    };

    const getOrderStatusColor = (status: string) => {
        switch (status.toLowerCase()) {
            case 'pending':
                return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-950/40 dark:text-yellow-300 dark:border-yellow-900';
            case 'processing':
                return 'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-900';
            case 'shipped':
                return 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-900';
            case 'delivered':
                return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-950/40 dark:text-green-300 dark:border-green-900';
            case 'cancelled':
                return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-900';
            default:
                return 'bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-700';
        }
    };

    const hasUserReviewedProduct = (productId: number) => {
        return userReviews.some((review) => review.product_id === productId);
    };

    const canReviewOrder = (order: Order) => {
        return order.status.toLowerCase() === 'delivered';
    };

    const getUnreviewedProducts = (order: Order) => {
        if (!canReviewOrder(order)) return [];
        return order.order_items?.filter((item) => item.product_id && !hasUserReviewedProduct(item.product_id)) || [];
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('orders.page_title')} />

            <div className="space-y-6 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <div className="mb-2 flex items-center gap-2">
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={route('dashboard')}>
                                    <ArrowLeft className="h-4 w-4" />
                                </Link>
                            </Button>
                            <h1 className="text-2xl font-bold tracking-tight">{t('orders.title')}</h1>
                        </div>
                        <p className="text-muted-foreground">{t('orders.description')}</p>
                    </div>

                    {orders.length > 0 && (
                        <div className="flex gap-2">
                            <Button variant="outline" size="sm">
                                <Download className="mr-2 h-4 w-4" />
                                {t('orders.export')}
                            </Button>
                        </div>
                    )}
                </div>

                {/* Orders List */}
                {orders.length === 0 ? (
                    <Card>
                        <CardContent className="pt-6">
                            <div className="py-8 text-center">
                                <ShoppingBag className="mx-auto h-12 w-12 text-muted-foreground" />
                                <h3 className="mt-2 text-lg font-medium">{t('orders.no_orders_title')}</h3>
                                <p className="mt-1 text-muted-foreground">{t('orders.no_orders_description')}</p>
                                <div className="mt-6">
                                    <Button asChild>
                                        <Link href={route('products')}>{t('orders.browse_products')}</Link>
                                    </Button>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ) : (
                    <div className="space-y-4">
                        {orders.map((order) => (
                            <Card key={order.id} className="overflow-hidden">
                                <CardHeader className="pb-4">
                                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                                        <div className="space-y-2">
                                            <CardTitle className="flex items-center gap-2">
                                                <Package className="h-5 w-5" />
                                                {t('orders.order_number', { id: order.order_number })}
                                            </CardTitle>
                                            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                                                <div className="flex items-center gap-1">
                                                    <Calendar className="h-4 w-4" />
                                                    {formatDate(order.created_at)}
                                                </div>
                                                <div className="flex items-center gap-1">
                                                    <CreditCard className="h-4 w-4" />
                                                    {formatCurrency(order.total_amount || order.total)}
                                                </div>
                                                <div>
                                                    {order.order_items.length} {order.order_items.length === 1 ? t('orders.item') : t('orders.items')}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-col gap-2 sm:items-end">
                                            <Badge variant="outline" className={`${getOrderStatusColor(order.status)} flex w-fit items-center gap-1`}>
                                                {getOrderStatusIcon(order.status)}
                                                {t(`orders.status.${order.status.toLowerCase()}`)}
                                            </Badge>

                                            {/* Tracking Number for Shipped Orders */}
                                            {order.status.toLowerCase() === 'shipped' && order.tracking_number && (
                                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                                    <MapPin className="h-3 w-3" />
                                                    {t('orders.tracking')}: {order.tracking_number}
                                                </div>
                                            )}

                                            {/* Review Button for Completed Orders */}
                                            {canReviewOrder(order) && getUnreviewedProducts(order).length > 0 && (
                                                <Button size="sm" className="w-fit" asChild>
                                                    <Link href={route('reviews.create', { product: getUnreviewedProducts(order)[0].product_id })}>
                                                        <Star className="mr-2 h-4 w-4" />
                                                        {t('orders.write_review')}
                                                    </Link>
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </CardHeader>

                                <CardContent>
                                    <Accordion type="single" collapsible className="w-full">
                                        <AccordionItem value="details" className="border-none">
                                            <AccordionTrigger className="py-2 hover:no-underline">
                                                <span className="text-sm font-medium">{t('orders.view_order_details')}</span>
                                            </AccordionTrigger>
                                            <AccordionContent>
                                                <div className="grid gap-6 pt-4 lg:grid-cols-2">
                                                    {/* Order Items */}
                                                    <div className="space-y-4">
                                                        <h4 className="font-medium">{t('orders.items_ordered')}</h4>
                                                        <div className="space-y-3">
                                                            {order.order_items.map((item) => (
                                                                <div key={item.id} className="flex gap-3 rounded-lg border p-3">
                                                                    <div className="flex-shrink-0">
                                                                        {item.product.image_url ? (
                                                                            <img
                                                                                src={item.product.image_url}
                                                                                alt={item.product.name}
                                                                                className="h-16 w-16 rounded-md object-cover"
                                                                            />
                                                                        ) : (
                                                                            <div className="flex h-16 w-16 items-center justify-center rounded-md bg-muted">
                                                                                <Package className="h-6 w-6 text-muted-foreground" />
                                                                            </div>
                                                                        )}
                                                                    </div>

                                                                    <div className="min-w-0 flex-1">
                                                                        <h5 className="truncate font-medium">{item.product.name}</h5>
                                                                        <div className="mt-1 flex flex-wrap gap-2 text-sm text-muted-foreground">
                                                                            {item.variant_name && <span>{item.variant_name}</span>}
                                                                            <span>
                                                                                {t('orders.qty')}: {item.quantity}
                                                                            </span>
                                                                        </div>
                                                                        <div className="mt-2 flex items-center justify-between">
                                                                            <div className="font-medium">
                                                                                {formatCurrency(item.price * item.quantity)}
                                                                            </div>
                                                                            {canReviewOrder(order) &&
                                                                                item.product_id &&
                                                                                !hasUserReviewedProduct(item.product_id) && (
                                                                                    <Button size="sm" variant="outline" asChild>
                                                                                        <Link
                                                                                            href={route('reviews.create', {
                                                                                                product: item.product_id,
                                                                                            })}
                                                                                        >
                                                                                            <Star className="mr-1 h-4 w-4" />
                                                                                            {t('orders.review')}
                                                                                        </Link>
                                                                                    </Button>
                                                                                )}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    {/* Order Tracking */}
                                                    <div className="space-y-4">
                                                        <h4 className="font-medium">{t('orders.order_status')}</h4>
                                                        <div className="space-y-4 rounded-lg border p-4">
                                                            <OrderStatusTimeline status={order.status} />

                                                            {/* Customer-facing shipment tracking (link, status, events, cancelled/refunded state) */}
                                                            <OrderTracking order={order} />
                                                        </div>
                                                    </div>
                                                </div>
                                            </AccordionContent>
                                        </AccordionItem>
                                    </Accordion>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
};

export default OrdersPage;
