'use client';

import { AlertCircle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { EmptyState } from '@/components/ui/state-displays';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AmountCell,
  FulfillmentCell,
  OrderProductCell,
  StatusCell,
} from '@/components/ui/table-cells';
import { SelectableTableRow } from '@/components/ui/table-row-selectable';
import type { OrderStatus, OrderSummary } from '@/lib/api/generated/models';
import { formatAppDate } from '@/lib/date-utils';

const ONE_HOUR_MS = 60 * 60 * 1000;

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  paid: 'Paid',
  completed: 'Completed',
  canceled: 'Canceled',
  disputed: 'Disputed',
  refund_pending: 'Refund Pending',
};

const FILTERABLE_STATUSES: OrderStatus[] = ['completed', 'paid', 'refund_pending', 'disputed'];

function isOlderThanOneHour(order: OrderSummary): boolean {
  const rawDate = order.createdAt || order.scheduledTime;
  if (!rawDate) return false;
  const timestamp = new Date(rawDate).getTime();
  if (Number.isNaN(timestamp)) return false;
  return Date.now() - timestamp > ONE_HOUR_MS;
}

interface InvoiceHistoryCardProps {
  orders: OrderSummary[];
  onDownload: () => Promise<void>;
  isDownloading?: boolean;
  statusFilter: OrderStatus | 'all';
  setStatusFilter: (val: OrderStatus | 'all') => void;
  timeframeFilter: string;
  setTimeframeFilter: (val: string) => void;
}

/**
 * Displays a table of the buyer's post-payment orders with status, receipt handling,
 * filtering, routing, and CSV download functionality.
 * @param props - Props for the orders and filter states
 * @param props.orders - The orders to display
 * @param props.onDownload - When download is triggered
 * @param props.isDownloading - True when downloading is occurring
 * @param props.statusFilter - Currently selected status
 * @param props.setStatusFilter - When the status filter is set
 * @param props.timeframeFilter - Currently selected timeframe
 * @param props.setTimeframeFilter - When the timeframe is set
 * @returns A card containing filters and a table of orders
 */
export function InvoiceHistoryCard({
  orders,
  onDownload,
  isDownloading,
  statusFilter,
  setStatusFilter,
  timeframeFilter,
  setTimeframeFilter,
}: InvoiceHistoryCardProps) {
  const router = useRouter();

  const handleReceiptClick = (e: React.MouseEvent, order: OrderSummary) => {
    e.stopPropagation();

    if (order.stripeReceiptUrl) {
      window.open(order.stripeReceiptUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    if (isOlderThanOneHour(order)) {
      toast.error(
        <span>
          Receipt unavailable after 1 hour. Please{' '}
          <Link
            href="/shop/help"
            className="underline font-semibold"
            onClick={(linkEvent) => linkEvent.stopPropagation()}
          >
            contact support (/shop/help)
          </Link>
          .
        </span>,
      );
    } else {
      toast.info('Receipt is still being generated. Please check back shortly.');
    }
  };

  return (
    <Card>
      <CardContent className="p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-heading text-[0.95rem] font-bold text-ink">Invoice History</h2>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="h-8 text-xs"
            onClick={() => void onDownload()}
            disabled={orders.length === 0 || isDownloading}
          >
            {isDownloading ? (
              <>
                <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                Downloading...
              </>
            ) : (
              'Download All'
            )}
          </Button>
        </div>

        {/* Filters Section */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
          <Select
            value={statusFilter}
            onValueChange={(val) => setStatusFilter(val as OrderStatus | 'all')}
          >
            <SelectTrigger title="Status filter select" className="w-full sm:w-48">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {FILTERABLE_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {STATUS_LABELS[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={timeframeFilter} onValueChange={(val) => setTimeframeFilter(val)}>
            <SelectTrigger title="Timeframe filter select" className="w-full sm:w-48">
              <SelectValue placeholder="Filter by timeframe" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="7d">Last 7 Days</SelectItem>
              <SelectItem value="30d">Last 30 Days</SelectItem>
              <SelectItem value="90d">Last 90 Days</SelectItem>
            </SelectContent>
          </Select>

          {(statusFilter !== 'all' || timeframeFilter !== 'all') && (
            <Button
              onClick={() => {
                setStatusFilter('all');
                setTimeframeFilter('all');
              }}
              className="text-sm font-semibold text-forest hover:underline"
              variant="ghost"
            >
              Clear filters
            </Button>
          )}
        </div>

        {orders.length === 0 ? (
          <EmptyState title="No orders found matching your filters." />
        ) : (
          <Table className="w-full">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Date</TableHead>
                <TableHead>Product</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Total</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-right">Receipt</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => {
                const dateStr = formatAppDate(order.scheduledTime || order.createdAt, 'dayMonth');
                const hasReceipt = Boolean(order.stripeReceiptUrl);
                const overdueReceipt = !hasReceipt && isOlderThanOneHour(order);

                return (
                  <SelectableTableRow
                    id={order.id}
                    key={order.id}
                    onSelect={() => router.push(`/orders/${order.id}`)}
                  >
                    <TableCell>{dateStr}</TableCell>
                    <OrderProductCell
                      title={order.items[0]?.product.title}
                      image={order.items[0]?.product?.images?.[0]}
                      extraCount={order.items.length - 1}
                    />
                    <FulfillmentCell fulfillmentType={order.fulfillmentType} />
                    <AmountCell amount={order.totalAmount} />
                    <StatusCell status={order.status} />
                    <TableCell className="text-right">
                      {hasReceipt ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={(e) => handleReceiptClick(e, order)}
                        >
                          Receipt
                        </Button>
                      ) : overdueReceipt ? (
                        <div
                          className="inline-flex flex-col items-end gap-0.5 text-xs"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="inline-flex items-center gap-1 font-medium text-destructive">
                            <AlertCircle className="h-3.5 w-3.5" />
                            Missing receipt
                          </span>
                          <Link
                            href="/shop/help"
                            className="text-[11px] font-semibold text-forest underline hover:opacity-80"
                          >
                            Contact support
                          </Link>
                        </div>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 text-xs text-muted-foreground"
                          onClick={(e) => handleReceiptClick(e, order)}
                        >
                          Pending receipt
                        </Button>
                      )}
                    </TableCell>
                  </SelectableTableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
