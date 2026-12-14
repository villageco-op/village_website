'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Calendar, CalendarDays, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { OrderQuantityInput } from './OrderQuantityInput';
import { OrderSubscriptionToggle } from './OrderSubscriptionToggle';

import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { getGetCartQueryKey, useAddToCart } from '@/lib/api/generated/cart/cart';
import type { ProduceDetails } from '@/lib/api/generated/models';
import {
  getGetProduceListQueryKey,
  getGetProduceMapQueryKey,
  getGetProduceQueryKey,
} from '@/lib/api/generated/produce/produce';
import { ApiError } from '@/lib/api/types/ApiError';
import { getProduceAvailability } from '@/lib/produce-utils';

interface OrderFormProps {
  produceId: string;
  produce: ProduceDetails;
  onClose?: () => void;
  initialQuantityOz?: number;
  initialIsSubscription?: boolean;
}

/**
 * Order form rendered once produce inventory and pricing details are loaded.
 * @param props - Props for the order form
 * @param props.produceId - The produce listing ID
 * @param props.produce - Loaded produce listing details
 * @param props.onClose - Called when closed
 * @param props.initialQuantityOz - Start with a quantity entered
 * @param props.initialIsSubscription - Start with isSubscription set
 * @returns A form component with order inputs
 */
export function OrderForm({
  produceId,
  produce,
  onClose,
  initialQuantityOz,
  initialIsSubscription,
}: OrderFormProps) {
  const addToCartMutation = useAddToCart();
  const queryClient = useQueryClient();
  const now = new Date();

  const { isInSeason, isFutureAvailability, isOrderable, availableDateStr } =
    getProduceAvailability(
      produce.seasonStart,
      produce.seasonEnd,
      produce.availableBy,
      produce.status,
      now,
    );

  const maxOzInventory = Math.max(0, Number(produce.totalOzInventory));
  const rawMaxOrderOz =
    produce.maxOrderQuantityOz === null || produce.maxOrderQuantityOz === undefined
      ? maxOzInventory
      : Number(produce.maxOrderQuantityOz);
  const effectiveMaxOz = Math.max(0, Math.min(maxOzInventory, rawMaxOrderOz));
  const isOutOfStock = effectiveMaxOz <= 0;
  const canOrder = isOrderable && !isOutOfStock;

  const defaultQuantity = !canOrder
    ? 0
    : initialQuantityOz !== undefined
      ? Math.max(0, Math.min(initialQuantityOz, effectiveMaxOz))
      : Math.min(8, effectiveMaxOz);

  const [quantityOz, setQuantityOz] = useState<number>(defaultQuantity);
  const [isSubscription, setIsSubscription] = useState<boolean>(initialIsSubscription ?? false);

  const pricePerOz = Number(produce.pricePerOz);
  const totalPrice = pricePerOz * quantityOz;

  const frequencyLabel =
    produce.harvestFrequencyDays === 7 ? 'weekly' : `every ${produce.harvestFrequencyDays} days`;

  const submitLabel = !isInSeason
    ? 'Not In Season'
    : !isOrderable
      ? 'Unavailable'
      : isOutOfStock
        ? 'Out of Stock'
        : 'Add to Cart';

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault();
    if (!canOrder || quantityOz <= 0) return;

    try {
      await addToCartMutation.mutateAsync({
        data: {
          productId: produceId,
          quantityOz,
          isSubscription,
        },
      });
      toast.success('Added to cart!');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetProduceListQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetProduceMapQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetProduceQueryKey(produceId) }),
      ]);
      if (onClose) onClose();
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        toast.error(err.data.error);
      } else {
        toast.error('Failed to add item to cart.');
      }
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6 pt-2">
      <div className="space-y-6">
        <div className="flex justify-between items-center text-ink-2">
          <span className="font-semibold">Price per oz:</span>
          <span className="text-lg">${pricePerOz.toFixed(2)}</span>
        </div>

        {isFutureAvailability && isOrderable && (
          <div className="flex items-center text-red-700 text-xs">
            <Calendar className="w-3.5 h-3.5 mr-1.5 shrink-0" />
            Available {availableDateStr}
          </div>
        )}

        <div className={!canOrder ? 'opacity-90 pointer-events-none' : undefined}>
          <OrderQuantityInput
            quantityOz={quantityOz}
            onChange={setQuantityOz}
            maxOz={effectiveMaxOz}
          />
        </div>

        {produce.isSubscribable && (
          <div className={!canOrder ? 'opacity-90 pointer-events-none' : undefined}>
            <OrderSubscriptionToggle
              isSubscription={isSubscription}
              onChange={setIsSubscription}
              frequencyDays={produce.harvestFrequencyDays}
            />
          </div>
        )}

        <div className="pt-4 border-t border-lime/20">
          <div className="flex justify-between items-end">
            <div>
              <span className="text-lg font-heading font-bold text-deep-forest block">
                Subtotal:
              </span>
              {isSubscription && canOrder && (
                <span className="text-xs text-forest-dark flex items-center mt-1">
                  <CalendarDays className="w-3 h-3 mr-1" />
                  Billed now and {frequencyLabel}
                </span>
              )}
            </div>
            <div className="text-right">
              <span className="text-2xl font-bold text-deep-forest">${totalPrice.toFixed(2)}</span>
              {isSubscription && canOrder && (
                <span className="text-sm font-medium text-forest-dark block">
                  / {frequencyLabel}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <DialogFooter className="pt-2">
        <Button
          type="submit"
          variant="lime"
          disabled={addToCartMutation.isPending || !canOrder || quantityOz <= 0}
          className="w-full"
        >
          {addToCartMutation.isPending && <Loader2 className="w-5 h-5 mr-2 animate-spin" />}
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}
