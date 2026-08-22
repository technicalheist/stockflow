import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, EmptyState, ErrorState, Input, LoadingState, PageHeader, Pagination, Select, Table, Td } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../../lib/query";
import { formatDate, formatPaise, paymentStatusOf, qs } from "../../lib/utils";
import { CancelModal, StatusBadge } from "../../components/common";
import { ApiError } from "../../lib/api";
import { IconPlus } from "../../components/Icons";
import type { Data, Paginated, Purchase } from "../../types";

const STATUSES = ["", "draft", "completed", "partially_returned", "returned", "cancelled"];

export default function Purchases() {
  const invalidate = useInvalidate();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [cancelTarget, setCancelTarget] = useState<Purchase | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useApiQuery<Paginated<Purchase>>(
    ["purchases", "list", search, status, page, pageSize],
    `/purchases${qs({ search: search || undefined, status: status || undefined, page, pageSize })}`
  );

  const cancelPurchase = useApiMutation<Data<{ cancelled: boolean }>, { id: string; reason: string }>(
    (vars) => `/purchases/${vars.id}/cancel`,
    "post",
    {
      onSuccess: () => {
        invalidate(["purchases"]);
        invalidate(["dashboard"]);
        invalidate(["inventory-stock"]);
        invalidate(["inventory-movements"]);
        invalidate(["notifications"]);
        setCancelTarget(null);
        setCancelError(null);
      },
      onError: (err) => setCancelError(err instanceof ApiError ? err.message : "Failed to cancel purchase")
    }
  );

  return (
    <div>
      <PageHeader
        title="Purchases"
        description="All supplier purchases."
        actions={
          <Link to="/purchases/new">
            <Button size="sm">
              <IconPlus /> New Purchase
            </Button>
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-64">
          <Input placeholder="Search supplier…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <div className="w-44">
          <Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === "" ? "All statuses" : s.replace(/_/g, " ")}
              </option>
            ))}
          </Select>
        </div>
        <Select label="Page size" value={String(pageSize)} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
          {[20, 50, 100].map((n) => (
            <option key={n} value={n}>
              {n} per page
            </option>
          ))}
        </Select>
      </div>

      {isLoading ? (
        <LoadingState label="Loading purchases…" />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          title="No purchases found"
          description="Record your first purchase from a supplier."
          action={
            <Link to="/purchases/new">
              <Button size="sm">New Purchase</Button>
            </Link>
          }
        />
      ) : (
        <>
          <Table headers={["ID", "Date", "Supplier", "Location", "Total", "Paid", "Due", "Payment", "Status", "Actions"]}>
            {data.data.map((p) => {
              const payStatus = paymentStatusOf(p.amountDuePaise, p.totalPaise);
              return (
                <tr key={p.id}>
                  <Td>
                    <Link to={`/purchases/${p.id}`} className="font-semibold text-blue-600 hover:text-blue-700">
                      {p.id.slice(0, 8)}
                    </Link>
                  </Td>
                  <Td>{formatDate(p.createdAt)}</Td>
                  <Td>{p.supplier?.name ?? "—"}</Td>
                  <Td>{p.location ? ("name" in p.location ? p.location.name : "") : ""}</Td>
                  <Td className="font-medium">{formatPaise(p.totalPaise)}</Td>
                  <Td>{formatPaise(p.amountPaidPaise)}</Td>
                  <Td className={p.amountDuePaise > 0 ? "font-medium text-red-600" : ""}>{formatPaise(p.amountDuePaise)}</Td>
                  <Td>
                    <StatusBadge status={payStatus} />
                  </Td>
                  <Td>
                    <StatusBadge status={p.status} />
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1">
                      <Link to={`/purchases/${p.id}`}>
                        <Button variant="ghost" size="sm">
                          View
                        </Button>
                      </Link>
                      {p.status === "completed" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:bg-red-50"
                          onClick={() => {
                            setCancelTarget(p);
                            setCancelError(null);
                          }}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </Td>
                </tr>
              );
            })}
          </Table>
          <Pagination page={data.pagination.page} pages={data.pagination.pages} onPage={setPage} />
        </>
      )}

      <CancelModal
        open={cancelTarget !== null}
        title="Cancel purchase"
        submitting={cancelPurchase.isPending}
        error={cancelError}
        onClose={() => setCancelTarget(null)}
        onConfirm={(reason) => {
          if (cancelTarget) cancelPurchase.mutate({ id: cancelTarget.id, reason });
        }}
      />
    </div>
  );
}