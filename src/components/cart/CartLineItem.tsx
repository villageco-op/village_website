'use client';

import { Loader2, Minus, Plus } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useState, useRef, useEffect } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { ProduceIcon } from '@/components/ui/produce-icon';
import type { CartItem } from '@/lib/api/generated/models/cartItem';
import type { UpdateCartPayload } from '@/lib/api/generated/models/updateCartPayload';
import { cn } from '@/lib/utils';

interface CartLineItemProps {
  item: CartItem;
  onRemove: (id: string) => void;
  onUpdate: (id: string, updates: UpdateCartPayload) => void;
  onClose: () => void;
  isPending: boolean;
  isUpdating: boolean;
}

/**
 * An item within a cart group. Contains controls for updating the item.
 * @param props - Props for the cart line item
 * @param props.item - The cart item
 * @param props.onRemove - When remove is triggered
 * @param props.onUpdate - When a field is updated
 * @param props.onClose - Callback to close the cart
 * @param props.isPending - Is the cart item submitting
 * @param props.isUpdating - Is the cart item updating
 * @returns A cart line item with controls and an image
 */
export function CartLineItem({
  item,
  onRemove,
  onUpdate,
  onClose,
  isPending,
  isUpdating,
}: CartLineItemProps) {
  const QUANTITY_STEP = 0.5;
  const [localQtyOz, setLocalQtyOz] = useState(Number(item.quantityOz));
  const router = useRouter();

  const [prevQtyOz, setPrevQtyOz] = useState(Number(item.quantityOz));
  if (Number(item.quantityOz) !== prevQtyOz) {
    setPrevQtyOz(Number(item.quantityOz));
    setLocalQtyOz(Number(item.quantityOz));
  }

  const onUpdateRef = useRef(onUpdate);
  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    if (localQtyOz === Number(item.quantityOz)) return;

    const timer = setTimeout(() => {
      onUpdateRef.current(item.reservationId, { quantityOz: localQtyOz });
    }, 500);

    return () => clearTimeout(timer);
  }, [localQtyOz, item.quantityOz, item.reservationId]);

  const handleIncrement = () => setLocalQtyOz((prev) => prev + QUANTITY_STEP);
  const handleDecrement = () => setLocalQtyOz((prev) => Math.max(0.5, prev - QUANTITY_STEP));

  const priceNum = Number(item.pricePerOz);
  const lineTotal = Number(item.pricePerOz) * localQtyOz;
  const imageUrl = item.images?.[0];
  const isSubscribable =
    item.isSubscribable &&
    item.subscriptionFrequencyDays !== null &&
    item.subscriptionFrequencyDays > 0;
  const maxQuantity = Number(item.maxOrderQuantityOz);

  return (
    <div className="flex flex-col border-b border-cream-dark last:border-none">
      <div className="flex flex-col items-start gap-3 p-3.5 sm:flex-row sm:items-center sm:px-4.5">
        <div className="flex min-w-0 flex-1 items-center gap-3 w-full sm:w-auto">
          <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded bg-cream text-xl">
            {imageUrl ? (
              <Image
                width={32}
                height={32}
                src={imageUrl}
                alt={item.title}
                className={cn(
                  'h-full w-full object-cover transition-opacity',
                  isUpdating && 'opacity-70',
                )}
              />
            ) : (
              <span className={cn(isUpdating && 'opacity-70')}>
                <ProduceIcon type={item.title} className="h-5 w-5 text-ink-3" />
              </span>
            )}

            {/* Centralized Spinner */}
            {isUpdating && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="h-4 w-4 animate-spin text-click-green" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <Button
              variant="link"
              onClick={() => {
                void router.push(`/listings/${item.productId}`);
                onClose();
              }}
              className="flex items-center pl-0 pb-0 gap-0 font-heading text-[0.85rem] font-bold text-ink"
            >
              {item.title}
            </Button>
            <div className="flex font-sans text-[0.72rem] text-ink-3">
              <span>${priceNum.toFixed(2)}/oz</span>
              {item.isSubscription && item.subscriptionCostReductionPercent && (
                <span className="font-bold text-deep-forest">
                  ({item.subscriptionCostReductionPercent}% off)
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex w-full flex-wrap items-center justify-start gap-x-5 gap-y-2 pl-12 sm:w-auto sm:flex-nowrap sm:justify-end sm:gap-6 sm:pl-0">
          {/* Cart Qty Controls */}
          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              variant="outline"
              size="icon-xs"
              className="rounded-full border-cream-dark bg-white text-ink-2 hover:border-deep-forest hover:bg-cream disabled:opacity-50"
              onClick={handleDecrement}
              title="Decrease quantity"
              disabled={localQtyOz <= QUANTITY_STEP}
            >
              <Minus className="size-3" />
            </Button>
            <span className="min-w-7 text-center font-heading text-[0.82rem] font-bold">
              {localQtyOz}
            </span>
            <Button
              variant="outline"
              size="icon-xs"
              className="rounded-full border-cream-dark bg-white text-ink-2 hover:border-deep-forest hover:bg-cream"
              onClick={handleIncrement}
              title="Increase quantity"
              disabled={localQtyOz >= maxQuantity - QUANTITY_STEP}
            >
              <Plus className="size-3" />
            </Button>
          </div>

          {/* Pricing & Remove */}
          <div className="flex shrink-0 flex-col items-start gap-0.5 sm:items-end">
            <div
              className={cn(
                'whitespace-nowrap font-heading text-[0.88rem] font-extrabold text-ink-2 transition-opacity duration-200',
                isUpdating ? 'opacity-90' : 'opacity-100',
              )}
            >
              ${lineTotal.toFixed(2)}
            </div>
            <Button
              variant="link"
              size="xs"
              onClick={() => onRemove(item.reservationId)}
              disabled={isPending || isUpdating}
              className="h-auto p-0 font-heading text-[0.65rem] text-ink-3 hover:text-destructive hover:no-underline"
            >
              Remove
            </Button>
          </div>
        </div>
      </div>

      {/* Subscription Toggle Row */}
      {isSubscribable && (
        <div className="flex items-center bg-off-white/30 px-3.5 pb-3 sm:px-4.5">
          <div className="flex items-center gap-2">
            <Checkbox
              id={`sub-${item.reservationId}`}
              checked={!!item.isSubscription}
              onCheckedChange={(checked) =>
                onUpdate(item.reservationId, { isSubscription: !!checked })
              }
              disabled={isUpdating}
            />
            <Label
              htmlFor={`sub-${item.reservationId}`}
              className={cn(
                'cursor-pointer font-sans text-[0.75rem] text-ink-2 transition-opacity hover:text-ink',
                isUpdating && 'pointer-events-none opacity-70',
              )}
            >
              Subscribe & Save (Every {item.subscriptionFrequencyDays || 7} days)
            </Label>
          </div>
        </div>
      )}
    </div>
  );
}
