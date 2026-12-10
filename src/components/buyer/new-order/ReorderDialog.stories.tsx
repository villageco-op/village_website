import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { userEvent, within, expect, fn } from '@storybook/test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { http, HttpResponse, delay } from 'msw';

import { ReorderDialog } from './ReorderDialog';

import { Toaster } from '@/components/ui/sonner';

const mockedQueryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

const MOCK_ORDER_ID = 'order_123';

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

const MOCK_ORDER_DATA = {
  id: MOCK_ORDER_ID,
  items: [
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
  ],
};

const meta: Meta<typeof ReorderDialog> = {
  title: 'Buyer/NewOrder/ReorderDialog',
  component: ReorderDialog,
  parameters: {
    layout: 'centered',
  },
  args: {
    orderId: MOCK_ORDER_ID,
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
type Story = StoryObj<typeof ReorderDialog>;

export const Default: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(`*/api/orders/${MOCK_ORDER_ID}`, () => HttpResponse.json(MOCK_ORDER_DATA)),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await body.findByRole('dialog');
    await body.findByText('Reorder Items');
    await body.findByText('Honeycrisp Apples');
  },
};

/**
 * Verifies that items out of season or inactive are disabled inside the dialog.
 */
export const MixedAvailability: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(`*/api/orders/${MOCK_ORDER_ID}`, () =>
          HttpResponse.json({
            id: MOCK_ORDER_ID,
            items: [
              {
                ...MOCK_ORDER_DATA.items[0],
                productName: 'Out of Season Berries',
                produceSeasonStart: OUT_OF_SEASON_START,
                produceSeasonEnd: OUT_OF_SEASON_END,
              },
              {
                ...MOCK_ORDER_DATA.items[1],
                productName: 'Inactive Spinach',
                produceStatus: 'archived',
              },
              {
                ...MOCK_ORDER_DATA.items[0],
                id: 'item_3',
                productId: 'prod_future',
                productName: 'Future Garlic',
                produceAvailableBy: FUTURE_DATE,
              },
            ],
          }),
        ),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await body.findByText(/Out of Season/i);
    const checkboxes = body.getAllByRole('checkbox');
    await expect(checkboxes[0]).toBeDisabled();
    await expect(checkboxes[1]).toBeDisabled();
    await expect(checkboxes[2]).not.toBeDisabled();
    await body.findByText(`Available ${new Date(FUTURE_DATE).toLocaleDateString()}`);
  },
};

export const Loading: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(`*/api/orders/${MOCK_ORDER_ID}`, async () => {
          await delay('infinite');
          return HttpResponse.json({});
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await body.findByRole('dialog');
    await body.findByText('Reorder Items');
  },
};

export const LoadError: Story = {
  parameters: {
    msw: {
      handlers: [
        http.get(`*/api/orders/${MOCK_ORDER_ID}`, () => new HttpResponse(null, { status: 500 })),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await body.findByText(/Failed to load order details/i);
  },
};

export const PartialReorderSuccess: Story = {
  parameters: {
    msw: {
      handlers: [
        ...Default.parameters!.msw.handlers,
        http.post('*/api/cart/add', async () => {
          await delay(400);
          return HttpResponse.json({ success: true });
        }),
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await body.findByText('Honeycrisp Apples');

    const checkboxes = body.getAllByRole('checkbox');
    await userEvent.click(checkboxes[1]);

    const submitBtn = body.getByRole('button', { name: /Add 1 item to Cart/i });
    await userEvent.click(submitBtn);

    await expect(await body.findByText(/Items added to cart!/i)).toBeInTheDocument();
  },
};

export const NoItemsSelected: Story = {
  parameters: {
    msw: {
      handlers: [...Default.parameters!.msw.handlers],
    },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await body.findByText('Honeycrisp Apples');

    const checkboxes = await body.findAllByRole('checkbox');
    await userEvent.click(checkboxes[0]);
    await userEvent.click(checkboxes[1]);

    const submitBtn = body.getByRole('button', { name: /Add 0 items to Cart/i });
    await expect(submitBtn).toBeDisabled();
  },
};

export const Closed: Story = {
  args: {
    orderId: null,
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await expect(body.queryByRole('dialog')).not.toBeInTheDocument();
  },
};
