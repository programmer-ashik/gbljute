import type { Language, Product, QuoteDraftItem } from '@/types';
import {
  getProductTitle,
  hasCompleteBox,
  resolveProductBoxSize,
  resolveProductUnitsPerBox,
} from '@/utils/productDisplay';
import { productImageSrc, productItemCode } from '@/utils/product';
import { cartonCbm, cbmFromCapacity, quoteItemToCalcLine, type WholesaleCalcLine } from '@/utils/cbm';
import { buildQuoteLineKey, namesForAllLanguages } from '@/utils/quoteLine';

export function quoteDraftFromProduct(
  product: Product,
  language: Language,
  extra?: Partial<QuoteDraftItem>,
): QuoteDraftItem {
  const unitsPerBox = extra?.unitsPerBox ?? resolveProductUnitsPerBox(product);
  const extraBox = extra?.boxSize;
  const boxSize = hasCompleteBox(extraBox) ? extraBox : resolveProductBoxSize(product);
  const containerCapacity = extra?.containerCapacity ?? product.containerCapacity;
  const nativeCbm =
    extra?.cbmPerUnit ??
    (product.cbmPerUnit && product.cbmPerUnit > 0
      ? product.cbmPerUnit
      : unitsPerBox
        ? cartonCbm(boxSize) / Math.max(1, unitsPerBox)
        : cartonCbm(boxSize) || cbmFromCapacity(containerCapacity));

  const productId = String(product._id || extra?.productId || '');
  return {
    key: buildQuoteLineKey(productId, extra?.variant, extra?.customSpec),
    productId,
    name: extra?.name || getProductTitle(product, language),
    names: extra?.names ?? namesForAllLanguages((lang) => getProductTitle(product, lang)),
    variant: extra?.variant,
    customSpec: extra?.customSpec,
    customizedModules: extra?.customizedModules,
    priceOnRequest: extra?.priceOnRequest,
    setContents:
      extra?.setContents ??
      (product.unitType === 'set' && product.setContents?.pieces?.length ? product.setContents : undefined),
    itemCode: extra?.itemCode ?? productItemCode(product),
    quantity: extra?.quantity ?? Math.max(1, product.minimumOrderQty ?? 1),
    unitType: extra?.unitType ?? product.unitType ?? 'piece',
    unitPrice: extra?.unitPrice ?? product.basePrice,
    cbmPerUnit: extra?.cbmPerUnit ?? nativeCbm,
    image: extra?.image ?? productImageSrc(product.images?.[0]),
    containerCapacity,
    boxSize,
    unitsPerBox,
    minimumOrderQty: extra?.minimumOrderQty ?? product.minimumOrderQty,
    nativeUnitType: extra?.nativeUnitType ?? product.unitType ?? 'piece',
  };
}

export function calcLineFromQuoteAndProduct(
  item: QuoteDraftItem,
  product?: Product | null,
): WholesaleCalcLine {
  const line = quoteItemToCalcLine(item);
  if (!product) return line;
  const box = resolveProductBoxSize(product);
  const unitsPerBox = resolveProductUnitsPerBox(product) ?? item.unitsPerBox;
  return {
    ...line,
    unitType: line.unitType || product.unitType || 'piece',
    minUnits: line.minUnits ?? product.minimumOrderQty,
    unitsPerCarton: Math.max(1, unitsPerBox ?? line.unitsPerCarton),
    lengthCm: box?.length ?? line.lengthCm,
    widthCm: box?.width ?? line.widthCm,
    heightCm: box?.height ?? line.heightCm,
    fobPerUnit: line.fobPerUnit || product.basePrice || 0,
  };
}
