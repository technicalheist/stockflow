import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button, ErrorState, LoadingState, Table, Td } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../../lib/query";
import { formatDate, formatDateTime, formatPaise, fmtQty, paymentStatusOf } from "../../lib/utils";
import { CancelModal, PaymentModal, StatusBadge } from "../../components/common";
import { ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { IconDownload, IconPrinter, IconReturn } from "../../components/Icons";
import type { Data, Payment, Sale } from "../../types";

export default function InvoiceDetail() {
  const { id = "" } = useParams();
  const invalidate = useInvalidate();
  const { business } = useAuth();
  const [payOpen, setPayOpen] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useApiQuery<Data<Sale>>(["sale", id], `/sales/${id}`);

  const addPayment = useApiMutation<Data<Sale>, { id: string; method: string; amountPaise: number; reference?: string }>(
    (vars) => `/sales/${vars.id}/payments`,
    "post",
    {
      onSuccess: () => {
        invalidate(["sale", id]);
        invalidate(["sales"]);
        invalidate(["dashboard"]);
        setPayOpen(false);
        setPayError(null);
      },
      onError: (err) => setPayError(err instanceof ApiError ? err.message : "Failed to record payment")
    }
  );

  const cancelSale = useApiMutation<Data<{ cancelled: boolean }>, { id: string; reason: string }>(
    (vars) => `/sales/${vars.id}/cancel`,
    "post",
    {
      onSuccess: () => {
        invalidate(["sale", id]);
        invalidate(["sales"]);
        invalidate(["dashboard"]);
        invalidate(["inventory-stock"]);
        setCancelOpen(false);
        setCancelError(null);
      },
      onError: (err) => setCancelError(err instanceof ApiError ? err.message : "Failed to cancel invoice")
    }
  );

  if (isLoading) return <LoadingState label="Loading invoice…" />;
  if (error || !data) return <ErrorState message={error?.message ?? "Invoice not found"} onRetry={() => void refetch()} />;

  const sale = data.data;
  const payStatus = paymentStatusOf(sale.amountDuePaise, sale.totalPaise);
  const cgst = Math.floor(sale.taxPaise / 2);
  const sgst = sale.taxPaise - cgst;
  const due = sale.amountDuePaise;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-3">
          <Link to="/invoices" className="text-sm font-medium text-blue-600 hover:text-blue-700">
            ← Invoices
          </Link>
          <h1 className="text-xl font-bold text-slate-900">{sale.invoice?.number ?? "Invoice"}</h1>
          <StatusBadge status={sale.status} />
          <StatusBadge status={payStatus} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => window.print()}>
            <IconPrinter /> Print
          </Button>
          {sale.status === "completed" && (
            <Button variant="secondary" size="sm" onClick={() => void downloadInvoice()}>
              <IconDownload /> Download
            </Button>
          )}
          {sale.status === "completed" && due > 0 && (
            <Button variant="secondary" size="sm" onClick={() => { setPayOpen(true); setPayError(null); }}>
              Add payment
            </Button>
          )}
          {sale.status === "completed" && (
            <Link to={`/returns/sales/new?invoice=${id}`}>
              <Button variant="secondary" size="sm">
                <IconReturn /> Return
              </Button>
            </Link>
          )}
          {sale.status === "completed" && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setCancelOpen(true);
                setCancelError(null);
              }}
            >
              Cancel invoice
            </Button>
          )}
        </div>
      </div>

      <div className="print-area rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xl font-bold text-slate-900">{business?.name ?? "Business"}</p>
              {business?.address && <p className="mt-1 text-sm text-slate-500">{business.address}</p>}
              {business?.phone && <p className="text-sm text-slate-500">{business.phone}</p>}
              {business?.email && <p className="text-sm text-slate-500">{business.email}</p>}
              {business?.gstin && <p className="mt-1 text-sm font-medium text-slate-700">GSTIN: {business.gstin}</p>}
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-slate-900">{sale.invoice?.number}</p>
              <p className="text-sm text-slate-500">Invoice date: {formatDate(sale.invoice?.issuedAt ?? sale.createdAt)}</p>
              {sale.location && "name" in sale.location && (
                <p className="text-sm text-slate-500">{sale.location.name}</p>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-4 border-b border-slate-200 p-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Billed to</p>
            <p className="mt-1 text-sm font-semibold text-slate-800">{sale.customer?.name ?? "Walk-in customer"}</p>
            {sale.customer?.address && <p className="text-sm text-slate-500">{sale.customer.address}</p>}
            {sale.customer?.mobile && <p className="text-sm text-slate-500">{sale.customer.mobile}</p>}
            {sale.customer?.gstin && <p className="text-sm font-medium text-slate-700">GSTIN: {sale.customer.gstin}</p>}
          </div>
          <div className="sm:text-right">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Status</p>
            <p className="mt-1 text-sm capitalize text-slate-700">{sale.status.replace(/_/g, " ")}</p>
            <p className="mt-1 text-xs text-slate-400">Created {formatDateTime(sale.createdAt)}</p>
          </div>
        </div>

        <div className="p-6">
          <table className="print-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Product</th>
                <th>HSN</th>
                <th className="text-right">Qty</th>
                <th className="text-right">Rate (₹)</th>
                <th className="text-right">Disc (₹)</th>
                <th className="text-right">GST %</th>
                <th className="text-right">Amount (₹)</th>
              </tr>
            </thead>
            <tbody>
              {(sale.lines ?? []).map((line, i) => (
                <tr key={line.id}>
                  <td>{i + 1}</td>
                  <td className="font-medium text-slate-800">{line.product?.name ?? "—"}</td>
                  <td>{line.product?.hsnCode ?? ""}</td>
                  <td className="text-right">{fmtQty(line.quantity)}</td>
                  <td className="text-right">{formatPaise(line.unitPricePaise)}</td>
                  <td className="text-right">{line.discountPaise > 0 ? formatPaise(line.discountPaise) : "—"}</td>
                  <td className="text-right">{line.taxRatePercent > 0 ? `${line.taxRatePercent}%` : "—"}</td>
                  <td className="text-right font-medium">{formatPaise(line.lineTotalPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-5 flex justify-end">
            <div className="w-full max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span>{formatPaise(sale.subtotalPaise)}</span>
              </div>
              {sale.discountPaise > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Discount</span>
                  <span>− {formatPaise(sale.discountPaise)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-500">
                <span>CGST</span>
                <span>{formatPaise(cgst)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>SGST</span>
                <span>{formatPaise(sgst)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5 text-base font-bold text-slate-900">
                <span>Total</span>
                <span>{formatPaise(sale.totalPaise)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Paid</span>
                <span>{formatPaise(sale.amountPaidPaise)}</span>
              </div>
              <div className={`flex justify-between font-semibold ${due > 0 ? "text-red-600" : "text-emerald-600"}`}>
                <span>Amount due</span>
                <span>{formatPaise(due)}</span>
              </div>
            </div>
          </div>
        </div>

        {sale.notes && (
          <div className="border-t border-slate-200 p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Notes</p>
            <p className="mt-1 text-sm text-slate-600">{sale.notes}</p>
          </div>
        )}

        {(sale.payments ?? []).length > 0 && (
          <div className="border-t border-slate-200 p-6">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Payments</p>
            <Table headers={["Date", "Method", "Reference", "Amount"]}>
              {(sale.payments ?? []).map((p: Payment) => (
                <tr key={p.id}>
                  <Td>{formatDateTime(p.receivedAt)}</Td>
                  <Td className="capitalize">{p.method.replace(/_/g, " ")}</Td>
                  <Td>{p.reference ?? "—"}</Td>
                  <Td className="font-medium">{formatPaise(p.amountPaise)}</Td>
                </tr>
              ))}
            </Table>
          </div>
        )}
      </div>

      <PaymentModal
        open={payOpen}
        title={`Add payment to ${sale.invoice?.number ?? "invoice"}`}
        maxAmountPaise={due}
        submitting={addPayment.isPending}
        error={payError}
        onClose={() => setPayOpen(false)}
        onConfirm={(values) => addPayment.mutate({ ...values, id })}
      />

      <CancelModal
        open={cancelOpen}
        title={`Cancel ${sale.invoice?.number ?? "invoice"}`}
        submitting={cancelSale.isPending}
        error={cancelError}
        onClose={() => setCancelOpen(false)}
        onConfirm={(reason) => cancelSale.mutate({ id, reason })}
      />
    </div>
  );

  async function downloadInvoice() {
    try {
      const res = await fetch(`/api/sales/${id}/pdf`, { credentials: "include" });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${sale.invoice?.number ?? "invoice"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      window.print();
    }
  }
}