import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { userEvent, within, expect } from '@storybook/test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, delay } from 'msw';

import { ReorderForm } from './ReorderForm';

import { Toaster } from '@/components/ui/sonner';
import type { OrderItemDetails } from '@/lib/api/generated/models';
import { logger } from '@/lib/logger';

const mockedQueryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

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

const MOCK_ITEMS: OrderItemDetails[] = [
  {
    id: 'item_1',
    productId: 'prod_apple',
    productName: 'Honeycrisp Apples',
    quantityOz: '32',
    maxOrderQuantityOz: '64',
    isProduceSubscribable: true,
    produceStatus: 'active',
    produceTotalOzInventory: '100',
    produceAvailableBy: PAST_DATE,
    produceSeasonStart: IN_SEASON_START,
    produceSeasonEnd: IN_SEASON_END,
    pricePerOz: '0.30',
  },
  {
    id: 'item_2',
    productId: 'prod_kale',
    productName: 'Organic Kale',
    quantityOz: '16',
    maxOrderQuantityOz: null,
    isProduceSubscribable: true,
    produceStatus: 'active',
    produceTotalOzInventory: '32',
    produceAvailableBy: PAST_DATE,
    produceSeasonStart: IN_SEASON_START,
    produceSeasonEnd: IN_SEASON_END,
    pricePerOz: '0.65',
  },
] as OrderItemDetails[];

const meta: Meta<typeof ReorderForm> = {
  title: 'Buyer/NewOrder/ReorderForm',
  component: ReorderForm,
  parameters: {
    layout: 'centered',
  },
  args: {
    items: MOCK_ITEMS,
    onClose: () => logger.info('Modal closed'),
  },
  decorators: [
    (Story) => {
      mockedQueryClient.clear();
      return (
        <QueryClientProvider client={mockedQueryClient}>
          <Toaster />
          <div className="w-full max-w-md p-4">
            <Story />
          </div>
        </QueryClientProvider>
      );
    },
  ],
};

export default meta;
type Story = StoryObj<typeof ReorderForm>;

export const Default: Story = {};

/**
 * Verifies that items out of season or inactive are disabled.
 */
export const MixedAvailability: Story = {
  args: {
    items: [
      {
        ...MOCK_ITEMS[0],
        id: 'item_out_of_season',
        productId: 'prod_berries',
        productName: 'Out of Season Berries',
        produceSeasonStart: OUT_OF_SEASON_START,
        produceSeasonEnd: OUT_OF_SEASON_END,
      },
      {
        ...MOCK_ITEMS[1],
        id: 'item_inactive',
        productId: 'prod_spinach',
        productName: 'Inactive Spinach',
        produceStatus: 'archived',
      },
      {
        ...MOCK_ITEMS[0],
        id: 'item_future',
        productId: 'prod_future',
        productName: 'Future Garlic',
        produceAvailableBy: FUTURE_DATE,
      },
    ] as OrderItemDetails[],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText(/Out of Season/i);
    const checkboxes = canvas.getAllByRole('checkbox');
    await expect(checkboxes[0]).toBeDisabled();
    await expect(checkboxes[1]).toBeDisabled();
    await expect(checkboxes[2]).not.toBeDisabled();
    await canvas.findByText(`Available ${new Date(FUTURE_DATE).toLocaleDateString()}`);
  },
};

export const PartialReorderSuccess: Story = {
  parameters: {
    msw: {
      handlers: [
        http.post('*/api/cart/add', async () => {
          await delay(400);
          return HttpResponse.json({ success: true });
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Honeycrisp Apples');

    const checkboxes = canvas.getAllByRole('checkbox');
    await userEvent.click(checkboxes[1]);

    const submitBtn = canvas.getByRole('button', { name: /Add 1 item to Cart/i });
    await userEvent.click(submitBtn);

    const body = within(canvasElement.ownerDocument.body);
    await expect(await body.findByText(/Items added to cart!/i)).toBeInTheDocument();
  },
};

export const NoItemsSelected: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('Honeycrisp Apples');

    const checkboxes = await canvas.findAllByRole('checkbox');
    await userEvent.click(checkboxes[0]);
    await userEvent.click(checkboxes[1]);

    const submitBtn = canvas.getByRole('button', { name: /Add 0 items to Cart/i });
    await expect(submitBtn).toBeDisabled();
  },
};
