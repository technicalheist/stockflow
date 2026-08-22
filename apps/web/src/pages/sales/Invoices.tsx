import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, EmptyState, ErrorState, Input, LoadingState, PageHeader, Pagination, Select, Table, Td } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../../lib/query";
import { formatDate, formatPaise, paymentStatusOf, qs } from "../../lib/utils";
import { CancelModal, StatusBadge } from "../../components/common";
import { ApiError } from "../../lib/api";
import { IconPlus } from "../../components/Icons";
import type { Data, Paginated, Sale } from "../../types";

const STATUSES = ["", "draft", "completed", "partially_returned", "returned", "cancelled"];

export default function Invoices() {
  const invalidate = useInvalidate();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [cancelTarget, setCancelTarget] = useState<Sale | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useApiQuery<Paginated<Sale>>(
    ["sales", "list", search, status, page, pageSize],
    `/sales${qs({ search: search || undefined, status: status || undefined, page, pageSize })}`
  );

  const cancelSale = useApiMutation<Data<{ cancelled: boolean }>, { id: string; reason: string }>(
    (vars) => `/sales/${vars.id}/cancel`,
    "post",
    {
      onSuccess: () => {
        invalidate(["sales"]);
        invalidate(["dashboard"]);
        invalidate(["inventory-stock"]);
        invalidate(["inventory-movements"]);
        invalidate(["notifications"]);
        setCancelTarget(null);
        setCancelError(null);
      },
      onError: (err) => setCancelError(err instanceof ApiError ? err.message : "Failed to cancel invoice")
    }
  );

  return (
    <div>
      <PageHeader
        title="Invoices"
        description="All sales invoices, searchable and cancellable."
        actions={
          <Link to="/sales/new">
            <Button size="sm">
              <IconPlus /> New Sale
            </Button>
          </Link>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-64">
          <Input placeholder="Search invoice number or customer…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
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
        <LoadingState label="Loading invoices…" />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          title="No invoices found"
          description="Create your first sale to generate an invoice."
          action={
            <Link to="/sales/new">
              <Button size="sm">New Sale</Button>
            </Link>
          }
        />
      ) : (
        <>
          <Table
            headers={["Invoice", "Date", "Customer", "Location", "Total", "Paid", "Due", "Payment", "Status", "Actions"]}
          >
            {data.data.map((sale) => {
              const payStatus = paymentStatusOf(sale.amountDuePaise, sale.totalPaise);
              return (
                <tr key={sale.id}>
                  <Td>
                    <Link to={`/invoices/${sale.id}`} className="font-semibold text-blue-600 hover:text-blue-700">
                      {sale.invoice?.number ?? sale.id.slice(0, 8)}
                    </Link>
                  </Td>
                  <Td>{formatDate(sale.createdAt)}</Td>
                  <Td>{sale.customer?.name ?? "Walk-in"}</Td>
                  <Td>{sale.location ? ("name" in sale.location ? sale.location.name : "") : ""}</Td>
                  <Td className="font-medium">{formatPaise(sale.totalPaise)}</Td>
                  <Td>{formatPaise(sale.amountPaidPaise)}</Td>
                  <Td className={sale.amountDuePaise > 0 ? "font-medium text-red-600" : ""}>{formatPaise(sale.amountDuePaise)}</Td>
                  <Td>
                    <StatusBadge status={payStatus} />
                  </Td>
                  <Td>
                    <StatusBadge status={sale.status} />
                  </Td>
                  <Td>
                    <div className="flex items-center gap-1">
                      <Link to={`/invoices/${sale.id}`}>
                        <Button variant="ghost" size="sm">
                          View
                        </Button>
                      </Link>
                      {sale.status === "completed" && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:bg-red-50"
                          onClick={() => {
                            setCancelTarget(sale);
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
        title={`Cancel invoice ${cancelTarget?.invoice?.number ?? ""}`}
        submitting={cancelSale.isPending}
        error={cancelError}
        onClose={() => setCancelTarget(null)}
        onConfirm={(reason) => {
          if (cancelTarget) cancelSale.mutate({ id: cancelTarget.id, reason });
        }}
      />
    </div>
  );
}