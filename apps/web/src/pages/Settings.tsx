import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Badge, Button, Card, EmptyState, ErrorState, Input, LoadingState, Modal, PageHeader, Select, Table, Td } from "@stockflow/ui";
import { EMAIL_FEATURE_KEYS, FEATURE_KEYS } from "@stockflow/shared";
import { useApiMutation, useApiQuery, useInvalidate } from "../lib/query";
import { useAuth } from "../lib/auth";
import { formatPaise } from "../lib/utils";
import { ApiError, api } from "../lib/api";
import { Tabs } from "../components/common";
import { IconPlus } from "../components/Icons";
import type { Business, BusinessSettings, Data, InvoiceSeries, Location } from "../types";

const businessSchema = z.object({
  name: z.string().trim().min(1, "Business name is required"),
  address: z.string().trim().max(500).optional().or(z.literal("")),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  gstin: z.string().trim().max(20).optional().or(z.literal(""))
});

const settingsSchema = z.object({
  invoicePrefix: z.string().trim().max(20),
  invoiceFooter: z.string().trim().max(500).optional().or(z.literal("")),
  invoiceTerms: z.string().trim().max(1000).optional().or(z.literal("")),
  defaultMinimumStock: z.coerce.number().min(0),
  allowNegativeStock: z.boolean(),
  taxInclusivePricing: z.boolean()
});

const locationSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  type: z.enum(["store", "warehouse"]),
  address: z.string().trim().max(500).optional().or(z.literal("")),
  isDefault: z.boolean()
});

type BusinessForm = z.infer<typeof businessSchema>;
type SettingsForm = z.infer<typeof settingsSchema>;
type LocationForm = z.infer<typeof locationSchema>;

export default function Settings() {
  const invalidate = useInvalidate();
  const [tab, setTab] = useState("business");
  const [locOpen, setLocOpen] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [seriesOpen, setSeriesOpen] = useState(false);
  const [editingSeries, setEditingSeries] = useState<InvoiceSeries | null>(null);
  const [seriesError, setSeriesError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const business = useApiQuery<Data<Business>>(["business"], "/business");
  const settings = useApiQuery<Data<BusinessSettings>>(["business-settings"], "/business/settings");
  const locations = useApiQuery<Data<Location[]>>(["locations"], "/business/locations");

  const saveBusiness = useApiMutation<Data<Business>, BusinessForm>("/business", "patch", {
    onSuccess: () => {
      invalidate(["business"]);
      invalidate(["auth"]);
      setSaveError(null);
    },
    onError: (err) => setSaveError(err instanceof ApiError ? err.message : "Failed to save business")
  });

  const saveSettings = useApiMutation<Data<BusinessSettings>, SettingsForm>("/business/settings", "patch", {
    onSuccess: () => {
      invalidate(["business-settings"]);
      setSaveError(null);
    },
    onError: (err) => setSaveError(err instanceof ApiError ? err.message : "Failed to save settings")
  });

  const createLocation = useApiMutation<Data<Location>, LocationForm>("/business/locations", "post", {
    onSuccess: () => {
      invalidate(["locations"]);
      invalidate(["business"]);
      setLocOpen(false);
      setLocError(null);
    },
    onError: (err) => setLocError(err instanceof ApiError ? err.message : "Failed to create location")
  });

  const updateLocation = useApiMutation<Data<Location>, LocationForm & { active?: boolean }>(
    editingLocation ? `/business/locations/${editingLocation.id}` : "/business/locations",
    editingLocation ? "patch" : "post",
    {
      onSuccess: () => {
        invalidate(["locations"]);
        invalidate(["business"]);
        setLocOpen(false);
        setEditingLocation(null);
        setLocError(null);
      },
      onError: (err) => setLocError(err instanceof ApiError ? err.message : "Failed to save location")
    }
  );

  async function toggleLocationActive(l: Location) {
    try {
      await api.patch(`/business/locations/${l.id}`, { active: l.active !== false ? false : true });
      invalidate(["locations"]);
      invalidate(["business"]);
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : "Failed to update location");
    }
  }

  const saveSeries = useApiMutation<
    Data<InvoiceSeries>,
    { name?: string; prefix?: string; padding?: number; active?: boolean }
  >(editingSeries ? `/business/invoice-series/${editingSeries.id}` : "/business/invoice-series", editingSeries ? "patch" : "post", {
    onSuccess: () => {
      invalidate(["business-settings"]);
      setSeriesOpen(false);
      setEditingSeries(null);
      setSeriesError(null);
    },
    onError: (err) => setSeriesError(err instanceof ApiError ? err.message : "Failed to save invoice series")
  });

  return (
    <div>
      <PageHeader title="Settings" description="Business profile, invoice defaults, locations and more." />

      <Tabs
        tabs={[
          { key: "business", label: "Business" },
          { key: "invoice", label: "Invoice" },
          { key: "locations", label: "Locations" },
          { key: "features", label: "Features" },
          { key: "email", label: "Email notifications" },
          { key: "export", label: "Export data" }
        ]}
        active={tab}
        onChange={setTab}
      />

      {saveError && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {saveError}
        </p>
      )}

      {tab === "business" && (
        <BusinessProfileForm
          data={business.data?.data}
          loading={business.isLoading}
          error={business.error}
          onRetry={() => void business.refetch()}
          submitting={saveBusiness.isPending}
          onSave={(values) => saveBusiness.mutate(values)}
        />
      )}

      {tab === "invoice" && (
        <InvoiceSettingsForm
          data={settings.data?.data}
          loading={settings.isLoading}
          error={settings.error}
          onRetry={() => void settings.refetch()}
          submitting={saveSettings.isPending}
          onSave={(values) => saveSettings.mutate(values)}
        />
      )}

      {tab === "locations" && (
        <div>
          {locations.isLoading ? (
            <LoadingState label="Loading locations…" />
          ) : locations.error ? (
            <ErrorState message={locations.error.message} onRetry={() => void locations.refetch()} />
          ) : (
            <>
              <div className="mb-4 flex justify-end">
                <Button size="sm" onClick={() => { setLocOpen(true); setLocError(null); }}>
                  <IconPlus /> Add Location
                </Button>
              </div>
              {!locations.data || locations.data.data.length === 0 ? (
                <EmptyState title="No locations" description="Create a store or warehouse." />
              ) : (
                <Table headers={["Name", "Type", "Address", "Default", "Stock value", "Status", "Actions"]}>
                  {locations.data.data.map((l) => (
                    <tr key={l.id}>
                      <Td className="font-medium text-slate-800">{l.name}</Td>
                      <Td className="capitalize">{l.type}</Td>
                      <Td>{l.address ?? "—"}</Td>
                      <Td>{l.isDefault ? "Default" : "—"}</Td>
                      <Td>{formatPaise(l.stockValue ?? 0)}</Td>
                      <Td>
                        <Badge tone={l.active === false ? "gray" : "green"}>{l.active === false ? "Inactive" : "Active"}</Badge>
                      </Td>
                      <Td>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingLocation(l);
                              setLocError(null);
                              setLocOpen(true);
                            }}
                          >
                            Edit
                          </Button>
                          {!l.isDefault && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className={l.active === false ? "text-emerald-600" : "text-red-600"}
                              onClick={() => void toggleLocationActive(l)}
                            >
                              {l.active === false ? "Activate" : "Deactivate"}
                            </Button>
                          )}
                        </div>
                      </Td>
                    </tr>
                  ))}
                </Table>
              )}
              <LocationModal
                open={locOpen}
                editing={editingLocation}
                submitting={updateLocation.isPending}
                error={locError}
                onClose={() => { setLocOpen(false); setEditingLocation(null); }}
                onConfirm={(values) =>
                  editingLocation
                    ? updateLocation.mutate(values)
                    : createLocation.mutate(values)
                }
              />
            </>
          )}
        </div>
      )}

      {tab === "invoice" && settings.data && (
        <>
          <InvoiceSeriesTable
            series={settings.data.data.invoiceSeries ?? []}
            onEdit={(series) => {
              setEditingSeries(series);
              setSeriesError(null);
              setSeriesOpen(true);
            }}
            onToggle={(series) =>
              saveSeries.mutate({ active: series.active !== false ? false : true })
            }
          />
          <div className="mt-4 flex justify-end">
            <Button size="sm" onClick={() => { setEditingSeries(null); setSeriesError(null); setSeriesOpen(true); }}>
              <IconPlus /> New Series
            </Button>
          </div>
          <SeriesModal
            open={seriesOpen}
            editing={editingSeries}
            submitting={saveSeries.isPending}
            error={seriesError}
            onClose={() => { setSeriesOpen(false); setEditingSeries(null); }}
            onConfirm={(values) => saveSeries.mutate(values)}
          />
        </>
      )}

      {tab === "features" && <FeaturesPanel />}

      {tab === "email" && <EmailNotificationsPanel />}

      {tab === "export" && <ExportPanel />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Features (feature flags) + public registration toggle
// ---------------------------------------------------------------------------

const FEATURE_LABELS: Record<string, string> = {
  products: "Products",
  sales: "Sales & billing",
  purchases: "Purchases",
  returns: "Returns",
  inventory: "Inventory",
  customers: "Customers",
  suppliers: "Suppliers",
  reports: "Reports",
  users: "Users",
  roles: "Roles & permissions",
  audit: "Audit history",
  master_data: "Master data (categories, brands, units, tax)",
  notifications: "Notifications",
  exports: "Data export",
  email_notifications: "Email notifications"
};

function FeaturesPanel() {
  const invalidate = useInvalidate();
  const [error, setError] = useState<string | null>(null);
  const flags = useApiQuery<Data<Array<{ key: string; enabled: boolean }>>>(["features"], "/business/features");
  const system = useApiQuery<Data<{ publicRegistration: boolean }>>(["system-settings"], "/business/system-settings");

  const enabledMap = new Map((flags.data?.data ?? []).map((f) => [f.key, f.enabled]));

  async function toggleFlag(key: string, enabled: boolean) {
    try {
      await api.patch(`/business/features/${key}`, { enabled });
      invalidate(["features"]);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update feature");
    }
  }

  async function toggleRegistration(value: boolean) {
    try {
      await api.patch("/business/system-settings", { publicRegistration: value });
      invalidate(["system-settings"]);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update setting");
    }
  }

  if (flags.isLoading || system.isLoading) return <LoadingState label="Loading features…" />;
  if (flags.error || system.error) {
    return <ErrorState message="Failed to load features" onRetry={() => { void flags.refetch(); void system.refetch(); }} />;
  }

  return (
    <div className="space-y-5">
      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>
      )}

      <Card title="Public registration">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-slate-800">Allow new accounts to register</p>
            <p className="mt-0.5 text-xs text-slate-500">
              When disabled, the create-account page stops accepting new registrations.
            </p>
          </div>
          <button
            role="switch"
            aria-checked={system.data?.data.publicRegistration !== false}
            onClick={() => void toggleRegistration(system.data?.data.publicRegistration === false)}
            className={`relative h-6 w-11 rounded-full transition-colors ${system.data?.data.publicRegistration !== false ? "bg-blue-600" : "bg-slate-300"}`}
          >
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${system.data?.data.publicRegistration !== false ? "left-[22px]" : "left-0.5"}`} />
          </button>
        </div>
      </Card>

      <Card title="Module features">
        <p className="mb-4 text-xs text-slate-500">
          Disabled modules are hidden from navigation and blocked by the API.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {FEATURE_KEYS.map((key) => {
            const enabled = enabledMap.get(key) ?? true;
            return (
              <div key={key} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5">
                <div>
                  <p className="text-sm font-medium text-slate-800">{FEATURE_LABELS[key] ?? key}</p>
                  <p className="text-[11px] text-slate-400">{key}</p>
                </div>
                <button
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => void toggleFlag(key, !enabled)}
                  className={`relative h-6 w-11 rounded-full transition-colors ${enabled ? "bg-blue-600" : "bg-slate-300"}`}
                >
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${enabled ? "left-[22px]" : "left-0.5"}`} />
                </button>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Email notifications
// ---------------------------------------------------------------------------

const EMAIL_FEATURE_LABELS: Record<string, string> = {
  low_stock: "Low stock alerts",
  out_of_stock: "Out of stock alerts",
  customer_due: "Customer payment due",
  supplier_due: "Supplier payment due",
  overdue_payment: "Overdue payments",
  sale_completed: "Sale completed",
  purchase_received: "Purchase received",
  stock_adjustment: "Stock adjustments",
  invoice_cancellation: "Invoice cancellations"
};

function EmailNotificationsPanel() {
  const invalidate = useInvalidate();
  const [error, setError] = useState<string | null>(null);
  const settings = useApiQuery<Data<Array<{ feature: string; enabled: boolean; email: string | null }>>>(
    ["email-notifications"],
    "/business/email-notifications"
  );

  const settingMap = new Map((settings.data?.data ?? []).map((s) => [s.feature, s]));

  async function save(feature: string, patch: { enabled?: boolean; email?: string }) {
    try {
      await api.patch(`/business/email-notifications/${feature}`, patch);
      invalidate(["email-notifications"]);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update email setting");
    }
  }

  if (settings.isLoading) return <LoadingState label="Loading email settings…" />;
  if (settings.error) return <ErrorState message="Failed to load email settings" onRetry={() => void settings.refetch()} />;

  return (
    <Card title="Email notifications">
      <p className="mb-4 text-xs text-slate-500">
        Choose which notifications are emailed. SMTP credentials are configured via environment variables
        (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM). Emails are skipped when SMTP is not configured.
      </p>
      {error && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>
      )}
      <div className="space-y-3">
        {EMAIL_FEATURE_KEYS.map((feature) => {
          const row = settingMap.get(feature);
          const enabled = row?.enabled ?? false;
          return (
            <div key={feature} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-slate-800">{EMAIL_FEATURE_LABELS[feature] ?? feature}</p>
                <p className="text-[11px] text-slate-400">{feature}</p>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="email"
                  placeholder="recipient email (default: business email)"
                  defaultValue={row?.email ?? ""}
                  className="w-64 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/60"
                  onBlur={(e) => {
                    if (e.target.value !== (row?.email ?? "")) void save(feature, { email: e.target.value });
                  }}
                />
                <button
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => void save(feature, { enabled: !enabled })}
                  className={`relative h-6 w-11 rounded-full transition-colors ${enabled ? "bg-blue-600" : "bg-slate-300"}`}
                >
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${enabled ? "left-[22px]" : "left-0.5"}`} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Data export
// ---------------------------------------------------------------------------

const EXPORT_SCOPES = [
  { key: "all", label: "Everything" },
  { key: "catalog", label: "Catalog (products, categories, brands, units, tax rates)" },
  { key: "contacts", label: "Customers & suppliers" },
  { key: "sales", label: "Sales & invoices" },
  { key: "purchases", label: "Purchases" },
  { key: "inventory", label: "Inventory (balances & movements)" }
];

type ExportFormat = "xlsx" | "csv" | "json";

const EXPORT_FORMATS: Array<{ key: ExportFormat; label: string; hint: string }> = [
  { key: "xlsx", label: "Excel (.xlsx)", hint: "Best for opening in Excel/Sheets" },
  { key: "csv", label: "CSV (.csv)", hint: "Comma-separated, opens in any spreadsheet" },
  { key: "json", label: "JSON (.json)", hint: "Raw structured data" }
];

const EXT: Record<ExportFormat, string> = { xlsx: "xlsx", csv: "csv", json: "json" };

function ExportPanel() {
  const { user } = useAuth();
  const [scope, setScope] = useState("all");
  const [format, setFormat] = useState<ExportFormat>("xlsx");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canExport = (user?.role?.permissions ?? []).some(
    (p: { permission: string }) => p.permission === "data:export"
  );

  async function download() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/business/export/${format}?scope=${scope}`, { credentials: "include" });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error?.message ?? "Export failed");
      }
      const contentType = res.headers.get("content-type") ?? "";
      if (format === "json" && !contentType.includes("application/json")) {
        const text = await res.text();
        throw new Error(`Unexpected response (${contentType || "no content type"}). If this persists, the server may need restarting.`);
      }
      if (format === "xlsx" && !contentType.includes("spreadsheetml")) {
        throw new Error("Unexpected response — expected an Excel file.");
      }
      if (format === "csv" && !contentType.includes("text/csv")) {
        throw new Error("Unexpected response — expected a CSV file.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `stockflow-export-${scope}-${new Date().toISOString().slice(0, 10)}.${EXT[format]}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice(`Export downloaded as ${EXT[format].toUpperCase()}. Sections are filtered by your permissions.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Export data">
      <p className="mb-4 text-xs text-slate-500">
        Export your business data as JSON. What you can export follows your permissions — employees without
        view access to a module cannot export it.
      </p>
      {error && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>
      )}
      {notice && (
        <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700" role="status">{notice}</p>
      )}
      {!canExport && (
        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700" role="alert">
          Your role does not have permission to export business data. Ask an administrator to grant the
          "Export business data" permission.
        </p>
      )}
      <div className="space-y-2">
        {EXPORT_SCOPES.map((s) => (
          <label key={s.key} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2.5 hover:bg-slate-50">
            <input
              type="radio"
              name="export-scope"
              value={s.key}
              checked={scope === s.key}
              onChange={() => setScope(s.key)}
              className="h-4 w-4 border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-slate-700">{s.label}</span>
          </label>
        ))}
      </div>
      <div className="mt-5">
        <p className="mb-2 text-sm font-medium text-slate-700">Format</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {EXPORT_FORMATS.map((f) => (
            <label
              key={f.key}
              className={`cursor-pointer rounded-lg border px-3 py-2.5 transition-colors ${
                format === f.key ? "border-blue-500 bg-blue-50" : "border-slate-200 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="export-format"
                value={f.key}
                checked={format === f.key}
                onChange={() => setFormat(f.key)}
                className="sr-only"
              />
              <span className="block text-sm font-medium text-slate-800">{f.label}</span>
              <span className="block text-[11px] text-slate-500">{f.hint}</span>
            </label>
          ))}
        </div>
        <div className="mt-4 flex justify-end">
          <Button onClick={() => void download()} loading={busy} disabled={!canExport}>
            Download export
          </Button>
        </div>
      </div>
    </Card>
  );
}

function BusinessProfileForm({
  data,
  loading,
  error,
  onRetry,
  submitting,
  onSave
}: {
  data: Business | undefined;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  submitting: boolean;
  onSave: (values: BusinessForm) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<BusinessForm>({
    resolver: zodResolver(businessSchema),
    defaultValues: { name: "", address: "", phone: "", email: "", gstin: "" }
  });

  useEffect(() => {
    if (data) {
      reset({
        name: data.name,
        address: data.address ?? "",
        phone: data.phone ?? "",
        email: data.email ?? "",
        gstin: data.gstin ?? ""
      });
    }
  }, [data, reset]);

  if (loading) return <LoadingState label="Loading business profile…" />;
  if (error) return <ErrorState message={error.message} onRetry={onRetry} />;
  if (!data) return null;

  return (
    <form onSubmit={handleSubmit(onSave)} noValidate className="max-w-2xl">
      <Card title="Business profile">
        <div className="flex flex-col gap-4">
          <Input label="Business name" error={errors.name?.message} {...register("name")} />
          <Input label="Address" error={errors.address?.message} {...register("address")} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Phone" error={errors.phone?.message} {...register("phone")} />
            <Input label="Email" type="email" error={errors.email?.message} {...register("email")} />
          </div>
          <Input label="GSTIN" error={errors.gstin?.message} {...register("gstin")} />
        </div>
        <div className="mt-5 flex justify-end">
          <Button type="submit" loading={submitting}>
            Save profile
          </Button>
        </div>
      </Card>
    </form>
  );
}

function InvoiceSettingsForm({
  data,
  loading,
  error,
  onRetry,
  submitting,
  onSave
}: {
  data: BusinessSettings | undefined;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  submitting: boolean;
  onSave: (values: SettingsForm) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<SettingsForm>({
    resolver: zodResolver(settingsSchema),
    defaultValues: {
      invoicePrefix: "INV",
      invoiceFooter: "",
      invoiceTerms: "",
      defaultMinimumStock: 0,
      allowNegativeStock: false,
      taxInclusivePricing: true
    }
  });

  useEffect(() => {
    if (data) {
      reset({
        invoicePrefix: data.invoicePrefix,
        invoiceFooter: data.invoiceFooter ?? "",
        invoiceTerms: data.invoiceTerms ?? "",
        defaultMinimumStock: data.defaultMinimumStock,
        allowNegativeStock: data.allowNegativeStock,
        taxInclusivePricing: data.taxInclusivePricing
      });
    }
  }, [data, reset]);

  if (loading) return <LoadingState label="Loading settings…" />;
  if (error) return <ErrorState message={error.message} onRetry={onRetry} />;
  if (!data) return null;

  return (
    <form onSubmit={handleSubmit(onSave)} noValidate className="max-w-2xl">
      <Card title="Invoice settings">
        <div className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Invoice prefix" placeholder="INV" error={errors.invoicePrefix?.message} {...register("invoicePrefix")} />
            <Input
              label="Default minimum stock"
              type="number"
              step="0.01"
              min="0"
              error={errors.defaultMinimumStock?.message}
              {...register("defaultMinimumStock")}
            />
          </div>
          <Input label="Invoice footer" placeholder="Thank you for your business!" error={errors.invoiceFooter?.message} {...register("invoiceFooter")} />
          <Input
            label="Terms and conditions"
            placeholder="Payment due in 15 days. Goods once sold cannot be returned."
            error={errors.invoiceTerms?.message}
            {...register("invoiceTerms")}
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" {...register("allowNegativeStock")} />
            Allow negative stock (sales beyond available inventory)
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" {...register("taxInclusivePricing")} />
            Tax-inclusive pricing (prices already include GST)
          </label>
        </div>
        <div className="mt-5 flex justify-end">
          <Button type="submit" loading={submitting}>
            Save settings
          </Button>
        </div>
      </Card>
    </form>
  );
}

function InvoiceSeriesTable({
  series,
  onEdit,
  onToggle
}: {
  series: InvoiceSeries[];
  onEdit: (series: InvoiceSeries) => void;
  onToggle: (series: InvoiceSeries) => void;
}) {
  if (series.length === 0) return null;
  return (
    <div className="mt-6">
      <Card title="Invoice series">
        <Table headers={["Name", "Prefix", "Next number", "Padding", "Location", "Status", "Actions"]}>
          {series.map((s) => (
            <tr key={s.id}>
              <Td className="font-medium text-slate-800">{s.name}</Td>
              <Td>{s.prefix}</Td>
              <Td>{s.nextNumber}</Td>
              <Td>{s.padding}</Td>
              <Td>{s.locationId ? "Specific" : "Default"}</Td>
              <Td>
                <Badge tone={s.active === false ? "gray" : "green"}>{s.active === false ? "Inactive" : "Active"}</Badge>
              </Td>
              <Td>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => onEdit(s)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={s.active === false ? "text-emerald-600" : "text-red-600"}
                    onClick={() => onToggle(s)}
                  >
                    {s.active === false ? "Activate" : "Deactivate"}
                  </Button>
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}

const seriesSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  prefix: z.string().trim().min(1, "Prefix is required"),
  padding: z.coerce.number().int().min(1, "Padding must be 1-10").max(10, "Padding must be 1-10")
});

type SeriesForm = z.infer<typeof seriesSchema>;

function SeriesModal({
  open,
  editing,
  submitting,
  error,
  onClose,
  onConfirm
}: {
  open: boolean;
  editing: InvoiceSeries | null;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (values: SeriesForm) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<SeriesForm>({
    resolver: zodResolver(seriesSchema),
    defaultValues: { name: "", prefix: "", padding: 5 }
  });

  useEffect(() => {
    if (open) {
      reset(
        editing
          ? { name: editing.name, prefix: editing.prefix, padding: editing.padding }
          : { name: "", prefix: "", padding: 5 }
      );
    }
  }, [open, editing, reset]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit invoice series" : "New invoice series"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit((v) => onConfirm(v))} loading={submitting}>
            {editing ? "Save changes" : "Create series"}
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
        <Input label="Name" placeholder="e.g. Main Store" error={errors.name?.message} {...register("name")} />
        <Input label="Prefix" placeholder="e.g. INV" error={errors.prefix?.message} {...register("prefix")} />
        <Input label="Padding" type="number" min={1} max={10} error={errors.padding?.message} {...register("padding")} />
      </form>
    </Modal>
  );
}

function LocationModal({
  open,
  editing,
  submitting,
  error,
  onClose,
  onConfirm
}: {
  open: boolean;
  editing: Location | null;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (values: LocationForm) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<LocationForm>({
    resolver: zodResolver(locationSchema),
    defaultValues: { name: "", type: "store", address: "", isDefault: false }
  });

  useEffect(() => {
    if (open) {
      reset(
        editing
          ? {
              name: editing.name,
              type: (editing.type as "store" | "warehouse") ?? "store",
              address: editing.address ?? "",
              isDefault: editing.isDefault
            }
          : { name: "", type: "store", address: "", isDefault: false }
      );
    }
  }, [open, editing, reset]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Edit location" : "Add location"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit((v) => onConfirm(v))} loading={submitting}>
            {editing ? "Save changes" : "Create location"}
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
        <Input label="Name" placeholder="e.g. Main Street Store" error={errors.name?.message} {...register("name")} />
        <Select label="Type" error={errors.type?.message} {...register("type")}>
          <option value="store">Store</option>
          <option value="warehouse">Warehouse</option>
        </Select>
        <Input label="Address" error={errors.address?.message} {...register("address")} />
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" {...register("isDefault")} />
          Default location
        </label>
      </form>
    </Modal>
  );
}