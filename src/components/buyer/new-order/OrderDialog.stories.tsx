import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { userEvent, within, expect, fn, waitFor } from '@storybook/test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, delay } from 'msw';

import { OrderDialog } from './OrderDialog';

import { Toaster } from '@/components/ui/sonner';

const mockedQueryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

const MOCK_PRODUCE_ID = 'prod_berry_456';

const defaultProducePayload = {
  id: MOCK_PRODUCE_ID,
  title: 'Heirloom Tomatoes',
  pricePerOz: '0.25',
  totalOzInventory: '160',
  maxOrderQuantityOz: '160',
  isSubscribable: true,
  harvestFrequencyDays: 7,
};

const meta: Meta<typeof OrderDialog> = {
  title: 'Buyer/NewOrder/OrderDialog',
  component: OrderDialog,
  parameters: {
    layout: 'centered',
  },
  args: {
    produceId: MOCK_PRODUCE_ID,
    onClose: fn(),
  },
  decorators: [
    (Story) => {
      mockedQueryClient.clear();
      return (
        <QueryClientProvider client={mockedQueryClient}>
          <Toaster />
          <Story />
        </QueryClientProvider>
      );
    },
  ],
};

export default meta;
type Story = StoryObj<typeof OrderDialog>;

/**
 * Standard open dialog once produce details load.
 */
export const Default: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(`*/api/produce/${MOCK_PRODUCE_ID}`, () => {
          return HttpResponse.json(defaultProducePayload);
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByText(/Order Heirloom Tomatoes/i)).toBeInTheDocument();
  },
};

/**
 * Loading state while produce details are being fetched.
 */
export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(`*/api/produce/${MOCK_PRODUCE_ID}`, async () => {
          await delay('infinite');
          return HttpResponse.json(defaultProducePayload);
        }),
      ],
    },
  },
};

/**
 * Error state when fetching produce details fails.
 */
export const LoadError: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(`*/api/produce/${MOCK_PRODUCE_ID}`, () => {
          return new HttpResponse(null, { status: 500 });
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByText(/Failed to load order details/i)).toBeInTheDocument();
  },
};

/**
 * First-open low stock check ensuring quantity starts at available stock rather than 8 oz.
 */
export const FirstOpenLowStock: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(`*/api/produce/${MOCK_PRODUCE_ID}`, async () => {
          await delay(100);
          return HttpResponse.json({
            ...defaultProducePayload,
            title: 'Limited Microgreens',
            totalOzInventory: '4.5',
            maxOrderQuantityOz: '4.5',
          });
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const qtyInput = await body.findByLabelText(/Quantity \(oz\)/i);
    await expect(qtyInput).toHaveValue(4.5);
  },
};

/**
 * Out-of-stock dialog state with disabled submit action.
 */
export const OutOfStock: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(`*/api/produce/${MOCK_PRODUCE_ID}`, () => {
          return HttpResponse.json({
            ...defaultProducePayload,
            title: 'Sold Out Cherries',
            totalOzInventory: '0',
            maxOrderQuantityOz: '160',
            isSubscribable: false,
          });
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const submitBtn = await body.findByRole('button', { name: /Out of Stock/i });
    await expect(submitBtn).toBeDisabled();
  },
};

/**
 * Tests submitting an order through the dialog and triggering onClose.
 */
export const SubmitOrderFlow: Story = {
  args: {
    onClose: fn(),
  },
  parameters: {
    msw: {
      handlers: [
        http.get(`*/api/produce/${MOCK_PRODUCE_ID}`, () => {
          return HttpResponse.json(defaultProducePayload);
        }),
        http.post('*/api/cart/add', () => {
          return HttpResponse.json({ success: true }, { status: 200 });
        }),
      ],
    },
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const submitBtn = await body.findByRole('button', { name: /Add to Cart/i });
    await userEvent.click(submitBtn);

    await expect(await body.findByText(/Added to cart!/i)).toBeInTheDocument();
    await waitFor(async () => {
      await expect(args.onClose).toHaveBeenCalled();
    });
  },
};
