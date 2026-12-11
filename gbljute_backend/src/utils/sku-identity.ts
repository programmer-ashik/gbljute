export const skuKey = (sku: string) => sku.trim().toUpperCase();

export function reservedSkuKeys(previous: string[], current: string[]) {
  const keys = current.map(skuKey);
  if (keys.some(key => !key) || new Set(keys).size !== keys.length) {
    throw new Error("Every variant needs a distinct nonempty SKU");
  }
  return [...new Set([...previous, ...keys])];
}
