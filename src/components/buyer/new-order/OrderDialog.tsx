'use client';

import { VisuallyHidden } from 'radix-ui';

import { OrderForm } from './OrderForm';

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { LoadingSkeleton } from '@/components/ui/loading-skeleton';
import { FormErrorState } from '@/components/ui/state-displays';
import { useGetProduce } from '@/lib/api/generated/produce/produce';

interface OrderDialogProps {
  produceId: string | null;
  onClose: () => void;
  initialQuantityOz?: number;
  initialIsSubscription?: boolean;
}

/**
 * Dialog wrapper for the order form that handles loading and error states
 * before mounting the form with resolved produce data.
 * @param props - Component props
 * @param props.produceId - Selected produce listing ID, or null when closed
 * @param props.onClose - Called when the dialog should close
 * @param props.initialQuantityOz - Optional initial quantity in ounces
 * @param props.initialIsSubscription - Optional initial subscription flag
 * @returns A dialog wrapping the order form states
 */
export function OrderDialog({
  produceId,
  onClose,
  initialQuantityOz,
  initialIsSubscription,
}: OrderDialogProps) {
  const isOpen = !!produceId;
  const {
    data: produceQuery,
    isLoading,
    error,
    refetch,
  } = useGetProduce(produceId ?? '', {
    query: { enabled: isOpen },
  });

  const hasError = !!error || !produceQuery?.data || produceQuery.status !== 200;
  const titleText =
    !hasError && produceQuery?.data?.title ? `Order ${produceQuery.data.title}` : `Order Form`;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md max-h-screen overflow-auto">
        <DialogHeader className="pb-2 pr-10">
          <DialogTitle className="font-heading text-xl text-deep-forest">{titleText}</DialogTitle>
          <VisuallyHidden.Root>
            <DialogDescription>
              Fill out this form to place your order for the selected listing.
            </DialogDescription>
          </VisuallyHidden.Root>
        </DialogHeader>

        {!produceId ? null : isLoading ? (
          <LoadingSkeleton />
        ) : hasError ? (
          <FormErrorState
            title="Failed to load order details"
            description="We couldn't retrieve the information for this order. The service might be temporarily unavailable."
            onRetry={() => void refetch()}
          />
        ) : (
          <OrderForm
            key={produceId}
            produceId={produceId}
            produce={produceQuery.data}
            onClose={onClose}
            initialQuantityOz={initialQuantityOz}
            initialIsSubscription={initialIsSubscription}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
