export function formatQuotationNumber(prefix: string, year: number, seq: number): string {
  const stem = (prefix || "QT").toUpperCase().replace(/[^A-Z0-9]/g, "") || "QT";
  return `${stem}-${year}-${String(Math.max(1, seq)).padStart(4, "0")}`;
}
