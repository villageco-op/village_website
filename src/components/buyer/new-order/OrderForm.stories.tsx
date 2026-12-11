import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { userEvent, within, expect, fn } from '@storybook/test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, delay } from 'msw';

import { OrderForm } from './OrderForm';

import { Toaster } from '@/components/ui/sonner';
import { MOCK_PRODUCE_DETAILS } from '@/lib/storybook/mocks/produce.mock';

const mockedQueryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

const MOCK_PRODUCE_ID = 'prod_berry_456';

const getRelativeDateISO = (daysOffset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString();
};

const IN_SEASON_START = getRelativeDateISO(-30);
const IN_SEASON_END = getRelativeDateISO(30);
const OUT_OF_SEASON_START = getRelativeDateISO(-60);
const OUT_OF_SEASON_END = getRelativeDateISO(-30);
const FUTURE_DATE = getRelativeDateISO(5);
const PAST_DATE = getRelativeDateISO(-5);

const defaultProduce = {
  ...MOCK_PRODUCE_DETAILS,
  id: MOCK_PRODUCE_ID,
  status: 'active' as const,
  seasonStart: IN_SEASON_START,
  seasonEnd: IN_SEASON_END,
  availableBy: PAST_DATE,
};

const meta: Meta<typeof OrderForm> = {
  title: 'Buyer/NewOrder/OrderForm',
  component: OrderForm,
  parameters: {
    layout: 'centered',
  },
  args: {
    produceId: MOCK_PRODUCE_ID,
    produce: defaultProduce,
    onClose: fn(),
  },
  decorators: [
    (Story) => {
      mockedQueryClient.clear();
      return (
        <QueryClientProvider client={mockedQueryClient}>
          <Toaster />
          <div className="p-4 w-full max-w-md">
            <Story />
          </div>
        </QueryClientProvider>
      );
    },
  ],
};

export default meta;
type Story = StoryObj<typeof OrderForm>;

/**
 * Standard view with produce in season, active, available, and subscription enabled.
 */
export const Default: Story = {};

/**
 * Low stock view verifying initial quantity clamps below 8 oz.
 */
export const LowStockClamped: Story = {
  args: {
    produce: {
      ...defaultProduce,
      title: 'Small Batch Strawberries',
      totalOzInventory: '3.5',
      maxOrderQuantityOz: null,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const qtyInput = await canvas.findByLabelText(/Quantity \(oz\)/i);
    await expect(qtyInput).toHaveValue(3.5);
  },
};

/**
 * Tests adding an item to the cart successfully.
 */
export const AddToCartSuccess: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post('*/api/cart/add', async () => {
          await delay(500);
          return HttpResponse.json({ success: true }, { status: 200 });
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const cartBtn = await canvas.findByRole('button', { name: /Add to Cart/i });
    await userEvent.click(cartBtn);

    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByText(/Added to cart!/i)).toBeInTheDocument();
  },
};

/**
 * State when the product is outside its harvest season.
 */
export const OutOfSeason: Story = {
  args: {
    produce: {
      ...defaultProduce,
      title: 'Out of Season Berries',
      seasonStart: OUT_OF_SEASON_START,
      seasonEnd: OUT_OF_SEASON_END,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText(/Not In Season/i)).toBeInTheDocument();
    const submitBtn = await canvas.findByRole('button', { name: /Not In Season/i });
    await expect(submitBtn).toBeDisabled();
  },
};

/**
 * State when the product listing is not active.
 */
export const UnavailableListing: Story = {
  args: {
    produce: {
      ...defaultProduce,
      title: 'Archived Spinach',
      status: 'paused',
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const submitBtn = await canvas.findByRole('button', { name: /Unavailable/i });
    await expect(submitBtn).toBeDisabled();
  },
};

/**
 * State when produce is in season and active, but available on a future date.
 */
export const FutureAvailability: Story = {
  args: {
    produce: {
      ...defaultProduce,
      title: 'Future Garlic',
      availableBy: FUTURE_DATE,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText(`Available ${new Date(FUTURE_DATE).toLocaleDateString()}`),
    ).toBeInTheDocument();
    const submitBtn = await canvas.findByRole('button', { name: /Add to Cart/i });
    await expect(submitBtn).toBeEnabled();
  },
};

/**
 * State when the product has no inventory.
 */
export const OutOfStock: Story = {
  args: {
    produce: {
      ...defaultProduce,
      title: 'Out of Stock Peaches',
      pricePerOz: '0.50',
      totalOzInventory: '0',
      maxOrderQuantityOz: '160',
      isSubscribable: false,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const submitBtn = await canvas.findByRole('button', { name: /Out of Stock/i });
    await expect(submitBtn).toBeDisabled();
  },
};

/**
 * View with subscription toggled ON to verify recurring pricing text.
 */
export const SubscriptionEnabled: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const toggle = await canvas.findByRole('checkbox');
    await userEvent.click(toggle);

    await expect(await canvas.findByText(/\/ weekly/i)).toBeInTheDocument();
    await expect(await canvas.findByText(/Billed now and weekly/i)).toBeInTheDocument();
    await expect(await canvas.findByRole('button', { name: /Add to Cart/i })).toBeInTheDocument();
  },
};

/**
 * Tests adding a subscription to the cart.
 */
export const AddSubscriptionSuccess: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post('*/api/cart/add', async ({ request }) => {
          const body = (await request.json()) as { isSubscription?: boolean };
          if (body.isSubscription === true) {
            return HttpResponse.json({ success: true }, { status: 200 });
          }
          return new HttpResponse(null, { status: 400 });
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const toggle = await canvas.findByRole('checkbox');
    await userEvent.click(toggle);

    const subBtn = await canvas.findByRole('button', { name: /Add to Cart/i });
    await userEvent.click(subBtn);

    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByText(/Added to cart!/i)).toBeInTheDocument();
  },
};

/**
 * Verifies custom frequency labels (e.g., 14 days).
 */
export const BiWeeklySubscription: Story = {
  args: {
    produce: {
      ...defaultProduce,
      title: 'Bi-Weekly Kale',
      pricePerOz: '0.10',
      isSubscribable: true,
      harvestFrequencyDays: 14,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = await canvas.findByRole('checkbox');
    await userEvent.click(toggle);

    await expect(canvas.getByText(/\/ every 14 days/i)).toBeInTheDocument();
    await expect(canvas.getByText(/Billed now and every 14 days/i)).toBeInTheDocument();
  },
};
