import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button, EmptyState, ErrorState, LoadingState, Table, Td } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../../lib/query";
import { formatDate, formatDateTime, formatPaise, fmtQty, paymentStatusOf } from "../../lib/utils";
import { CancelModal, PaymentModal, StatusBadge } from "../../components/common";
import { ApiError } from "../../lib/api";
import { IconReturn } from "../../components/Icons";
import type { Data, Purchase, PurchasePayment } from "../../types";

export default function PurchaseDetail() {
  const { id = "" } = useParams();
  const invalidate = useInvalidate();
  const [payOpen, setPayOpen] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useApiQuery<Data<Purchase>>(["purchase", id], `/purchases/${id}`);

  const addPayment = useApiMutation<Data<Purchase>, { id: string; method: string; amountPaise: number; reference?: string }>(
    (vars) => `/purchases/${vars.id}/payments`,
    "post",
    {
      onSuccess: () => {
        invalidate(["purchase", id]);
        invalidate(["purchases"]);
        invalidate(["dashboard"]);
        setPayOpen(false);
        setPayError(null);
      },
      onError: (err) => setPayError(err instanceof ApiError ? err.message : "Failed to record payment")
    }
  );

  const cancelPurchase = useApiMutation<Data<{ cancelled: boolean }>, { id: string; reason: string }>(
    (vars) => `/purchases/${vars.id}/cancel`,
    "post",
    {
      onSuccess: () => {
        invalidate(["purchase", id]);
        invalidate(["purchases"]);
        invalidate(["dashboard"]);
        invalidate(["inventory-stock"]);
        setCancelOpen(false);
        setCancelError(null);
      },
      onError: (err) => setCancelError(err instanceof ApiError ? err.message : "Failed to cancel purchase")
    }
  );

  if (isLoading) return <LoadingState label="Loading purchase…" />;
  if (error || !data) return <ErrorState message={error?.message ?? "Purchase not found"} onRetry={() => void refetch()} />;

  const purchase = data.data;
  const payStatus = paymentStatusOf(purchase.amountDuePaise, purchase.totalPaise);
  const due = purchase.amountDuePaise;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/purchases" className="text-sm font-medium text-blue-600 hover:text-blue-700">
            ← Purchases
          </Link>
          <h1 className="text-xl font-bold text-slate-900">Purchase {purchase.id.slice(0, 8)}</h1>
          <StatusBadge status={purchase.status} />
          <StatusBadge status={payStatus} />
        </div>
        <div className="flex flex-wrap gap-2">
          {purchase.status === "completed" && due > 0 && (
            <Button variant="secondary" size="sm" onClick={() => { setPayOpen(true); setPayError(null); }}>
              Add payment
            </Button>
          )}
          {purchase.status === "completed" && (
            <Link to={`/returns/purchases/new?purchase=${id}`}>
              <Button variant="secondary" size="sm">
                <IconReturn /> Return
              </Button>
            </Link>
          )}
          {purchase.status === "completed" && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                setCancelOpen(true);
                setCancelError(null);
              }}
            >
              Cancel purchase
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="flex flex-wrap gap-6 border-b border-slate-100 pb-4 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Supplier</p>
              <p className="mt-1 font-semibold text-slate-800">{purchase.supplier?.name ?? "—"}</p>
              {purchase.supplier?.contactPerson && <p className="text-slate-500">{purchase.supplier.contactPerson}</p>}
              {purchase.supplier?.gstin && <p className="text-slate-500">GSTIN: {purchase.supplier.gstin}</p>}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Date</p>
              <p className="mt-1 text-slate-700">{formatDateTime(purchase.createdAt)}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Location</p>
              <p className="mt-1 text-slate-700">{purchase.location ? ("name" in purchase.location ? purchase.location.name : "") : "—"}</p>
            </div>
            {purchase.notes && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Notes</p>
                <p className="mt-1 text-slate-600">{purchase.notes}</p>
              </div>
            )}
          </div>

          <div className="mt-4">
            {!purchase.lines || purchase.lines.length === 0 ? (
              <EmptyState title="No line items" />
            ) : (
              <Table headers={["Product", "Qty", "Rate (₹)", "GST %", "Amount (₹)"]}>
                {purchase.lines.map((line) => (
                  <tr key={line.id}>
                    <Td>
                      <p className="font-medium text-slate-800">{line.product?.name ?? "—"}</p>
                      <p className="text-xs text-slate-400">{line.product?.sku ?? ""}</p>
                    </Td>
                    <Td>{fmtQty(line.quantity)}</Td>
                    <Td>{formatPaise(line.unitPricePaise)}</Td>
                    <Td>{line.taxRatePercent > 0 ? `${line.taxRatePercent}%` : "—"}</Td>
                    <Td className="font-medium">{formatPaise(line.lineTotalPaise)}</Td>
                  </tr>
                ))}
              </Table>
            )}
          </div>

          <div className="mt-5 flex justify-end">
            <div className="w-full max-w-xs space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span>{formatPaise(purchase.subtotalPaise)}</span>
              </div>
              {purchase.discountPaise > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Discount</span>
                  <span>− {formatPaise(purchase.discountPaise)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-500">
                <span>Tax (GST)</span>
                <span>{formatPaise(purchase.taxPaise)}</span>
              </div>
              {purchase.additionalChargesPaise > 0 && (
                <div className="flex justify-between text-slate-500">
                  <span>Additional charges</span>
                  <span>{formatPaise(purchase.additionalChargesPaise)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-1.5 text-base font-bold text-slate-900">
                <span>Total</span>
                <span>{formatPaise(purchase.totalPaise)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>Paid</span>
                <span>{formatPaise(purchase.amountPaidPaise)}</span>
              </div>
              <div className={`flex justify-between font-semibold ${due > 0 ? "text-red-600" : "text-emerald-600"}`}>
                <span>Amount payable</span>
                <span>{formatPaise(due)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="mb-3 text-sm font-semibold text-slate-800">Payments</p>
            {!purchase.payments || purchase.payments.length === 0 ? (
              <EmptyState title="No payments yet" />
            ) : (
              <div className="space-y-2">
                {purchase.payments.map((p: PurchasePayment) => (
                  <div key={p.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm">
                    <div>
                      <p className="font-medium capitalize text-slate-800">{p.method.replace(/_/g, " ")}</p>
                      <p className="text-xs text-slate-400">
                        {formatDate(p.paidAt)}
                        {p.reference ? ` · ${p.reference}` : ""}
                      </p>
                    </div>
                    <span className="font-semibold text-slate-800">{formatPaise(p.amountPaise)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="mb-3 text-sm font-semibold text-slate-800">Returns</p>
            {!purchase.returns || purchase.returns.length === 0 ? (
              <EmptyState title="No returns" description="Returned goods will appear here." />
            ) : (
              <div className="space-y-2">
                {purchase.returns.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm">
                    <div>
                      <p className="font-medium text-slate-800">{r.creditMethod.replace(/_/g, " ")} credit</p>
                      <p className="text-xs text-slate-400">{formatDate(r.createdAt)}</p>
                    </div>
                    <span className="font-semibold text-emerald-600">{formatPaise(r.creditAmountPaise)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <PaymentModal
        open={payOpen}
        title="Add payment to purchase"
        maxAmountPaise={due}
        submitting={addPayment.isPending}
        error={payError}
        onClose={() => setPayOpen(false)}
        onConfirm={(values) => addPayment.mutate({ ...values, id })}
      />

      <CancelModal
        open={cancelOpen}
        title="Cancel purchase"
        submitting={cancelPurchase.isPending}
        error={cancelError}
        onClose={() => setCancelOpen(false)}
        onConfirm={(reason) => cancelPurchase.mutate({ id, reason })}
      />
    </div>
  );
}