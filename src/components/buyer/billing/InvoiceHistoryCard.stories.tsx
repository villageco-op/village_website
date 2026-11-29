import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, fn, userEvent, within } from '@storybook/test';

import { InvoiceHistoryCard } from './InvoiceHistoryCard';

import { Toaster } from '@/components/ui/sonner';
import type { OrderStatus, OrderSummary } from '@/lib/api/generated/models';
import { generateMockOrders } from '@/lib/storybook/utils/mockGenerators';

const POST_PAYMENT_STATUSES: OrderStatus[] = ['completed', 'paid', 'refund_pending', 'disputed'];

const TWO_HOURS_AGO = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
const FIFTEEN_MINS_AGO = new Date(Date.now() - 15 * 60 * 1000).toISOString();

function withStatusesAndReceipts(orders: OrderSummary[]): OrderSummary[] {
  return orders.map((order, index) => {
    const status = POST_PAYMENT_STATUSES[index % POST_PAYMENT_STATUSES.length];
    const receiptScenario = index % 3;

    if (receiptScenario === 0) {
      return {
        ...order,
        status,
        createdAt: TWO_HOURS_AGO,
        stripeReceiptUrl: `https://pay.stripe.com/receipts/mock_${order.id.slice(0, 8)}`,
      };
    }

    if (receiptScenario === 1) {
      return {
        ...order,
        status,
        createdAt: TWO_HOURS_AGO,
        scheduledTime: TWO_HOURS_AGO,
        stripeReceiptUrl: null,
      };
    }

    return {
      ...order,
      status,
      createdAt: FIFTEEN_MINS_AGO,
      scheduledTime: FIFTEEN_MINS_AGO,
      stripeReceiptUrl: null,
    };
  });
}

const MIXED_ORDER_LIST = withStatusesAndReceipts(generateMockOrders(4));
const LONG_ORDER_LIST = withStatusesAndReceipts(generateMockOrders(20));

const meta: Meta<typeof InvoiceHistoryCard> = {
  title: 'Buyer/Billing/InvoiceHistoryCard',
  component: InvoiceHistoryCard,
  parameters: {
    layout: 'padded',
    nextjs: {
      appDirectory: true,
    },
  },
  tags: ['autodocs'],
  args: {
    onDownload: fn(),
    isDownloading: false,
    statusFilter: 'all',
    setStatusFilter: fn(),
    timeframeFilter: 'all',
    setTimeframeFilter: fn(),
  },
  decorators: [
    (Story) => (
      <div className="max-w-5xl mx-auto">
        <Story />
        <Toaster />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof InvoiceHistoryCard>;

export const Default: Story = {
  args: {
    orders: MIXED_ORDER_LIST,
  },
};

export const ReceiptErrorStates: Story = {
  args: {
    orders: MIXED_ORDER_LIST,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Statuses rendered across rows
    await expect(canvas.getByText(/completed/i)).toBeInTheDocument();
    await expect(canvas.getByText(/paid/i)).toBeInTheDocument();
    await expect(canvas.getByText(/refund_pending/i)).toBeInTheDocument();
    await expect(canvas.getByText(/disputed/i)).toBeInTheDocument();

    // Receipt states: valid button, overdue missing receipt with /shop/help link, and recent pending receipt
    await expect(canvas.getAllByRole('button', { name: /^Receipt$/i }).length).toBeGreaterThan(0);
    await expect(canvas.getByText(/Missing receipt/i)).toBeInTheDocument();

    const helpLink = canvas.getByRole('link', { name: /Contact support/i });
    await expect(helpLink).toHaveAttribute('href', '/shop/help');

    // Clicking a recent order without a receipt shows the pending toast
    const pendingButton = canvas.getByRole('button', { name: /Pending receipt/i });
    await userEvent.click(pendingButton);
  },
};

export const EmptyState: Story = {
  args: {
    orders: [],
  },
};

export const LongHistory: Story = {
  args: {
    orders: LONG_ORDER_LIST,
  },
};

export const Mobile: Story = {
  parameters: {
    viewport: {
      defaultViewport: 'mobile1',
    },
  },
  args: {
    ...Default.args,
  },
};
