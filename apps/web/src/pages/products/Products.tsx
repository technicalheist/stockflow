import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, EmptyState, ErrorState, Input, LoadingState, Modal, PageHeader, Pagination, Select, Table, Td, Th, statusTone } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../../lib/query";
import { formatPaise, fmtQty, qs } from "../../lib/utils";
import { ApiError } from "../../lib/api";
import { IconDownload, IconPlus, IconUpload } from "../../components/Icons";
import type { Data, Category, Paginated, Product } from "../../types";

export default function Products() {
  const invalidate = useInvalidate();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState("all");
  const [sortBy, setSortBy] = useState("name");
  const [sortOrder, setSortOrder] = useState("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useApiQuery<Paginated<Product>>(
    ["products", search, categoryId, status, sortBy, sortOrder, page, pageSize],
    `/catalog/products${qs({ search: search || undefined, categoryId: categoryId || undefined, status, sortBy, sortOrder, page, pageSize })}`
  );
  const categories = useApiQuery<Data<Category[]>>(["catalog-categories"], "/catalog/categories");

  const activate = useApiMutation<Data<Product>, { id: string; active: boolean }>(
    (vars) => `/catalog/products/${vars.id}/${vars.active ? "activate" : "deactivate"}`,
    "post",
    {
      onSuccess: () => invalidate(["products"]),
      onError: (err) => setImportError(err instanceof ApiError ? err.message : "Operation failed")
    }
  );

  const importCsv = useApiMutation<Data<{ created: number; skipped: number }>, { rows: unknown[] }>(
    "/catalog/products/import/csv",
    "post",
    {
      onSuccess: (res) => {
        setImportResult(`Imported ${res.data.created} products, skipped ${res.data.skipped}.`);
        invalidate(["products"]);
        invalidate(["inventory-stock"]);
        invalidate(["dashboard"]);
      },
      onError: (err) => setImportError(err instanceof ApiError ? err.message : "Import failed")
    }
  );

  const csvRows = useMemo(() => {
    if (!importText.trim()) return [];
    return importText
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => {
        const [name, sku, barcode = "", sellingPrice = "", purchasePrice = "", minimumStock = ""] = line.split(",");
        return {
          name: (name ?? "").trim(),
          sku: (sku ?? "").trim(),
          barcode: (barcode ?? "").trim() || undefined,
          sellingPrice: sellingPrice ? Number(sellingPrice) : undefined,
          purchasePrice: purchasePrice ? Number(purchasePrice) : undefined,
          minimumStock: minimumStock ? Number(minimumStock) : undefined
        };
      })
      .filter((row) => row.name && row.sku);
  }, [importText]);

  async function exportCsv() {
    try {
      const res = await fetch("/api/catalog/products/export/csv", { credentials: "include" });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "products.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }

  return (
    <div>
      <PageHeader
        title="Products"
        description="Manage your catalog."
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={exportCsv}>
              <IconDownload /> Export CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => { setImportOpen(true); setImportError(null); setImportResult(null); setImportText(""); }}>
              <IconUpload /> Import CSV
            </Button>
            <Link to="/products/new">
              <Button size="sm">
                <IconPlus /> Add Product
              </Button>
            </Link>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-56">
          <Input placeholder="Search name, SKU, barcode…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <div className="w-44">
          <Select label="Category" value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}>
            <option value="">All categories</option>
            {categories.data?.data.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-36">
          <Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
        <div className="w-36">
          <Select label="Sort by" value={sortBy} onChange={(e) => { setSortBy(e.target.value); setPage(1); }}>
            <option value="name">Name</option>
            <option value="sellingPrice">Selling price</option>
            <option value="purchasePrice">Purchase price</option>
            <option value="createdAt">Created</option>
          </Select>
        </div>
        <div className="w-32">
          <Select label="Order" value={sortOrder} onChange={(e) => { setSortOrder(e.target.value); setPage(1); }}>
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </Select>
        </div>
        <div className="w-32">
          <Select label="Page size" value={String(pageSize)} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}>
            {[20, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {isLoading ? (
        <LoadingState label="Loading products…" />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          title="No products found"
          description="Add your first product to start selling."
          action={
            <Link to="/products/new">
              <Button size="sm">Add Product</Button>
            </Link>
          }
        />
      ) : (
        <>
          <Table headers={["Product", "Category", "Selling", "Purchase", "Stock", "Min", "Status", "Actions"]}>
            {data.data.map((p) => (
              <tr key={p.id}>
                <Td>
                  <p className="font-medium text-slate-800">{p.name}</p>
                  <p className="text-xs text-slate-400">{p.sku}</p>
                </Td>
                <Td>{p.category?.name ?? "—"}</Td>
                <Td>{formatPaise(p.sellingPrice)}</Td>
                <Td>{formatPaise(p.purchasePrice)}</Td>
                <Td>
                  <Badge tone={statusTone(p.stockStatus ?? "healthy")}>
                    {fmtQty(p.currentStock ?? 0)} {p.unit?.shortName ?? ""}
                  </Badge>
                </Td>
                <Td>{fmtQty(p.minimumStock)}</Td>
                <Td>
                  <Badge tone={p.active ? "green" : "gray"}>{p.active ? "Active" : "Inactive"}</Badge>
                </Td>
                <Td>
                  <div className="flex items-center gap-1">
                    <Link to={`/products/${p.id}/edit`}>
                      <Button variant="ghost" size="sm">
                        Edit
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={p.active ? "text-amber-600 hover:bg-amber-50" : "text-emerald-600 hover:bg-emerald-50"}
                      loading={activate.isPending}
                      onClick={() => activate.mutate({ id: p.id, active: !p.active })}
                    >
                      {p.active ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
          <Pagination page={data.pagination.page} pages={data.pagination.pages} onPage={setPage} />
        </>
      )}

      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import products from CSV"
        wide
        footer={
          <>
            <Button variant="secondary" onClick={() => setImportOpen(false)}>
              Close
            </Button>
            <Button
              loading={importCsv.isPending}
              disabled={csvRows.length === 0}
              onClick={() => {
                setImportError(null);
                setImportResult(null);
                importCsv.mutate({ rows: csvRows });
              }}
            >
              Import {csvRows.length} rows
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            Paste one product per line with comma-separated columns:
          </p>
          <pre className="overflow-x-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
            {`name,sku,barcode,sellingPrice,purchasePrice,minimumStock\nNirma Washing Powder,NRM-1KG,8901234567890,89,72,10`}
          </pre>
          <Input
            label="CSV rows"
            value={importText}
            placeholder="name,sku,barcode,sellingPrice,purchasePrice,minimumStock"
            onChange={(e) => setImportText(e.target.value)}
          />
          {importError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {importError}
            </p>
          )}
          {importResult && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{importResult}</p>
          )}
        </div>
      </Modal>
    </div>
  );
}