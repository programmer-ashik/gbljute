'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useAppDispatch, useAppSelector } from '@/store';
import {
  clearGuestItems,
  hydrateConsent,
  hydrateGuestCart,
  hydrateQuote,
  hydrateSession,
  updateUser,
  logout,
} from '@/store';
import { readQuoteDraft } from '@/store/quoteSlice';
import { useAddCartItemMutation, useGetMeQuery } from '@/services/api';
import { readConsent, readGuestCart } from '@/utils/storage';
import { refreshSession } from '@/services/session';

export function AuthInitializer({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  const guestItems = useAppSelector((state) => state.guestCart.items);
  const hydratedRef = useRef(false);
  const shouldFetchMe = isAuthenticated && !user;
  const { data, error, isSuccess } = useGetMeQuery(undefined, { skip: !shouldFetchMe });
  const [addCartItem] = useAddCartItemMutation();
  const mergedRef = useRef(false);

  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;
    // The access token is not stored; restore it from the httpOnly refresh cookie.
    void refreshSession().then((token) => dispatch(hydrateSession(token)));
    dispatch(hydrateGuestCart(readGuestCart()));
    dispatch(hydrateQuote(readQuoteDraft()));
    dispatch(hydrateConsent(readConsent()));
  }, [dispatch]);

  useEffect(() => {
    if (isSuccess && data?.data) {
      dispatch(updateUser(data.data));
    }
  }, [isSuccess, data, dispatch]);

  useEffect(() => {
    if (error) {
      dispatch(logout());
    }
  }, [error, dispatch]);

  useEffect(() => {
    if (!isAuthenticated || guestItems.length === 0 || mergedRef.current) return;
    mergedRef.current = true;
    const snapshot = [...guestItems];
    const merge = async () => {
      for (const item of snapshot) {
        try {
          await addCartItem({
            productId: item.productId,
            quantity: item.quantity,
            variant: item.variant,
          }).unwrap();
        } catch {
          /* keep going */
        }
      }
      dispatch(clearGuestItems());
    };
    void merge();
  }, [isAuthenticated, guestItems, addCartItem, dispatch]);

  return children;
}
