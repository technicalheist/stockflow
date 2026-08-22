import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Badge, Button, EmptyState, ErrorState, Input, LoadingState, Modal, PageHeader, Pagination, Select, StatCard, Table, Td, statusTone } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../../lib/query";
import { formatPaise, fmtQty, qs } from "../../lib/utils";
import { ApiError } from "../../lib/api";
import type { Data, InventoryStockResponse, Location, Paginated, Product } from "../../types";

const adjustmentSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  locationId: z.string().min(1, "Location is required"),
  type: z.enum(["adjustment", "damage", "expiry"]),
  direction: z.enum(["in", "out"]),
  quantity: z.coerce.number().min(0.0001, "Quantity must be positive"),
  reason: z.string().trim().min(1, "Reason is required").max(500)
});

const openingSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  locationId: z.string().min(1, "Location is required"),
  quantity: z.coerce.number().min(0.0001, "Quantity must be positive"),
  unitCost: z.coerce.number().min(0).optional().default(0),
  reason: z.string().trim().max(500).optional().default("Opening stock")
});

export default function Inventory() {
  const invalidate = useInvalidate();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [locationId, setLocationId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [adjOpen, setAdjOpen] = useState(false);
  const [openOpen, setOpenOpen] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useApiQuery<InventoryStockResponse>(
    ["inventory-stock", search, status, locationId, page, pageSize],
    `/inventory/stock${qs({ search: search || undefined, status, locationId: locationId || undefined, page, pageSize })}`
  );
  const locations = useApiQuery<Data<Location[]>>(["locations"], "/business/locations");
  const products = useApiQuery<Paginated<Product>>(["products", "all"], "/catalog/products?pageSize=100&status=all");

  const adjust = useApiMutation<Data<unknown>, z.infer<typeof adjustmentSchema>>("/inventory/adjustments", "post", {
    onSuccess: () => {
      invalidate(["inventory-stock"]);
      invalidate(["inventory-movements"]);
      invalidate(["dashboard"]);
      invalidate(["notifications"]);
      setAdjOpen(false);
      setModalError(null);
    },
    onError: (err) => setModalError(err instanceof ApiError ? err.message : "Adjustment failed")
  });

  const recordOpening = useApiMutation<Data<unknown>, z.infer<typeof openingSchema>>("/inventory/opening-stock", "post", {
    onSuccess: () => {
      invalidate(["inventory-stock"]);
      invalidate(["inventory-movements"]);
      invalidate(["dashboard"]);
      setOpenOpen(false);
      setModalError(null);
    },
    onError: (err) => setModalError(err instanceof ApiError ? err.message : "Failed to record opening stock")
  });

  return (
    <div>
      <PageHeader
        title="Stock"
        description="Current inventory across all locations."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => { setAdjOpen(true); setModalError(null); }}>
              Stock adjustment
            </Button>
            <Button variant="secondary" size="sm" onClick={() => { setOpenOpen(true); setModalError(null); }}>
              Opening stock
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total products" value={String(data?.summary.totalProducts ?? 0)} tone="blue" />
        <StatCard label="Low stock" value={String(data?.summary.lowStock ?? 0)} tone="yellow" />
        <StatCard label="Out of stock" value={String(data?.summary.outOfStock ?? 0)} tone="red" />
        <StatCard label="Stock value" value={formatPaise(data?.summary.totalValue ?? 0)} tone="gray" />
      </div>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-56">
          <Input placeholder="Search product or SKU…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <div className="w-40">
          <Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="all">All</option>
            <option value="healthy">Healthy</option>
            <option value="low">Low</option>
            <option value="out_of_stock">Out of stock</option>
          </Select>
        </div>
        <div className="w-48">
          <Select label="Location" value={locationId} onChange={(e) => { setLocationId(e.target.value); setPage(1); }}>
            <option value="">All locations</option>
            {locations.data?.data.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {isLoading ? (
        <LoadingState label="Loading stock…" />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState title="No stock records" description="Stock appears once products exist." />
      ) : (
        <>
          <Table headers={["Product", "SKU", "Status", "Total stock", "Locations", "Stock value"]}>
            {data.data.map((row) => (
              <tr key={row.productId}>
                <Td>
                  <p className="font-medium text-slate-800">{row.name}</p>
                  <p className="text-xs text-slate-400">{row.unit}</p>
                </Td>
                <Td>{row.sku}</Td>
                <Td>
                  <Badge tone={statusTone(row.status)}>{row.status.replace(/_/g, " ")}</Badge>
                </Td>
                <Td className="font-medium">{fmtQty(row.quantity)}</Td>
                <Td>
                  <div className="flex flex-wrap gap-1">
                    {row.locations.map((l) => (
                      <span key={l.locationId} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                        {l.name}: {fmtQty(l.quantity)}
                      </span>
                    ))}
                  </div>
                </Td>
                <Td>{formatPaise(row.stockValue)}</Td>
              </tr>
            ))}
          </Table>
          <Pagination page={data.pagination.page} pages={data.pagination.pages} onPage={setPage} />
        </>
      )}

      <AdjustmentModal
        open={adjOpen}
        locations={locations.data?.data ?? []}
        products={products.data?.data ?? []}
        submitting={adjust.isPending}
        error={modalError}
        onClose={() => setAdjOpen(false)}
        onConfirm={(values) => adjust.mutate(values)}
      />
      <OpeningModal
        open={openOpen}
        locations={locations.data?.data ?? []}
        products={products.data?.data ?? []}
        submitting={recordOpening.isPending}
        error={modalError}
        onClose={() => setOpenOpen(false)}
        onConfirm={(values) => recordOpening.mutate(values)}
      />
    </div>
  );
}

function AdjustmentModal({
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
  onConfirm: (values: z.infer<typeof adjustmentSchema>) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<z.infer<typeof adjustmentSchema>>({
    resolver: zodResolver(adjustmentSchema),
    defaultValues: { productId: "", locationId: "", type: "adjustment", direction: "in", quantity: 1, reason: "" }
  });

  useEffect(() => {
    if (open) reset({ productId: "", locationId: "", type: "adjustment", direction: "in", quantity: 1, reason: "" });
  }, [open, reset]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Stock adjustment"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit((v) => onConfirm(v))} loading={submitting}>
            Apply adjustment
          </Button>
        </>
      }
    >
      <form className="flex flex-col gap-4" noValidate>
        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        <Select label="Product" error={errors.productId?.message} {...register("productId")}>
          <option value="">Select a product</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.sku})
            </option>
          ))}
        </Select>
        <Select label="Location" error={errors.locationId?.message} {...register("locationId")}>
          <option value="">Select a location</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </Select>
        <div className="grid grid-cols-2 gap-4">
          <Select label="Type" {...register("type")}>
            <option value="adjustment">Adjustment</option>
            <option value="damage">Damage</option>
            <option value="expiry">Expiry</option>
          </Select>
          <Select label="Direction" {...register("direction")}>
            <option value="in">Stock in (+)</option>
            <option value="out">Stock out (−)</option>
          </Select>
        </div>
        <Input label="Quantity" type="number" step="0.01" min="0.01" error={errors.quantity?.message} {...register("quantity")} />
        <Input label="Reason" placeholder="Why is this being adjusted?" error={errors.reason?.message} {...register("reason")} />
      </form>
    </Modal>
  );
}

function OpeningModal({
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
  onConfirm: (values: z.infer<typeof openingSchema>) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<z.infer<typeof openingSchema>>({
    resolver: zodResolver(openingSchema),
    defaultValues: { productId: "", locationId: "", quantity: 1, unitCost: 0, reason: "Opening stock" }
  });

  useEffect(() => {
    if (open) reset({ productId: "", locationId: "", quantity: 1, unitCost: 0, reason: "Opening stock" });
  }, [open, reset]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Opening stock"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit((v) => onConfirm(v))} loading={submitting}>
            Record opening stock
          </Button>
        </>
      }
    >
      <form className="flex flex-col gap-4" noValidate>
        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        <Select label="Product" error={errors.productId?.message} {...register("productId")}>
          <option value="">Select a product</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.sku})
            </option>
          ))}
        </Select>
        <Select label="Location" error={errors.locationId?.message} {...register("locationId")}>
          <option value="">Select a location</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </Select>
        <div className="grid grid-cols-2 gap-4">
          <Input label="Quantity" type="number" step="0.01" min="0.01" error={errors.quantity?.message} {...register("quantity")} />
          <Input label="Unit cost (₹)" type="number" step="0.01" min="0" error={errors.unitCost?.message} {...register("unitCost")} />
        </div>
        <Input label="Reason" error={errors.reason?.message} {...register("reason")} />
      </form>
    </Modal>
  );
}