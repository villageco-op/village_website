'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Calendar, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { OrderQuantityInput } from './OrderQuantityInput';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { getGetCartQueryKey, useAddToCart } from '@/lib/api/generated/cart/cart';
import type { OrderItemDetails } from '@/lib/api/generated/models';
import {
  getGetProduceListQueryKey,
  getGetProduceMapQueryKey,
  getGetProduceQueryKey,
} from '@/lib/api/generated/produce/produce';
import { ApiError } from '@/lib/api/types/ApiError';
import { getProduceAvailability } from '@/lib/produce-utils';

interface ReorderFormProps {
  items: OrderItemDetails[];
  onClose?: () => void;
}

function getItemMaxOz(item: OrderItemDetails): number {
  const inventoryOz = Math.max(0, Number(item.produceTotalOzInventory));
  const rawLimitOz =
    item.maxOrderQuantityOz === null || item.maxOrderQuantityOz === undefined
      ? inventoryOz
      : Number(item.maxOrderQuantityOz);
  return Math.max(0, Math.min(inventoryOz, rawLimitOz));
}

/**
 * Reorder form rendered once historical order items are loaded.
 * @param props - Props for the reorder form
 * @param props.items - Line items from the previous order
 * @param props.onClose - Called when closed
 * @returns A form component with selectable reorder items and quantities
 */
export function ReorderForm({ items, onClose }: ReorderFormProps) {
  const addToCartMutation = useAddToCart();
  const queryClient = useQueryClient();
  const now = new Date();

  const [itemsState, setItemsState] = useState<
    Record<string, { quantityOz: number; selected: boolean }>
  >(() => {
    const initialStore: Record<string, { quantityOz: number; selected: boolean }> = {};
    items.forEach((item) => {
      const { isOrderable } = getProduceAvailability(
        item.produceSeasonStart,
        item.produceSeasonEnd,
        item.produceAvailableBy,
        item.produceStatus,
        now,
      );
      const maxOz = getItemMaxOz(item);
      const requestedQty = Math.max(0, Number(item.quantityOz));
      const clampedQty = maxOz > 0 ? Math.min(requestedQty, maxOz) : 0;

      initialStore[item.productId] = {
        quantityOz: clampedQty,
        selected: isOrderable && maxOz > 0 && clampedQty > 0,
      };
    });
    return initialStore;
  });

  const selectedItems = items.filter((item) => {
    const state = itemsState[item.productId];
    return Boolean(state?.selected && state.quantityOz > 0);
  });

  const totalPrice = selectedItems.reduce((acc, item) => {
    const pricePerOz = Number(item.pricePerOz);
    const qty = itemsState[item.productId]?.quantityOz ?? 0;
    return acc + pricePerOz * qty;
  }, 0);

  const handleToggleItem = (productId: string, canSelect: boolean) => {
    if (!canSelect) return;

    setItemsState((prev) => {
      const currentItem = prev[productId] ?? { quantityOz: 0, selected: false };
      return {
        ...prev,
        [productId]: {
          ...currentItem,
          selected: !currentItem.selected,
        },
      };
    });
  };

  const handleQuantityChange = (productId: string, val: number) => {
    setItemsState((prev) => {
      const currentItem = prev[productId] ?? { quantityOz: 0, selected: false };
      return {
        ...prev,
        [productId]: {
          ...currentItem,
          quantityOz: val,
          selected: val > 0 ? currentItem.selected : false,
        },
      };
    });
  };

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      toast.error('Please select at least one item.');
      return;
    }

    try {
      await Promise.all(
        selectedItems.map((item) =>
          addToCartMutation.mutateAsync({
            data: {
              productId: item.productId,
              quantityOz: itemsState[item.productId].quantityOz,
              isSubscription: false,
            },
          }),
        ),
      );
      toast.success('Items added to cart!');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetCartQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetProduceListQueryKey() }),
        queryClient.invalidateQueries({ queryKey: getGetProduceMapQueryKey() }),
        ...selectedItems.map((item) =>
          queryClient.invalidateQueries({ queryKey: getGetProduceQueryKey(item.productId) }),
        ),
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
      <div className="space-y-4">
        {items.map((item) => {
          const { isInSeason, isOrderable, availableDateStr, isFutureAvailability } =
            getProduceAvailability(
              item.produceSeasonStart,
              item.produceSeasonEnd,
              item.produceAvailableBy,
              item.produceStatus,
              now,
            );
          const maxOz = getItemMaxOz(item);
          const canSelect = isOrderable && maxOz > 0;
          const pricePerOz = Number(item.pricePerOz);
          const itemState = itemsState[item.productId] ?? { quantityOz: 0, selected: false };
          const isChecked = itemState.selected && canSelect;

          return (
            <div
              key={item.id}
              className={`p-4 rounded-lg border transition-colors ${
                !canSelect
                  ? 'bg-slate-50 opacity-90 border-border'
                  : 'bg-slate-50/50 border-lime/20'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <Checkbox
                    id={`check-${item.id}`}
                    disabled={!canSelect}
                    title="Item Checkbox"
                    checked={isChecked}
                    onCheckedChange={() => handleToggleItem(item.productId, canSelect)}
                  />
                  <div className="min-w-0">
                    <Label
                      htmlFor={`check-${item.id}`}
                      className={`font-bold block truncate ${
                        canSelect ? 'text-deep-forest cursor-pointer' : 'text-slate-500'
                      }`}
                    >
                      {item.productName}
                    </Label>
                    <div className="text-xs text-ink-2 font-medium">
                      ${pricePerOz.toFixed(2)} / oz
                    </div>
                    {!isInSeason && (
                      <Badge variant="destructive" className="mt-1 text-[10px] uppercase">
                        Not In Season
                      </Badge>
                    )}
                    {isFutureAvailability && isOrderable && (
                      <div className="flex items-center text-red-700 text-[10px] mt-1">
                        <Calendar className="w-3 h-3 mr-1" /> Available {availableDateStr}
                      </div>
                    )}
                  </div>
                </div>

                <div
                  className={`w-full sm:w-32 ${
                    isChecked ? 'opacity-100' : 'opacity-90 pointer-events-none'
                  }`}
                >
                  <OrderQuantityInput
                    quantityOz={itemState.quantityOz}
                    onChange={(val) => handleQuantityChange(item.productId, val)}
                    maxOz={maxOz}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-4 border-t border-lime/20">
        <div className="flex justify-between items-center">
          <span className="text-lg font-heading font-bold text-deep-forest">Estimated Total:</span>
          <span className="text-2xl font-bold text-deep-forest">${totalPrice.toFixed(2)}</span>
        </div>
      </div>

      <DialogFooter className="pt-2">
        <Button
          type="submit"
          variant="lime"
          disabled={addToCartMutation.isPending || selectedItems.length === 0}
          className="w-full"
        >
          {addToCartMutation.isPending && <Loader2 className="w-5 h-5 mr-2 animate-spin" />}
          Add {selectedItems.length} {selectedItems.length === 1 ? 'item' : 'items'} to Cart
        </Button>
      </DialogFooter>
    </form>
  );
}
