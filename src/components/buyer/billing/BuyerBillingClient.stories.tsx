import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect, userEvent, within } from '@storybook/test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { delay, http, HttpResponse } from 'msw';

import BuyerBillingClient from './BuyerBillingClient';

import { Toaster } from '@/components/ui/sonner';
import type { OrderStatus, OrderSummary } from '@/lib/api/generated/models';
import { BASE_MOCK_BILLING_SUMMARY } from '@/lib/storybook/mocks/billing.mock';
import { createPaginatedResponse, generateMockOrders } from '@/lib/storybook/utils/mockGenerators';

const mockedQueryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      gcTime: 0,
    },
  },
});

const PAGE_LIMIT = 12;
const POST_PAYMENT_STATUSES: OrderStatus[] = ['completed', 'paid', 'refund_pending', 'disputed'];

const TWO_HOURS_AGO = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
const FIFTEEN_MINS_AGO = new Date(Date.now() - 15 * 60 * 1000).toISOString();

const PAGINATED_INVOICES_DATA: OrderSummary[] = generateMockOrders(25).map((order, index) => {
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

const meta: Meta<typeof BuyerBillingClient> = {
  title: 'Buyer/Billing/BillingPage',
  component: BuyerBillingClient,
  parameters: {
    layout: 'fullscreen',
    nextjs: {
      appDirectory: true,
    },
  },
  decorators: [
    (Story) => {
      mockedQueryClient.clear();
      return (
        <QueryClientProvider client={mockedQueryClient}>
          <Toaster />
          <div className="bg-off-white min-h-screen p-6">
            <div className="max-w-5xl mx-auto">
              <Story />
            </div>
          </div>
        </QueryClientProvider>
      );
    },
  ],
};

export default meta;
type Story = StoryObj<typeof BuyerBillingClient>;

export const Default: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get('*/api/buyer/billing-summary', () => HttpResponse.json(BASE_MOCK_BILLING_SUMMARY)),
        http.get('*/api/orders', () => {
          return HttpResponse.json(createPaginatedResponse(PAGINATED_INVOICES_DATA, 1, 4));
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(await canvas.findByText(/Billing Summary/i)).toBeInTheDocument();
    await expect(canvas.getAllByRole('button', { name: /^Receipt$/i })[0]).toBeInTheDocument();
    await expect(canvas.getByText(/Missing receipt/i)).toBeInTheDocument();
    await expect(canvas.getByRole('link', { name: /Contact support/i })).toHaveAttribute(
      'href',
      '/shop/help',
    );
    await expect(canvas.getByRole('button', { name: /Pending receipt/i })).toBeInTheDocument();
  },
};

/**
 * Pagination state for the invoice history table.
 */
export const PaginatedHistory: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get('*/api/buyer/billing-summary', () => HttpResponse.json(BASE_MOCK_BILLING_SUMMARY)),
        http.get('*/api/orders', ({ request }) => {
          const url = new URL(request.url);
          const page = Number(url.searchParams.get('page') || '1');

          return HttpResponse.json(
            createPaginatedResponse(PAGINATED_INVOICES_DATA, page, PAGE_LIMIT),
          );
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(await canvas.findByText(/History Crate Item #1-/i)).toBeInTheDocument();
    await expect(
      canvas.queryByText(`History Crate Item #${1 + PAGE_LIMIT}-`),
    ).not.toBeInTheDocument();

    const nextButton = await canvas.findByRole('button', { name: /next|2/i });
    await userEvent.click(nextButton);

    await expect(
      await canvas.findByText(`History Crate Item #${1 + PAGE_LIMIT}-`),
    ).toBeInTheDocument();
    await expect(canvas.queryByText(/History Crate Item #1-/i)).not.toBeInTheDocument();
  },
};

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get('*/api/buyer/billing-summary', async () => {
          await delay('infinite');
          return HttpResponse.json({});
        }),
        http.get('*/api/orders', async () => {
          await delay('infinite');
          return HttpResponse.json({});
        }),
      ],
    },
  },
};

export const EmptyState: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get('*/api/buyer/billing-summary', () => {
          return HttpResponse.json({
            totalSpent: 0,
            totalProduceLbs: 0,
            avgCostPerLb: 0,
            localSourcingPercentage: 0,
          });
        }),
        http.get('*/api/orders', () => {
          return HttpResponse.json(createPaginatedResponse([], 1, PAGE_LIMIT));
        }),
      ],
    },
  },
};

export const ErrorState: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get('*/api/buyer/billing-summary', () => new HttpResponse(null, { status: 500 })),
        http.get('*/api/orders', () => new HttpResponse(null, { status: 500 })),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(await canvas.findByText(/Failed to load billing data\./i)).toBeInTheDocument();

    const retryButton = await canvas.findByRole('button', { name: /try again|retry/i });
    await expect(retryButton).toBeInTheDocument();
    await userEvent.click(retryButton);
  },
};

export const Mobile: Story = {
  parameters: {
    viewport: {
      defaultViewport: 'mobile1',
    },
    ...Default.parameters,
  },
};
