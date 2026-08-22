import { useEffect, useState } from "react";
import { z } from "zod";
import { Button, EmptyState, ErrorState, Input, LoadingState, Modal, PageHeader, Select, Table, Td } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../../lib/query";
import { formatDateTime, fmtQty } from "../../lib/utils";
import { ApiError } from "../../lib/api";
import { StatusBadge } from "../../components/common";
import { IconPlus, IconX } from "../../components/Icons";
import type { Data, Location, Paginated, Product, StockTransfer } from "../../types";

const transferSchema = z.object({
  fromLocationId: z.string().min(1, "Source location is required"),
  toLocationId: z.string().min(1, "Destination location is required"),
  note: z.string().trim().max(500).optional().or(z.literal("")),
  lines: z
    .array(z.object({ productId: z.string().min(1), quantity: z.coerce.number().min(0.0001) }))
    .min(1, "Add at least one line")
});

type TransferForm = z.infer<typeof transferSchema>;

export default function Transfers() {
  const invalidate = useInvalidate();
  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<StockTransfer | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const { data, isLoading, error, refetch } = useApiQuery<Data<StockTransfer[]>>(["transfers"], "/inventory/transfers");
  const locations = useApiQuery<Data<Location[]>>(["locations"], "/business/locations");
  const products = useApiQuery<Paginated<Product>>(["products", "all"], "/catalog/products?pageSize=100&status=all");

  const createTransfer = useApiMutation<Data<StockTransfer>, TransferForm>("/inventory/transfers", "post", {
    onSuccess: () => {
      invalidate(["transfers"]);
      invalidate(["inventory-stock"]);
      invalidate(["inventory-movements"]);
      invalidate(["notifications"]);
      setCreateOpen(false);
      setCreateError(null);
    },
    onError: (err) => setCreateError(err instanceof ApiError ? err.message : "Failed to create transfer")
  });

  const receive = useApiMutation<Data<unknown>, { id: string }>((vars) => `/inventory/transfers/${vars.id}/receive`, "post", {
    onSuccess: () => {
      invalidate(["transfers"]);
      invalidate(["inventory-stock"]);
      invalidate(["inventory-movements"]);
      invalidate(["notifications"]);
    }
  });

  const cancelTransfer = useApiMutation<Data<unknown>, { id: string; reason: string }>(
    (vars) => `/inventory/transfers/${vars.id}/cancel`,
    "post",
    {
      onSuccess: () => {
        invalidate(["transfers"]);
        invalidate(["inventory-stock"]);
        invalidate(["inventory-movements"]);
        invalidate(["notifications"]);
        setCancelTarget(null);
        setCancelReason("");
      },
      onError: (err) => {
        const msg = err instanceof ApiError ? err.message : "Failed to cancel transfer";
        window.alert(msg);
      }
    }
  );

  return (
    <div>
      <PageHeader
        title="Stock Transfers"
        description="Move stock between stores and warehouses."
        actions={
          <Button size="sm" onClick={() => { setCreateOpen(true); setCreateError(null); }}>
            <IconPlus /> New Transfer
          </Button>
        }
      />

      {isLoading ? (
        <LoadingState label="Loading transfers…" />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState title="No transfers yet" description="Transfer stock between locations to see them here." />
      ) : (
        <Table headers={["Date", "From", "To", "Items", "Status", "Actions"]}>
          {data.data.map((t) => (
            <tr key={t.id}>
              <Td>{formatDateTime(t.createdAt)}</Td>
              <Td>{t.fromLocation?.name ?? "—"}</Td>
              <Td>{t.toLocation?.name ?? "—"}</Td>
              <Td>
                <div className="space-y-0.5">
                  {(t.lines ?? []).map((l) => (
                    <p key={l.id} className="text-xs text-slate-600">
                      {fmtQty(l.quantity)} × {l.product?.name ?? ""}
                    </p>
                  ))}
                </div>
              </Td>
              <Td>
                <StatusBadge status={t.status} />
              </Td>
              <Td>
                <div className="flex items-center gap-1">
                  {t.status === "dispatched" && (
                    <Button size="sm" variant="success" onClick={() => receive.mutate({ id: t.id })}>
                      Receive
                    </Button>
                  )}
                  {(t.status === "draft" || t.status === "dispatched") && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        setCancelTarget(t);
                        setCancelReason("");
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      )}

      <CreateTransferModal
        open={createOpen}
        locations={locations.data?.data ?? []}
        products={products.data?.data ?? []}
        submitting={createTransfer.isPending}
        error={createError}
        onClose={() => setCreateOpen(false)}
        onConfirm={(values) => createTransfer.mutate(values)}
      />

      <Modal
        open={cancelTarget !== null}
        onClose={() => setCancelTarget(null)}
        title="Cancel transfer"
        footer={
          <>
            <Button variant="secondary" onClick={() => setCancelTarget(null)}>
              Keep
            </Button>
            <Button
              variant="danger"
              loading={cancelTransfer.isPending}
              onClick={() => {
                if (cancelTarget) cancelTransfer.mutate({ id: cancelTarget.id, reason: cancelReason || "Cancelled" });
              }}
            >
              Cancel transfer
            </Button>
          </>
        }
      >
        <Input label="Reason" placeholder="Optional reason" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
      </Modal>
    </div>
  );
}

function CreateTransferModal({
  open,
  locations,
  products,
  submitting,
  error,
  onClose,
  onConfirm
}: {
  open: boolean;
  locations: Location[];
  products: Product[];
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (values: TransferForm) => void;
}) {
  const [lines, setLines] = useState<Array<{ productId: string; quantity: string }>>([{ productId: "", quantity: "1" }]);
  const [fromLocationId, setFromLocationId] = useState("");
  const [toLocationId, setToLocationId] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (open) {
      setLines([{ productId: "", quantity: "1" }]);
      setFromLocationId("");
      setToLocationId("");
      setNote("");
    }
  }, [open]);

  const validLines = lines
    .map((l) => ({ productId: l.productId, quantity: Number(l.quantity) }))
    .filter((l) => l.productId && Number.isFinite(l.quantity) && l.quantity > 0);

  function submit() {
    if (!fromLocationId || !toLocationId) return;
    if (fromLocationId === toLocationId) return;
    onConfirm({ fromLocationId, toLocationId, note, lines: validLines });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New stock transfer"
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={submit} loading={submitting} disabled={validLines.length === 0 || fromLocationId === toLocationId}>
            Dispatch transfer
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="From location" value={fromLocationId} onChange={(e) => setFromLocationId(e.target.value)}>
            <option value="">Select source</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>
          <Select label="To location" value={toLocationId} onChange={(e) => setToLocationId(e.target.value)}>
            <option value="">Select destination</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>
        </div>
        {fromLocationId && toLocationId && fromLocationId === toLocationId && (
          <p className="text-sm text-red-600">Source and destination must be different.</p>
        )}

        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-700">Lines</p>
          {lines.map((line, i) => (
            <div key={i} className="flex items-end gap-2">
              <div className="flex-1">
                <Select
                  value={line.productId}
                  onChange={(e) => {
                    setLines((prev) => prev.map((l, j) => (j === i ? { ...l, productId: e.target.value } : l)));
                  }}
                >
                  <option value="">Select product</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="w-28">
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="Qty"
                  value={line.quantity}
                  onChange={(e) => {
                    setLines((prev) => prev.map((l, j) => (j === i ? { ...l, quantity: e.target.value } : l)));
                  }}
                />
              </div>
              <Button
                variant="ghost"
                size="sm"
                disabled={lines.length === 1}
                onClick={() => setLines((prev) => prev.filter((_, j) => j !== i))}
                aria-label="Remove line"
              >
                <IconX width={16} height={16} />
              </Button>
            </div>
          ))}
          <Button variant="secondary" size="sm" onClick={() => setLines((prev) => [...prev, { productId: "", quantity: "1" }])}>
            Add line
          </Button>
        </div>

        <Input label="Note" placeholder="Optional note" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
    </Modal>
  );
}