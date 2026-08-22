import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button, Card, EmptyState, ErrorState, Input, LoadingState, Select, Table, Td } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../../lib/query";
import { fmtQty, formatDate, formatPaise, qs } from "../../lib/utils";
import { ApiError } from "../../lib/api";
import { QtyInput, StatusBadge } from "../../components/common";
import { IconSearch } from "../../components/Icons";
import type { Data, Paginated, Sale, SalesReturn } from "../../types";

interface ReturnLineInput {
  saleLineId: string;
  quantity: number;
}

export default function NewSalesReturn() {
  const invalidate = useInvalidate();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const invoiceParam = params.get("invoice") ?? "";

  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(invoiceParam);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [refundMethod, setRefundMethod] = useState("credit");
  const [reason, setReason] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  const searchResults = useApiQuery<Paginated<Sale>>(
    ["sales", "search", search],
    `/sales${qs({ search: search || undefined, status: "completed", pageSize: 10 })}`,
    { enabled: search.length > 0 }
  );

  const invoice = useApiQuery<Data<Sale>>(["sale", selectedId], `/sales/${selectedId}`, {
    enabled: selectedId.length > 0
  });

  const createReturn = useApiMutation<Data<SalesReturn>, { invoiceId: string; lines: ReturnLineInput[]; refundMethod: string; reason?: string }>(
    "/returns/sales",
    "post",
    {
      onSuccess: () => {
        invalidate(["returns-sales"]);
        invalidate(["sale", selectedId]);
        invalidate(["sales"]);
        invalidate(["dashboard"]);
        invalidate(["inventory-stock"]);
        invalidate(["inventory-movements"]);
        invalidate(["notifications"]);
        navigate("/returns/sales");
      },
      onError: (err) => setSubmitError(err instanceof ApiError ? err.message : "Failed to create return")
    }
  );

  const sale = invoice.data?.data;
  const lines = sale?.lines ?? [];
  const selectedLines = lines.filter((l) => {
    const qty = quantities[l.id] ?? 0;
    return qty > 0;
  });

  function submit() {
    setSubmitError(null);
    if (!sale) {
      setSubmitError("Select an invoice first");
      return;
    }
    if (selectedLines.length === 0) {
      setSubmitError("Enter a return quantity for at least one line");
      return;
    }
    createReturn.mutate({
      invoiceId: sale.id,
      lines: selectedLines.map((l) => ({ saleLineId: l.id, quantity: quantities[l.id]! })),
      refundMethod,
      reason: reason || undefined
    });
  }

  return (
    <div>
      <div className="mb-6">
        <Link to="/returns/sales" className="text-sm font-medium text-blue-600 hover:text-blue-700">
          ← Sales Returns
        </Link>
        <h1 className="mt-1 text-xl font-bold text-slate-900">New Sales Return</h1>
        <p className="mt-1 text-sm text-slate-500">
          Select an invoice, then choose the quantity to return per line. Inventory increases automatically.
        </p>
      </div>

      {!selectedId && (
        <Card title="Find invoice" className="mb-6">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <IconSearch />
            </span>
            <Input
              placeholder="Search by invoice number or customer name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          {search.length > 0 && (
            <div className="mt-3">
              {searchResults.isLoading ? (
                <LoadingState label="Searching…" />
              ) : searchResults.error ? (
                <ErrorState message={searchResults.error.message} onRetry={() => void searchResults.refetch()} />
              ) : !searchResults.data || searchResults.data.data.length === 0 ? (
                <EmptyState title="No invoices found" />
              ) : (
                <Table headers={["Invoice", "Date", "Customer", "Total", "Status"]}>
                  {searchResults.data.data.map((s) => (
                    <tr key={s.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setSelectedId(s.id)}>
                      <Td>
                        <span className="font-semibold text-blue-600">{s.invoice?.number ?? s.id.slice(0, 8)}</span>
                      </Td>
                      <Td>{formatDate(s.createdAt)}</Td>
                      <Td>{s.customer?.name ?? "Walk-in"}</Td>
                      <Td>{formatPaise(s.totalPaise)}</Td>
                      <Td>
                        <StatusBadge status={s.status} />
                      </Td>
                    </tr>
                  ))}
                </Table>
              )}
            </div>
          )}
        </Card>
      )}

      {selectedId &&
        (invoice.isLoading ? (
          <LoadingState label="Loading invoice…" />
        ) : invoice.error ? (
          <ErrorState message={invoice.error.message} onRetry={() => void invoice.refetch()} />
        ) : !sale ? (
          <EmptyState title="Invoice not found" />
        ) : (
          <div className="space-y-6">
            <Card
              title={`Invoice ${sale.invoice?.number ?? ""}`}
              action={
                <Button variant="secondary" size="sm" onClick={() => setSelectedId("")}>
                  Change invoice
                </Button>
              }
            >
              <div className="mb-4 flex flex-wrap gap-6 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Customer</p>
                  <p className="mt-1 font-medium text-slate-800">{sale.customer?.name ?? "Walk-in"}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Date</p>
                  <p className="mt-1 text-slate-600">{formatDate(sale.createdAt)}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total</p>
                  <p className="mt-1 font-semibold text-slate-800">{formatPaise(sale.totalPaise)}</p>
                </div>
              </div>

              {lines.length === 0 ? (
                <EmptyState title="No line items on this invoice" />
              ) : (
                <Table headers={["Product", "Bought", "Already returned", "Return quantity"]}>
                  {lines.map((line) => {
                    const eligibleMicro = Math.max(0, line.quantity - line.returnedQuantity);
                    const eligibleDecimal = eligibleMicro / 10000;
                    return (
                      <tr key={line.id}>
                        <Td>
                          <p className="font-medium text-slate-800">{line.product?.name ?? "—"}</p>
                          <p className="text-xs text-slate-400">{line.product?.sku ?? ""}</p>
                        </Td>
                        <Td>{fmtQty(line.quantity)}</Td>
                        <Td>{line.returnedQuantity > 0 ? fmtQty(line.returnedQuantity) : "—"}</Td>
                        <Td>
                          <QtyInput
                            value={quantities[line.id] ?? 0}
                            min={0.0001}
                            max={Math.max(0.0001, eligibleDecimal)}
                            step={1}
                            onChange={(v) => setQuantities((prev) => ({ ...prev, [line.id]: Math.min(v, eligibleDecimal) }))}
                          />
                          {eligibleMicro > 0 && (
                            <span className="ml-2 text-xs text-slate-400">max {fmtQty(eligibleMicro)}</span>
                          )}
                        </Td>
                      </tr>
                    );
                  })}
                </Table>
              )}
            </Card>

            <Card title="Return details">
              <div className="grid gap-4 sm:grid-cols-2">
                <Select label="Refund method" value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)}>
                  {["credit", "cash", "card", "upi", "bank_transfer"].map((m) => (
                    <option key={m} value={m}>
                      {m.charAt(0).toUpperCase() + m.slice(1).replace("_", " ")}
                    </option>
                  ))}
                </Select>
                <Input label="Reason" placeholder="Optional reason for the return" value={reason} onChange={(e) => setReason(e.target.value)} />
              </div>
              {submitError && (
                <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                  {submitError}
                </p>
              )}
              <div className="mt-4 flex justify-end">
                <Button loading={createReturn.isPending} onClick={submit} disabled={selectedLines.length === 0}>
                  Complete return
                </Button>
              </div>
            </Card>
          </div>
        ))}
    </div>
  );
}