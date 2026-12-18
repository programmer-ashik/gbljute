'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'react-toastify';
import { useAppDispatch, useAppSelector } from '@/store';
import { addGuestItem } from '@/store';
import { useAddCartItemMutation } from '@/services/api';
import { effectivePrice } from '@/utils/money';
import { productHref, productImageSrc } from '@/utils/product';
import { getProductTitle } from '@/utils/productDisplay';
import { unitPriceForQuantity, productVolumeTiers, customizationSideExtra } from '@/utils/volumePricing';
import { t } from '@/i18n/dictionary';
import { tradeText } from '@/i18n/trade';
import { hasPrice } from '@/hooks/usePricedProducts';
import type { Product, ProductVariant } from '@/types';

export function defaultProductVariant(product: Product): ProductVariant | undefined {
  return product.variants?.find((item) => item.stock > 0) ?? product.variants?.[0];
}

export function useProductActions() {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { language } = useAppSelector((state) => state.locale);
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const copy = t(language);
  const [addCartItem, { isLoading }] = useAddCartItemMutation();

  const addToBag = async (
    product: Product,
    variant?: ProductVariant,
    quantity = 1,
    options?: { customized?: boolean; customizationSides?: string[] },
  ) => {
    // No price was sent (price lock): buying is not possible, quoting still is.
    if (!hasPrice(product)) {
      toast.info(tradeText(language).lockedTitle);
      return false;
    }
    const chosen =
      variant ??
      defaultProductVariant(product) ??
      (product.sku
        ? {
            size: 'ONE' as const,
            color: 'Natural',
            stock: product.stock,
            price: effectivePrice(product),
            sku: product.sku,
          }
        : undefined);
    if (!chosen) {
      router.push(productHref(product, language));
      return false;
    }
    if (chosen.stock < 1) {
      toast.error(copy.product.outOfStock);
      return false;
    }

    const customized = Boolean(options?.customized);
    const selectedSides = customized ? options?.customizationSides ?? [] : [];
    const moq = product.customization?.enabled ? product.customization.moq : 1;
    if (customized && quantity < moq) {
      toast.error(`Branded orders require at least ${moq} units`);
      return false;
    }

    const qty = Math.max(1, Math.min(quantity, chosen.stock));
    const surcharge =
      (customized ? product.customization?.brandedSurcharge ?? 0 : 0) +
      customizationSideExtra(product, selectedSides);
    const price = unitPriceForQuantity(chosen.price || effectivePrice(product), qty, true, {
      tiers: productVolumeTiers(product),
      boxUnits: product.boxPricing?.unitsPerBox,
      boxExtra: (product.boxPricing?.extraDiscountPct ?? 2) / 100,
      surcharge,
    });
    const image = productImageSrc(
      chosen.images?.[0] ??
        product.colorGalleries?.find((gallery) => gallery?.color === chosen.color)?.images?.[0] ??
        product.images?.[0],
    );

    if (isAuthenticated) {
      await addCartItem({
        productId: product._id,
        quantity: qty,
        variant: {
          sku: chosen.sku,
          size: chosen.size,
          color: chosen.color,
          weight: chosen.weight,
          customization: customized ? 'branded' : 'blank',
          customizationSides: selectedSides,
        },
      }).unwrap();
    } else {
      dispatch(
        addGuestItem({
          productId: product._id,
          name: getProductTitle(product, language),

          image,
          price,
          quantity: qty,
          variant: {
            sku: chosen.sku,
            size: chosen.size,
            color: chosen.color,
            weight: chosen.weight,
            customization: customized ? 'branded' : 'blank',
            customizationSides: selectedSides,
          },
        }),
      );
    }

    toast.success(copy.product.added);
    return true;
  };

  const buyNow = async (product: Product, variant?: ProductVariant) => {
    const ok = await addToBag(product, variant);
    if (!ok) return;
    router.push(isAuthenticated ? '/checkout' : '/login?next=/checkout');
  };

  return { addToBag, buyNow, adding: isLoading };
}
