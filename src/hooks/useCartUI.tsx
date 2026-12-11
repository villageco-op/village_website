'use client';

import { useQueryClient } from '@tanstack/react-query';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';

import { useAuth } from './useAuth';

import { useGetCart } from '@/lib/api/generated/cart/cart';
import {
  getGetProduceListQueryKey,
  getGetProduceMapQueryKey,
  getGetProduceQueryKey,
} from '@/lib/api/generated/produce/produce';

interface CartContextValue {
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  setIsOpen: (open: boolean) => void;
  showErrorToast: (message?: string) => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

/**
 * Provides Cart UI state (open/close) and error notification logic.
 * @param props - Cart provider props
 * @param props.children - The child components
 * @returns The cart context
 */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const TOAST_ERROR_ID = 'cart_error_toast';

  const openCart = () => setIsOpen(true);
  const closeCart = () => setIsOpen(false);
  const showErrorToast = (message?: string) => {
    const errorMessage = 'An error occured while loading the cart.';
    toast.error(message || errorMessage, { id: TOAST_ERROR_ID });
  };

  return (
    <CartContext.Provider value={{ isOpen, openCart, closeCart, setIsOpen, showErrorToast }}>
      {children}
    </CartContext.Provider>
  );
}

/**
 * Hook to consume the Cart UI context.
 * @throws Error if used outside of CartProvider.
 * @returns UI state and control functions.
 */
export function useCartUI() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCartUI must be used within a CartProvider');
  }
  return context;
}

/**
 * Hook to fetch cart data with built-in error side effects.
 * @returns The result of the useGetCart query.
 */
export function useCartData() {
  const { status, user } = useAuth();
  const { showErrorToast } = useCartUI();
  const enabled = status === 'authenticated' && user?.isOnboardingComplete;
  const queryClient = useQueryClient();

  const query = useGetCart({
    query: {
      enabled: !!enabled,
    },
  });

  useEffect(() => {
    if (enabled && (query.isError || (query.data && query.data.status !== 200))) {
      showErrorToast();
    }
  }, [query.isError, query.data, query.data?.status, showErrorToast, enabled]);

  const earliestExpirationInfo = useMemo(() => {
    if (query.data?.status !== 200) return null;

    const groups = query.data.data?.data ?? [];
    let earliest: { expiresAt: number; productId: string } | null = null;

    for (const group of groups) {
      for (const item of group.items) {
        const expiresAt = new Date(item.expiresAt).getTime();
        if (!earliest || expiresAt < earliest.expiresAt) {
          earliest = {
            expiresAt,
            productId: item.productId,
          };
        }
      }
    }

    return earliest;
  }, [query.data]);

  const lastRefetchedExpirationRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled || !earliestExpirationInfo) return;

    const { expiresAt, productId } = earliestExpirationInfo;
    if (lastRefetchedExpirationRef.current === expiresAt) return;

    const BUFFER_MS = 500;
    const delay = Math.max(0, expiresAt - Date.now() + BUFFER_MS);

    const timerId = setTimeout(() => {
      lastRefetchedExpirationRef.current = expiresAt;
      void query.refetch();
      void queryClient.invalidateQueries({ queryKey: getGetProduceListQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetProduceMapQueryKey() });
      void queryClient.invalidateQueries({ queryKey: getGetProduceQueryKey(productId) });
    }, delay);

    return () => clearTimeout(timerId);
  }, [enabled, earliestExpirationInfo, query, query.refetch, queryClient]);

  return query;
}
