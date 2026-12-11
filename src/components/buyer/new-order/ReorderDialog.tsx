'use client';

import { VisuallyHidden } from 'radix-ui';

import { ReorderForm } from './ReorderForm';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { LoadingSkeleton } from '@/components/ui/loading-skeleton';
import { FormErrorState } from '@/components/ui/state-displays';
import { useGetOrderById } from '@/lib/api/generated/orders/orders';

interface ReorderDialogProps {
  orderId: string | null;
  onClose: () => void;
}

/**
 * Dialog wrapper for the reorder form that handles loading and error states
 * before mounting the form with resolved order data.
 * @param props - Component props
 * @param props.orderId - Selected order ID, or null when closed
 * @param props.onClose - Called when the dialog should close
 * @returns A dialog wrapping the reorder form states
 */
export function ReorderDialog({ orderId, onClose }: ReorderDialogProps) {
  const isOpen = !!orderId;
  const {
    data: orderRes,
    isLoading,
    error,
    refetch,
  } = useGetOrderById(orderId ?? '', {
    query: { enabled: isOpen },
  });

  const hasError = !!error || !orderRes?.data || orderRes.status !== 200;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md max-h-screen overflow-auto">
        <DialogHeader className="pb-2 pr-10">
          <DialogTitle className="font-heading text-xl text-deep-forest">Reorder Items</DialogTitle>
          <VisuallyHidden.Root>
            <DialogDescription>
              Select items and quantities from your previous order to add to your cart.
            </DialogDescription>
          </VisuallyHidden.Root>
        </DialogHeader>

        {!orderId ? null : isLoading ? (
          <LoadingSkeleton />
        ) : hasError ? (
          <FormErrorState
            title="Failed to load order details"
            description="We couldn't retrieve the items from this order. The service might be temporarily unavailable."
            onRetry={() => void refetch()}
          />
        ) : (
          <ReorderForm key={orderId} items={orderRes.data.items} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}
