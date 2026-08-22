import { useState } from "react";
import { Badge, EmptyState, ErrorState, LoadingState, PageHeader, Pagination, Select, Table, Td } from "@stockflow/ui";
import { useApiQuery } from "../../lib/query";
import { formatDateTime, fmtQty, qs } from "../../lib/utils";
import { StatusBadge } from "../../components/common";
import type { Data, InventoryMovement, Location, Paginated, Product } from "../../types";

const MOVEMENT_TYPES = [
  "",
  "opening_stock",
  "purchase",
  "purchase_return",
  "sale",
  "sales_return",
  "adjustment",
  "damage",
  "expiry",
  "transfer_out",
  "transfer_in",
  "sale_cancellation",
  "purchase_cancellation"
];

export default function Movements() {
  const [productId, setProductId] = useState("");
  const [type, setType] = useState("");
  const [locationId, setLocationId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const { data, isLoading, error, refetch } = useApiQuery<Paginated<InventoryMovement>>(
    ["inventory-movements", productId, type, locationId, page, pageSize],
    `/inventory/movements${qs({ productId: productId || undefined, type: type || undefined, locationId: locationId || undefined, page, pageSize })}`
  );
  const locations = useApiQuery<Data<Location[]>>(["locations"], "/business/locations");
  const products = useApiQuery<Paginated<Product>>(["products", "all"], "/catalog/products?pageSize=100&status=all");

  return (
    <div>
      <PageHeader title="Stock Movements" description="Every stock change, explained." />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-64">
          <Select label="Product" value={productId} onChange={(e) => { setProductId(e.target.value); setPage(1); }}>
            <option value="">All products</option>
            {products.data?.data.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.sku})
              </option>
            ))}
          </Select>
        </div>
        <div className="w-44">
          <Select label="Type" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
            {MOVEMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t === "" ? "All types" : t.replace(/_/g, " ")}
              </option>
            ))}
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
        <LoadingState label="Loading movements…" />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState title="No movements" description="Stock movements will appear here as goods move." />
      ) : (
        <>
          <Table headers={["Date", "Product", "Type", "Delta", "Before", "After", "Location", "Reference"]}>
            {data.data.map((m) => (
              <tr key={m.id}>
                <Td>{formatDateTime(m.createdAt)}</Td>
                <Td>
                  <p className="font-medium text-slate-800">{m.product?.name ?? "—"}</p>
                  <p className="text-xs text-slate-400">{m.product?.sku ?? ""}</p>
                </Td>
                <Td>
                  <StatusBadge status={m.type} />
                </Td>
                <Td>
                  <Badge tone={m.quantityDelta >= 0 ? "green" : "red"}>
                    {m.quantityDelta >= 0 ? "+" : ""}
                    {fmtQty(m.quantityDelta)}
                  </Badge>
                </Td>
                <Td>{fmtQty(m.balanceBefore)}</Td>
                <Td className="font-medium">{fmtQty(m.balanceAfter)}</Td>
                <Td>{m.location?.name ?? "—"}</Td>
                <Td>
                  {m.referenceNumber && <span className="text-xs font-medium text-slate-600">{m.referenceNumber}</span>}
                  {m.reason && <p className="text-xs text-slate-400">{m.reason}</p>}
                </Td>
              </tr>
            ))}
          </Table>
          <Pagination page={data.pagination.page} pages={data.pagination.pages} onPage={setPage} />
        </>
      )}
    </div>
  );
}