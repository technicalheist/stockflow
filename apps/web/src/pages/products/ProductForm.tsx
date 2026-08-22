import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button, Card, ErrorState, Input, LoadingState, Select } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../../lib/query";
import { ApiError } from "../../lib/api";
import type { Brand, Category, Data, Product, TaxRate, Unit } from "../../types";

const productFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(300),
  sku: z.string().trim().min(1, "SKU is required").max(100),
  barcode: z.string().trim().max(100).optional().or(z.literal("")),
  categoryId: z.string().optional().or(z.literal("")),
  brandId: z.string().optional().or(z.literal("")),
  unitId: z.string().min(1, "Unit is required"),
  purchasePrice: z.coerce.number().min(0, "Must be 0 or more"),
  sellingPrice: z.coerce.number().min(0, "Must be 0 or more"),
  mrp: z.coerce.number().min(0, "Must be 0 or more"),
  taxRateId: z.string().optional().or(z.literal("")),
  hsnCode: z.string().trim().max(20).optional().or(z.literal("")),
  minimumStock: z.coerce.number().min(0, "Must be 0 or more"),
  openingStock: z.coerce.number().min(0, "Must be 0 or more"),
  description: z.string().trim().max(2000).optional().or(z.literal("")),
  active: z.boolean()
});

type ProductFormValues = z.infer<typeof productFormSchema>;

type ProductPayload = Omit<ProductFormValues, "categoryId" | "brandId" | "taxRateId" | "openingStock"> & {
  categoryId: string | null;
  brandId: string | null;
  taxRateId: string | null;
  openingStock?: number;
};

export default function ProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const categories = useApiQuery<Data<Category[]>>(["catalog-categories"], "/catalog/categories");
  const brands = useApiQuery<Data<Brand[]>>(["catalog-brands"], "/catalog/brands");
  const units = useApiQuery<Data<Unit[]>>(["catalog-units"], "/catalog/units");
  const taxRates = useApiQuery<Data<TaxRate[]>>(["catalog-tax-rates"], "/catalog/tax-rates");
  const product = useApiQuery<Data<Product>>(["product", id ?? ""], `/catalog/products/${id}`, { enabled: isEdit });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      name: "",
      sku: "",
      barcode: "",
      categoryId: "",
      brandId: "",
      unitId: "",
      purchasePrice: 0,
      sellingPrice: 0,
      mrp: 0,
      taxRateId: "",
      hsnCode: "",
      minimumStock: 0,
      openingStock: 0,
      description: "",
      active: true
    }
  });

  useEffect(() => {
    if (isEdit && product.data) {
      const p = product.data.data;
      reset({
        name: p.name,
        sku: p.sku,
        barcode: p.barcode ?? "",
        categoryId: p.categoryId ?? "",
        brandId: p.brandId ?? "",
        unitId: p.unitId ?? "",
        purchasePrice: p.purchasePrice / 100,
        sellingPrice: p.sellingPrice / 100,
        mrp: p.mrp / 100,
        taxRateId: p.taxRateId ?? "",
        hsnCode: p.hsnCode ?? "",
        minimumStock: p.minimumStock / 10000,
        openingStock: 0,
        description: p.description ?? "",
        active: p.active
      });
    }
  }, [isEdit, product.data, reset]);

  const save = useApiMutation<Data<Product>, ProductPayload>(
    isEdit ? `/catalog/products/${id}` : "/catalog/products",
    isEdit ? "patch" : "post",
    {
      onSuccess: () => {
        invalidate(["products"]);
        invalidate(["catalog"]);
        invalidate(["dashboard"]);
        navigate("/products");
      },
      onError: (err) => setSubmitError(err instanceof ApiError ? err.message : "Failed to save product")
    }
  );

  function onSubmit(values: ProductFormValues) {
    setSubmitError(null);
    save.mutate({
      name: values.name,
      sku: values.sku,
      barcode: values.barcode,
      categoryId: values.categoryId || null,
      brandId: values.brandId || null,
      unitId: values.unitId,
      purchasePrice: Math.round(values.purchasePrice * 100),
      sellingPrice: Math.round(values.sellingPrice * 100),
      mrp: Math.round(values.mrp * 100),
      taxRateId: values.taxRateId || null,
      hsnCode: values.hsnCode,
      minimumStock: values.minimumStock,
      openingStock: isEdit ? undefined : values.openingStock,
      description: values.description,
      active: values.active
    });
  }

  if (isEdit && product.isLoading) return <LoadingState label="Loading product…" />;
  if (isEdit && product.error) return <ErrorState message={product.error.message} onRetry={() => void product.refetch()} />;

  return (
    <div>
      <div className="mb-6">
        <Link to="/products" className="text-sm font-medium text-blue-600 hover:text-blue-700">
          ← Products
        </Link>
        <h1 className="mt-1 text-xl font-bold text-slate-900">{isEdit ? "Edit Product" : "Add Product"}</h1>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-3xl">
        <Card title="Basic details">
          <div className="flex flex-col gap-4">
            <Input label="Product name" placeholder="e.g. Nirma Washing Powder 1kg" error={errors.name?.message} {...register("name")} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="SKU" placeholder="e.g. NRM-1KG" error={errors.sku?.message} {...register("sku")} />
              <Input label="Barcode" placeholder="Optional" error={errors.barcode?.message} {...register("barcode")} />
              <Select label="Category" error={errors.categoryId?.message} {...register("categoryId")}>
                <option value="">No category</option>
                {categories.data?.data.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Select label="Brand" error={errors.brandId?.message} {...register("brandId")}>
                <option value="">No brand</option>
                {brands.data?.data.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
              <Select label="Unit" error={errors.unitId?.message} {...register("unitId")}>
                <option value="">Select a unit</option>
                {units.data?.data.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.shortName})
                  </option>
                ))}
              </Select>
              <Select label="GST rate" error={errors.taxRateId?.message} {...register("taxRateId")}>
                <option value="">No tax</option>
                {taxRates.data?.data.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.rate}%)
                  </option>
                ))}
              </Select>
              <Input label="HSN / SAC code" placeholder="e.g. 3402" error={errors.hsnCode?.message} {...register("hsnCode")} />
            </div>
            <Input label="Description" placeholder="Optional product description" error={errors.description?.message} {...register("description")} />
          </div>
        </Card>

        <Card title="Pricing (₹)" className="mt-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Purchase price" type="number" step="0.01" min="0" error={errors.purchasePrice?.message} {...register("purchasePrice")} />
            <Input label="Selling price" type="number" step="0.01" min="0" error={errors.sellingPrice?.message} {...register("sellingPrice")} />
            <Input label="MRP" type="number" step="0.01" min="0" error={errors.mrp?.message} {...register("mrp")} />
          </div>
        </Card>

        <Card title="Stock" className="mt-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Minimum stock" type="number" step="0.01" min="0" hint="Low-stock alerts trigger at this level" error={errors.minimumStock?.message} {...register("minimumStock")} />
            <Input
              label="Opening stock"
              type="number"
              step="0.01"
              min="0"
              hint={isEdit ? "Opening stock is only set when creating" : "Initial stock added to the default location"}
              disabled={isEdit}
              error={errors.openingStock?.message}
              {...register("openingStock")}
            />
          </div>
          <label className="mt-4 flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" {...register("active")} />
            Product is active (visible in billing)
          </label>
        </Card>

        {submitError && (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {submitError}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Link to="/products">
            <Button variant="secondary" type="button">
              Cancel
            </Button>
          </Link>
          <Button type="submit" loading={isSubmitting || save.isPending}>
            {isEdit ? "Save changes" : "Create product"}
          </Button>
        </div>
      </form>
    </div>
  );
}