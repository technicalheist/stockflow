import { useMemo } from "react";
import { Button, Card, Input, Modal } from "@stockflow/ui";
import { Link } from "react-router-dom";
import { formatPaise, fmtQty } from "../lib/utils";
import { QtyInput } from "./common";
import { IconPlus, IconX } from "./Icons";
import type { Product, Sale } from "../types";

export interface CartLine {
  productId: string;
  name: string;
  sku: string;
  unit: string;
  sellingPrice: number;
  taxRatePercent: number;
  stock: number;
  qty: number;
  discountPaise: number;
}

export function lineTotals(line: CartLine, inclusive: boolean) {
  const gross = Math.round(line.qty * line.sellingPrice);
  const taxable = Math.max(0, gross - line.discountPaise);
  let tax = 0;
  if (line.taxRatePercent > 0) {
    tax = inclusive
      ? Math.round((taxable * line.taxRatePercent) / (100 + line.taxRatePercent))
      : Math.round((taxable * line.taxRatePercent) / 100);
  }
  const lineTotal = inclusive ? taxable : taxable + tax;
  return { gross, taxable, tax, lineTotal };
}

export function documentTotals(lines: CartLine[], docDiscountPaise: number, inclusive: boolean) {
  let subtotal = 0;
  let tax = 0;
  for (const line of lines) {
    const t = lineTotals(line, inclusive);
    subtotal += t.lineTotal;
    tax += t.tax;
  }
  const total = Math.max(0, subtotal - docDiscountPaise);
  return { subtotal, tax, total };
}

export function ProductResultCard({ product, onAdd }: { product: Product; onAdd: (p: Product) => void }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">{product.name}</p>
        <p className="text-xs text-slate-400">
          {product.sku}
          {product.unit?.name ? ` · ${product.unit.name}` : ""}
        </p>
        <p className="mt-0.5 text-xs">
          <span className="font-semibold text-slate-700">{formatPaise(product.sellingPrice)}</span>
          {product.taxRate && product.taxRate.rate > 0 && (
            <span className="ml-1.5 text-slate-400">+{product.taxRate.rate}% GST</span>
          )}
          <span className="ml-1.5 text-slate-400">Stock: {fmtQty(product.currentStock ?? 0)}</span>
        </p>
      </div>
      <Button size="sm" onClick={() => onAdd(product)}>
        <IconPlus /> Add
      </Button>
    </div>
  );
}

export function CartLineCard({
  line,
  inclusive,
  onChange,
  onRemove
}: {
  line: CartLine;
  inclusive: boolean;
  onChange: (productId: string, patch: Partial<CartLine>) => void;
  onRemove: (productId: string) => void;
}) {
  const t = useMemo(() => lineTotals(line, inclusive), [line, inclusive]);
  const stockDecimal = line.stock / 10000;
  const outOfStock = line.stock > 0 && line.qty > stockDecimal;
  const discountValue = line.discountPaise > 0 ? String(line.discountPaise / 100) : "";

  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-800">{line.name}</p>
          <p className="text-xs text-slate-400">
            {formatPaise(line.sellingPrice)}/unit
            {line.taxRatePercent > 0 && ` + ${line.taxRatePercent}% GST`}
          </p>
        </div>
        <button
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          onClick={() => onRemove(line.productId)}
          aria-label={`Remove ${line.name}`}
        >
          <IconX width={16} height={16} />
        </button>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <QtyInput value={line.qty} onChange={(v) => onChange(line.productId, { qty: v })} step={1} min={0.0001} />
        <span className="text-sm font-semibold text-slate-800">{formatPaise(t.lineTotal)}</span>
      </div>
      {outOfStock && <p className="mt-1 text-xs text-red-600">Only {fmtQty(line.stock)} in stock at this location</p>}
      <Input
        className="mt-2"
        label="Line discount (₹)"
        value={discountValue}
        placeholder="0.00"
        inputMode="decimal"
        onChange={(e) => onChange(line.productId, { discountPaise: Math.round(Number(e.target.value || 0) * 100) })}
      />
    </div>
  );
}

export function SaleSuccessModal({ sale, onClose, onReset }: { sale: Sale | null; onClose: () => void; onReset: () => void }) {
  return (
    <Modal
      open={sale !== null}
      onClose={onClose}
      title="Sale completed"
      footer={
        <>
          <Button variant="secondary" onClick={onReset}>
            New sale
          </Button>
          <Link to={`/invoices/${sale?.id}`}>
            <Button>View invoice</Button>
          </Link>
        </>
      }
    >
      {sale && (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M20 6L9 17l-5-5" />
            </svg>
          </div>
          <p className="text-lg font-semibold text-slate-900">{sale.invoice?.number ?? "Invoice generated"}</p>
          <p className="text-sm text-slate-500">
            Total {formatPaise(sale.totalPaise)}
            {sale.amountDuePaise > 0 && (
              <span className="text-amber-600"> · due {formatPaise(sale.amountDuePaise)}</span>
            )}
          </p>
        </div>
      )}
    </Modal>
  );
}

export function TotalsCard({
  subtotal,
  tax,
  total,
  paid,
  due
}: {
  subtotal: number;
  tax: number;
  total: number;
  paid: number;
  due: number;
}) {
  return (
    <div className="space-y-1.5 rounded-lg bg-slate-50 p-3 text-sm">
      <div className="flex justify-between text-slate-500">
        <span>Subtotal</span>
        <span>{formatPaise(subtotal)}</span>
      </div>
      <div className="flex justify-between text-slate-500">
        <span>Tax (GST)</span>
        <span>{formatPaise(tax)}</span>
      </div>
      <div className="flex justify-between border-t border-slate-200 pt-1.5 text-base font-bold text-slate-900">
        <span>Total</span>
        <span>{formatPaise(total)}</span>
      </div>
      <div className="flex justify-between text-slate-500">
        <span>Paid</span>
        <span>{formatPaise(paid)}</span>
      </div>
      <div className={`flex justify-between font-semibold ${due > 0 ? "text-amber-600" : "text-emerald-600"}`}>
        <span>Balance due</span>
        <span>{formatPaise(due)}</span>
      </div>
    </div>
  );
}