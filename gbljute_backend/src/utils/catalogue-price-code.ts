/** Internal price reference; never include this in public catalogue responses or PDFs. */
export function cataloguePriceCode(price: number): string {
  if (!Number.isFinite(price) || price < 0) throw new Error('Invalid variant price');
  return `P-${Math.round((price + Number.EPSILON) * 100).toString().padStart(5, '0')}`;
}
