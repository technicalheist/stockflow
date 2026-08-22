import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { ReactNode } from "react";
import type { FieldError } from "react-hook-form";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Select,
  Table,
  Td
} from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../lib/query";
import { ApiError } from "../lib/api";
import { Tabs } from "../components/common";
import { IconPlus } from "../components/Icons";
import type { Brand, Category, Data, TaxRate, Unit } from "../types";

type AnyRow = Record<string, unknown> & { id: string };

interface FieldConfig {
  name: string;
  label: string;
  type?: "text" | "number" | "select" | "checkbox";
  options?: Array<{ value: string; label: string }>;
  required?: boolean;
}

interface EntityConfig {
  key: string;
  path: string;
  title: string;
  description: string;
  defaults?: Record<string, unknown>;
  fields: FieldConfig[];
  buildSchema: () => z.ZodTypeAny;
  columns: Array<{ label: string; render: (row: AnyRow) => ReactNode }>;
}

const entityConfigs: Record<string, EntityConfig> = {
  categories: {
    key: "categories",
    path: "/catalog/categories",
    title: "Categories",
    description: "Group products into categories.",
    fields: [{ name: "name", label: "Category name", required: true }],
    buildSchema: () => z.object({ name: z.string().trim().min(1, "Name is required") }),
    columns: [
      { label: "Category", render: (r) => <span className="font-medium text-slate-800">{String(r.name)}</span> },
      { label: "Products", render: (r) => <Td>{String((r._count as { products?: number } | undefined)?.products ?? 0)}</Td> }
    ]
  },
  brands: {
    key: "brands",
    path: "/catalog/brands",
    title: "Brands",
    description: "Manage product brands.",
    fields: [{ name: "name", label: "Brand name", required: true }],
    buildSchema: () => z.object({ name: z.string().trim().min(1, "Name is required") }),
    columns: [
      { label: "Brand", render: (r) => <span className="font-medium text-slate-800">{String(r.name)}</span> },
      { label: "Products", render: (r) => <Td>{String((r._count as { products?: number } | undefined)?.products ?? 0)}</Td> }
    ]
  },
  units: {
    key: "units",
    path: "/catalog/units",
    title: "Units",
    description: "Measurement units used on products.",
    fields: [
      { name: "name", label: "Unit name", required: true },
      { name: "shortName", label: "Short name", required: true }
    ],
    buildSchema: () =>
      z.object({
        name: z.string().trim().min(1, "Name is required"),
        shortName: z.string().trim().min(1, "Short name is required")
      }),
    columns: [
      { label: "Unit", render: (r) => <span className="font-medium text-slate-800">{String(r.name)}</span> },
      { label: "Short name", render: (r) => <Badge tone="gray">{String(r.shortName)}</Badge> }
    ]
  },
  taxRates: {
    key: "tax-rates",
    path: "/catalog/tax-rates",
    defaults: { name: "", rate: "", type: "cgst_sgst", isDefault: false },
    title: "Tax Rates",
    description: "GST slabs applied to products and documents.",
    fields: [
      { name: "name", label: "Rate name", required: true },
      { name: "rate", label: "Rate (%)", type: "number", required: true },
      {
        name: "type",
        label: "Type",
        type: "select",
        options: [
          { value: "cgst_sgst", label: "CGST + SGST" },
          { value: "igst", label: "IGST" },
          { value: "none", label: "None" }
        ]
      },
      { name: "isDefault", label: "Default rate", type: "checkbox" }
    ],
    buildSchema: () =>
      z.object({
        name: z.string().trim().min(1, "Name is required"),
        rate: z.coerce.number().min(0, "Rate must be 0-100").max(100, "Rate must be 0-100"),
        type: z.enum(["cgst_sgst", "igst", "none"]),
        isDefault: z.boolean()
      }),
    columns: [
      { label: "Rate", render: (r) => <span className="font-medium text-slate-800">{String(r.name)}</span> },
      { label: "Value", render: (r) => <Badge tone="blue">{String(r.rate)}%</Badge> },
      {
        label: "Type",
        render: (r) => <Td className="capitalize">{String(r.type).replace("_", " + ")}</Td>
      },
      {
        label: "Default",
        render: (r) => (r.isDefault ? <Badge tone="green">Default</Badge> : <Td>—</Td>)
      }
    ]
  }
};

type FormValues = Record<string, unknown>;

function MasterEntity({ tab }: { tab: string }) {
  const config = entityConfigs[tab]!;
  const invalidate = useInvalidate();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AnyRow | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AnyRow | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const schema = config.buildSchema();
  type Values = z.infer<typeof schema>;
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {} as Values
  });

  const rows = useApiQuery<Data<AnyRow[]>>([config.key], config.path);

  const save = useApiMutation<Data<AnyRow>, FormValues>(
    editing ? `${config.path}/${editing.id}` : config.path,
    editing ? "patch" : "post",
    {
      onSuccess: () => {
        invalidate([config.key]);
        invalidate(["products"]);
        invalidate(["catalog-brands"]);
        invalidate(["catalog-categories"]);
        invalidate(["catalog-units"]);
        invalidate(["catalog-tax-rates"]);
        invalidate(["tax-rates"]);
        setOpen(false);
        setEditing(null);
        setModalError(null);
      },
      onError: (err) => setModalError(err instanceof ApiError ? err.message : "Failed to save")
    }
  );

  const remove = useApiMutation<{ data: { deleted: boolean } }, { reason?: string }>(
    `${config.path}/${confirmDelete?.id ?? ""}`,
    "delete",
    {
      onSuccess: () => {
        invalidate([config.key]);
        invalidate(["products"]);
        setConfirmDelete(null);
        setDeleteError(null);
      },
      onError: (err) => setDeleteError(err instanceof ApiError ? err.message : "Failed to delete")
    }
  );

  function openCreate() {
    setEditing(null);
    setModalError(null);
    const defaults: FormValues = {};
    for (const f of config.fields) {
      defaults[f.name] = (config as { defaults?: FormValues }).defaults?.[f.name] ?? (f.type === "checkbox" ? false : f.type === "number" ? "" : "");
    }
    reset(defaults as Values);
    setOpen(true);
  }

  function openEdit(row: AnyRow) {
    setEditing(row);
    setModalError(null);
    const values: FormValues = {};
    for (const f of config.fields) {
      values[f.name] = (row as Record<string, unknown>)[f.name] ?? "";
    }
    reset(values as Values);
    setOpen(true);
  }

  const isTax = tab === "taxRates";

  return (
    <div>
      <div className="mb-4 flex justify-end">
        <Button size="sm" onClick={openCreate}>
          <IconPlus /> Add {isTax ? "Tax Rate" : "Item"}
        </Button>
      </div>

      {rows.isLoading ? (
        <LoadingState label="Loading…" />
      ) : rows.error ? (
        <ErrorState message={rows.error.message} onRetry={() => void rows.refetch()} />
      ) : !rows.data || rows.data.data.length === 0 ? (
        <EmptyState title={`No ${config.title.toLowerCase()} yet`} description={config.description} />
      ) : (
        <Table headers={[...config.columns.map((c) => c.label), "Actions"]}>
          {rows.data.data.map((row) => (
            <tr key={row.id}>
              {config.columns.map((col, i) => (
                <Td key={i}>{col.render(row)}</Td>
              ))}
              <Td>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(row)}>
                    Edit
                  </Button>
                  <Button variant="ghost" size="sm" className="text-red-600" onClick={() => { setConfirmDelete(row); setDeleteError(null); }}>
                    Delete
                  </Button>
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`${editing ? "Edit" : "Add"} ${isTax ? "Tax Rate" : "Item"}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              loading={save.isPending}
              onClick={() => void handleSubmit((v) => save.mutate(v as FormValues))()}
            >
              Save
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {modalError && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
              {modalError}
            </p>
          )}
          {config.fields.map((field) => {
            const error = (errors as Record<string, FieldError | undefined>)[field.name];
            const common = {
              label: field.label,
              error: error?.message
            };
            if (field.type === "select") {
              return (
                <Select key={field.name} {...common} defaultValue={""} {...register(field.name)}>
                  <option value="">Select…</option>
                  {(field.options ?? []).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              );
            }
            if (field.type === "checkbox") {
              return (
                <label key={field.name} className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" className="h-4 w-4 rounded border-slate-300" {...register(field.name)} />
                  {field.label}
                </label>
              );
            }
            if (field.type === "number") {
              return <Input key={field.name} type="number" step="0.01" {...common} {...register(field.name)} />;
            }
            return <Input key={field.name} {...common} {...register(field.name)} />;
          })}
        </div>
      </Modal>

      <Modal
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        title={`Delete ${isTax ? "tax rate" : "item"}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(null)}>Cancel</Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => remove.mutate({})}
            >
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Delete <span className="font-semibold text-slate-900">{String(confirmDelete?.name ?? "")}</span>? This
          cannot be undone. Items still referenced by products cannot be deleted.
        </p>
        {deleteError && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {deleteError}
          </p>
        )}
      </Modal>
    </div>
  );
}

export default function MasterData() {
  const [tab, setTab] = useState("categories");

  return (
    <div>
      <PageHeader
        title="Master Data"
        description="Manage categories, brands, units and tax rates used across the catalog."
      />
      <Tabs
        tabs={[
          { key: "categories", label: "Categories" },
          { key: "brands", label: "Brands" },
          { key: "units", label: "Units" },
          { key: "taxRates", label: "Tax Rates" }
        ]}
        active={tab}
        onChange={setTab}
      />
      <MasterEntity tab={tab} />
    </div>
  );
}