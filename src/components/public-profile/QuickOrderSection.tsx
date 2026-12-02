'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Eyebrow } from '@/components/ui/eyebrow';
import { LoadingSkeleton } from '@/components/ui/loading-skeleton';
import type { ProduceListItem } from '@/lib/api/generated/models';
import { formatAppDate } from '@/lib/date-utils';

interface QuickOrderSectionProps {
  items?: ProduceListItem[];
  isLoading?: boolean;
  onOrderClicked: (id: string) => void;
}

/**
 * The quick order cards for the seller about tab.
 * @param props - Props for the quick order section
 * @param props.items - The produce list items
 * @param props.isLoading - If the items are loading
 * @param props.onOrderClicked - Callback for the order button
 * @returns An eyebrow for with cards
 */
export function QuickOrderSection({ items, isLoading, onOrderClicked }: QuickOrderSectionProps) {
  if (isLoading) {
    return (
      <div>
        <Eyebrow>Quick Order</Eyebrow>
        <LoadingSkeleton />
      </div>
    );
  }

  if (!items || items.length === 0) {
    return (
      <div>
        <Eyebrow>Quick Order</Eyebrow>
        <p className="text-sm text-ink-3">No items available.</p>
      </div>
    );
  }

  return (
    <div>
      <Eyebrow>Quick Order</Eyebrow>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
        {items.map((item) => (
          <Card key={String(item.id)}>
            <CardContent>
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <div className="flex items-center font-heading text-[0.95rem] font-extrabold text-deep-forest">
                    {item.name}
                  </div>
                  <div className="font-sans text-[0.72rem] text-ink-3">
                    {item.amount} oz · {formatAppDate(item.availableBy, 'weekdayDayMonth')}
                  </div>
                </div>
                <span className="font-heading text-[1rem] font-extrabold text-deep-forest">
                  ${item.price}/oz
                </span>
              </div>
              <div className="flex gap-2">
                <Button variant="lime" className="flex-1" onClick={() => onOrderClicked(item.id)}>
                  Order
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
