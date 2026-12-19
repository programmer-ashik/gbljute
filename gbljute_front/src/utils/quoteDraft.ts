import type { CartonOption, Language, Product, QuoteDraftItem } from '@/types';
import {
  getProductTitle,
  hasCompleteBox,
  resolveProductBoxSize,
  resolveProductUnitsPerBox,
} from '@/utils/productDisplay';
import { productImageSrc, productItemCode } from '@/utils/product';
import { cartonCbm, cbmFromCapacity, quoteItemToCalcLine, type WholesaleCalcLine } from '@/utils/cbm';
import { buildQuoteLineKey, namesForAllLanguages } from '@/utils/quoteLine';

/** The cartons a buyer can choose, the default first (same order as the server). */
export function productCartons(product: Pick<Product, 'cartonOptions'>): CartonOption[] {
  const options = (product.cartonOptions ?? []).filter(
    (item) => item.pcsPerCarton > 0 && item.lengthCm > 0 && item.widthCm > 0 && item.heightCm > 0,
  );
  return [...options].sort((a, b) => Number(Boolean(b.isDefault)) - Number(Boolean(a.isDefault)));
}

export function quoteDraftFromProduct(
  product: Product,
  language: Language,
  extra?: Partial<QuoteDraftItem>,
): QuoteDraftItem {
  // A carton the admin offers wins over any other box data: the server prices CBM from it too.
  const cartons = productCartons(product);
  const carton = cartons.find((item) => item.key === extra?.cartonKey) ?? cartons[0];
  const cartonBox = carton ? { length: carton.lengthCm, width: carton.widthCm, height: carton.heightCm } : undefined;
  const unitsPerBox = carton ? carton.pcsPerCarton : extra?.unitsPerBox ?? resolveProductUnitsPerBox(product);
  const extraBox = extra?.boxSize;
  const boxSize = cartonBox ?? (hasCompleteBox(extraBox) ? extraBox : resolveProductBoxSize(product));
  const containerCapacity = extra?.containerCapacity ?? product.containerCapacity;
  const nativeCbm = carton
    ? cartonCbm(cartonBox) / carton.pcsPerCarton
    : extra?.cbmPerUnit ??
    (product.cbmPerUnit && product.cbmPerUnit > 0
      ? product.cbmPerUnit
      : unitsPerBox
        ? cartonCbm(boxSize) / Math.max(1, unitsPerBox)
        : cartonCbm(boxSize) || cbmFromCapacity(containerCapacity));

  const productId = String(product._id || extra?.productId || '');
  return {
    key: buildQuoteLineKey(
      productId,
      extra?.variant,
      extra?.customSpec,
      carton && carton.key !== cartons[0]?.key ? carton.key : undefined,
    ),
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
    cbmPerUnit: carton ? nativeCbm : extra?.cbmPerUnit ?? nativeCbm,
    image: extra?.image ?? productImageSrc(product.images?.[0]),
    containerCapacity,
    boxSize,
    unitsPerBox,
    cartonWeightKg: carton ? carton.grossWeightKg ?? undefined : extra?.cartonWeightKg,
    cartonKey: carton?.key,
    cartonLabel: carton?.label,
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
  // The buyer's chosen carton is already on the line.
  if (item.cartonKey) return { ...line, minUnits: line.minUnits ?? product.minimumOrderQty, fobPerUnit: line.fobPerUnit || product.basePrice || 0 };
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
