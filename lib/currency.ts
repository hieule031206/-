/** Vietnamese grouping (e.g. 1.234.567) for integer VND amounts. */
const intFormatter = new Intl.NumberFormat("vi-VN", {
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

/** Full currency label for UI copy. */
const currencyFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

export function formatMoneyVi(n: number): string {
  return intFormatter.format(Number.isFinite(n) ? Math.round(n) : 0);
}

export function formatMoneyViCurrency(n: number): string {
  return currencyFormatter.format(Number.isFinite(n) ? Math.round(n) : 0);
}

/** "1.234.567 VND" */
export function formatMoneyViWithUnit(n: number): string {
  return `${formatMoneyVi(n)} VND`;
}

/** Parse user input: keep digits only → integer (VND has no decimals in this app). */
export function parseMoneyInput(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 0;
  const n = parseInt(digits, 10);
  return Number.isFinite(n) ? n : 0;
}
