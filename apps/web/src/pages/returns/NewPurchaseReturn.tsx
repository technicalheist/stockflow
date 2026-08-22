import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button, Card, EmptyState, ErrorState, Input, LoadingState, Select, Table, Td } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../../lib/query";
import { fmtQty, formatDate, formatPaise, qs } from "../../lib/utils";
import { ApiError } from "../../lib/api";
import { QtyInput, StatusBadge } from "../../components/common";
import { IconSearch } from "../../components/Icons";
import type { Data, Paginated, Purchase, PurchaseReturn } from "../../types";

interface ReturnLineInput {
  purchaseLineId: string;
  quantity: number;
}

export default function NewPurchaseReturn() {
  const invalidate = useInvalidate();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const purchaseParam = params.get("purchase") ?? "";

  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(purchaseParam);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [creditMethod, setCreditMethod] = useState("credit");
  const [reason, setReason] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);

  const searchResults = useApiQuery<Paginated<Purchase>>(
    ["purchases", "search", search],
    `/purchases${qs({ search: search || undefined, status: "completed", pageSize: 10 })}`,
    { enabled: search.length > 0 }
  );

  const purchase = useApiQuery<Data<Purchase>>(["purchase", selectedId], `/purchases/${selectedId}`, {
    enabled: selectedId.length > 0
  });

  const createReturn = useApiMutation<Data<PurchaseReturn>, { purchaseId: string; lines: ReturnLineInput[]; creditMethod: string; reason?: string }>(
    "/returns/purchases",
    "post",
    {
      onSuccess: () => {
        invalidate(["returns-purchases"]);
        invalidate(["purchase", selectedId]);
        invalidate(["purchases"]);
        invalidate(["dashboard"]);
        invalidate(["inventory-stock"]);
        invalidate(["inventory-movements"]);
        invalidate(["notifications"]);
        navigate("/returns/purchases");
      },
      onError: (err) => setSubmitError(err instanceof ApiError ? err.message : "Failed to create return")
    }
  );

  const doc = purchase.data?.data;
  const lines = doc?.lines ?? [];
  const selectedLines = lines.filter((l) => (quantities[l.id] ?? 0) > 0);

  function submit() {
    setSubmitError(null);
    if (!doc) {
      setSubmitError("Select a purchase first");
      return;
    }
    if (selectedLines.length === 0) {
      setSubmitError("Enter a return quantity for at least one line");
      return;
    }
    createReturn.mutate({
      purchaseId: doc.id,
      lines: selectedLines.map((l) => ({ purchaseLineId: l.id, quantity: quantities[l.id]! })),
      creditMethod,
      reason: reason || undefined
    });
  }

  return (
    <div>
      <div className="mb-6">
        <Link to="/returns/purchases" className="text-sm font-medium text-blue-600 hover:text-blue-700">
          ← Purchase Returns
        </Link>
        <h1 className="mt-1 text-xl font-bold text-slate-900">New Purchase Return</h1>
        <p className="mt-1 text-sm text-slate-500">
          Select a purchase, then choose the quantity to return per line. Inventory reduces automatically.
        </p>
      </div>

      {!selectedId && (
        <Card title="Find purchase" className="mb-6">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <IconSearch />
            </span>
            <Input
              placeholder="Search by supplier name…"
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
                <EmptyState title="No purchases found" />
              ) : (
                <Table headers={["ID", "Date", "Supplier", "Total", "Status"]}>
                  {searchResults.data.data.map((p) => (
                    <tr key={p.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setSelectedId(p.id)}>
                      <Td>
                        <span className="font-semibold text-blue-600">{p.id.slice(0, 8)}</span>
                      </Td>
                      <Td>{formatDate(p.createdAt)}</Td>
                      <Td>{p.supplier?.name ?? "—"}</Td>
                      <Td>{formatPaise(p.totalPaise)}</Td>
                      <Td>
                        <StatusBadge status={p.status} />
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
        (purchase.isLoading ? (
          <LoadingState label="Loading purchase…" />
        ) : purchase.error ? (
          <ErrorState message={purchase.error.message} onRetry={() => void purchase.refetch()} />
        ) : !doc ? (
          <EmptyState title="Purchase not found" />
        ) : (
          <div className="space-y-6">
            <Card
              title={`Purchase ${doc.id.slice(0, 8)}`}
              action={
                <Button variant="secondary" size="sm" onClick={() => setSelectedId("")}>
                  Change purchase
                </Button>
              }
            >
              <div className="mb-4 flex flex-wrap gap-6 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Supplier</p>
                  <p className="mt-1 font-medium text-slate-800">{doc.supplier?.name ?? "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Date</p>
                  <p className="mt-1 text-slate-600">{formatDate(doc.createdAt)}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Total</p>
                  <p className="mt-1 font-semibold text-slate-800">{formatPaise(doc.totalPaise)}</p>
                </div>
              </div>

              {lines.length === 0 ? (
                <EmptyState title="No line items on this purchase" />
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
                <Select label="Credit method" value={creditMethod} onChange={(e) => setCreditMethod(e.target.value)}>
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