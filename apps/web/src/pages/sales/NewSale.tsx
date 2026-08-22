import { useMemo, useState } from "react";
import { Button, Card, EmptyState, ErrorState, Input, LoadingState, Select } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../../lib/query";
import { formatPaise, parseDecimalQty, qs } from "../../lib/utils";
import { ApiError } from "../../lib/api";
import { IconSearch } from "../../components/Icons";
import { CartLineCard, documentTotals, ProductResultCard, SaleSuccessModal, TotalsCard, type CartLine } from "../../components/billing";
import type { BusinessSettings, Customer, Data, Location, Paginated, Product, Sale } from "../../types";

interface SalePayload {
  customerId: string | null;
  locationId: string;
  lines: Array<{ productId: string; quantity: number; discountPaise: number }>;
  discountPaise: number;
  notes?: string;
  payments?: Array<{ method: string; amountPaise: number }>;
}

export default function NewSale() {
  const invalidate = useInvalidate();
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [locationId, setLocationId] = useState("");
  const [discount, setDiscount] = useState("");
  const [notes, setNotes] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [payAmount, setPayAmount] = useState("");
  const [successSale, setSuccessSale] = useState<Sale | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const customers = useApiQuery<Paginated<Customer>>(["customers", "all"], "/contacts/customers?pageSize=100");
  const locations = useApiQuery<Data<Location[]>>(["locations"], "/business/locations");
  const settings = useApiQuery<Data<BusinessSettings>>(["business-settings"], "/business/settings");
  const products = useApiQuery<Paginated<Product>>(
    ["catalog", "products", "search", search],
    `/catalog/products${qs({ search: search || undefined, status: "active", pageSize: 20 })}`,
    { enabled: search.length > 0 }
  );

  const defaultLocation = locations.data?.data.find((l) => l.isDefault);
  const chosenLocationId = locationId || defaultLocation?.id || "";
  const inclusive = settings.data?.data.taxInclusivePricing ?? true;
  const docDiscountPaise = Math.max(0, Math.round(parseDecimalQty(discount) * 100));
  const totals = useMemo(() => documentTotals(cart, docDiscountPaise, inclusive), [cart, docDiscountPaise, inclusive]);
  const paid = Math.max(0, Math.round(parseDecimalQty(payAmount) * 100));
  const balanceDue = Math.max(0, totals.total - paid);

  function addToCart(product: Product) {
    setCart((prev) => {
      const existing = prev.find((l) => l.productId === product.id);
      if (existing) {
        return prev.map((l) => (l.productId === product.id ? { ...l, qty: l.qty + 1 } : l));
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          sku: product.sku,
          unit: product.unit?.name ?? "",
          sellingPrice: product.sellingPrice,
          taxRatePercent: product.taxRate?.rate ?? 0,
          stock: product.currentStock ?? 0,
          qty: 1,
          discountPaise: 0
        }
      ];
    });
  }

  function updateLine(productId: string, patch: Partial<CartLine>) {
    setCart((prev) => prev.map((l) => (l.productId === productId ? { ...l, ...patch } : l)));
  }

  function removeLine(productId: string) {
    setCart((prev) => prev.filter((l) => l.productId !== productId));
  }

  const completeSale = useApiMutation<Data<Sale>, SalePayload>("/sales", "post", {
    onSuccess: (res) => {
      setSuccessSale(res.data);
      invalidate(["dashboard"]);
      invalidate(["sales"]);
      invalidate(["inventory-stock"]);
      invalidate(["inventory-movements"]);
      invalidate(["notifications"]);
    },
    onError: (err) => setSubmitError(err instanceof ApiError ? err.message : "Failed to complete sale")
  });

  function submit() {
    setSubmitError(null);
    if (cart.length === 0) {
      setSubmitError("Add at least one product to the cart");
      return;
    }
    if (!chosenLocationId) {
      setSubmitError("No location configured. Create one in Settings first.");
      return;
    }
    const payload: SalePayload = {
      customerId: customerId || null,
      locationId: chosenLocationId,
      lines: cart.map((l) => ({ productId: l.productId, quantity: l.qty, discountPaise: l.discountPaise })),
      discountPaise: docDiscountPaise,
      notes: notes || undefined,
      payments: paid > 0 ? [{ method: payMethod, amountPaise: paid }] : undefined
    };
    completeSale.mutate(payload);
  }

  function resetAll() {
    setCart([]);
    setSearch("");
    setDiscount("");
    setNotes("");
    setPayAmount("");
    setPayMethod("cash");
    setSuccessSale(null);
    setSubmitError(null);
  }

  const results = products.data?.data ?? [];
  const firstResult = results[0];

  function handleSearchKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      if (firstResult) addToCart(firstResult);
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-900">New Sale</h1>
        <p className="mt-1 text-sm text-slate-500">
          Search a product, press Enter to add it. Complete the sale to generate the invoice.
        </p>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_440px]">
        <div className="space-y-4">
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              <IconSearch />
            </span>
            <Input
              placeholder="Search product by name, SKU or barcode (Enter to add first result)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={handleSearchKey}
              className="pl-10"
              autoFocus
            />
          </div>

          {search.length === 0 ? (
            <EmptyState
              title="Start typing to search products"
              description="Results appear here as you type. Press Enter to add the first match to the cart."
            />
          ) : products.isLoading ? (
            <LoadingState label="Searching…" />
          ) : products.error ? (
            <ErrorState message={products.error.message} onRetry={() => void products.refetch()} />
          ) : results.length === 0 ? (
            <EmptyState title="No products found" description="Try a different search term." />
          ) : (
            <div className="space-y-2">
              {results.map((p) => (
                <ProductResultCard key={p.id} product={p} onAdd={addToCart} />
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Card title={`Cart (${cart.length} items)`}>
            {cart.length === 0 ? (
              <EmptyState title="Cart is empty" description="Add products from the search results." />
            ) : (
              <div className="space-y-3">
                {cart.map((line) => (
                  <CartLineCard key={line.productId} line={line} inclusive={inclusive} onChange={updateLine} onRemove={removeLine} />
                ))}
              </div>
            )}
          </Card>

          <Card title="Details">
            <div className="flex flex-col gap-4">
              <Select label="Customer" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Walk-in customer</option>
                {customers.data?.data.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              {locations.data && locations.data.data.length > 1 && (
                <Select label="Location" value={chosenLocationId} onChange={(e) => setLocationId(e.target.value)}>
                  {locations.data.data.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </Select>
              )}
              <Input
                label="Discount (₹)"
                value={discount}
                placeholder="0.00"
                inputMode="decimal"
                onChange={(e) => setDiscount(e.target.value)}
              />
              <Input label="Notes" value={notes} placeholder="Optional note for this invoice" onChange={(e) => setNotes(e.target.value)} />
            </div>
          </Card>

          <Card title="Payment">
            <div className="flex flex-col gap-4">
              <Select label="Payment method" value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                {["cash", "card", "upi", "credit", "bank_transfer"].map((m) => (
                  <option key={m} value={m}>
                    {m.charAt(0).toUpperCase() + m.slice(1).replace("_", " ")}
                  </option>
                ))}
              </Select>
              <Input
                label="Amount paid (₹)"
                value={payAmount}
                placeholder={String((totals.total / 100).toFixed(2))}
                inputMode="decimal"
                hint="Leave empty for a fully credit sale"
                onChange={(e) => setPayAmount(e.target.value)}
              />
              <TotalsCard subtotal={totals.subtotal} tax={totals.tax} total={totals.total} paid={paid} due={balanceDue} />
              {submitError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                  {submitError}
                </p>
              )}
              <Button size="lg" loading={completeSale.isPending} onClick={submit} className="w-full" disabled={cart.length === 0}>
                Complete sale
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <SaleSuccessModal sale={successSale} onClose={() => setSuccessSale(null)} onReset={resetAll} />
    </div>
  );
}