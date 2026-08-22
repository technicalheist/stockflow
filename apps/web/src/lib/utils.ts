import { formatPaise as formatPaiseShared, formatQuantity, parseQuantity } from "@stockflow/shared";

export function formatPaise(paise: number): string {
  return formatPaiseShared(paise);
}

export function formatPaiseNumber(paise: number): string {
  return (paise / 100).toFixed(2);
}

export function fmtQty(microUnits: number, maxDecimals = 3): string {
  return formatQuantity(microUnits, maxDecimals);
}

export function qtyToMicro(decimal: number): number {
  return parseQuantity(decimal);
}

export function parseDecimalQty(value: string | number): number {
  const n = typeof value === "string" ? Number(value) : value;
  return Number.isFinite(n) ? n : 0;
}

export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function dateInputValue(value: string | Date | null | undefined): string {
  if (!value) return "";
  const d = typeof value === "string" ? new Date(value) : value;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function paymentStatusOf(duePaise: number, totalPaise: number): "paid" | "partial" | "unpaid" {
  if (totalPaise <= 0) return "paid";
  if (duePaise <= 0) return "paid";
  if (duePaise >= totalPaise) return "unpaid";
  return "partial";
}

export function titleCase(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}