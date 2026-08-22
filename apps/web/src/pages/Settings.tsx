import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button, Card, EmptyState, ErrorState, Input, LoadingState, Modal, PageHeader, Select, Table, Td } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../lib/query";
import { formatPaise } from "../lib/utils";
import { ApiError } from "../lib/api";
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

  return (
    <div>
      <PageHeader title="Settings" description="Business profile, invoice defaults, locations and more." />

      <Tabs
        tabs={[
          { key: "business", label: "Business" },
          { key: "invoice", label: "Invoice" },
          { key: "locations", label: "Locations" }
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
                <Table headers={["Name", "Type", "Address", "Default", "Stock value"]}>
                  {locations.data.data.map((l) => (
                    <tr key={l.id}>
                      <Td className="font-medium text-slate-800">{l.name}</Td>
                      <Td className="capitalize">{l.type}</Td>
                      <Td>{l.address ?? "—"}</Td>
                      <Td>{l.isDefault ? "Default" : "—"}</Td>
                      <Td>{formatPaise(l.stockValue ?? 0)}</Td>
                    </tr>
                  ))}
                </Table>
              )}
              <LocationModal
                open={locOpen}
                submitting={createLocation.isPending}
                error={locError}
                onClose={() => setLocOpen(false)}
                onConfirm={(values) => createLocation.mutate(values)}
              />
            </>
          )}
        </div>
      )}

      {tab === "invoice" && settings.data && (
        <InvoiceSeriesTable series={settings.data.data.invoiceSeries ?? []} />
      )}
    </div>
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

function InvoiceSeriesTable({ series }: { series: InvoiceSeries[] }) {
  if (series.length === 0) return null;
  return (
    <div className="mt-6">
      <Card title="Invoice series">
        <Table headers={["Name", "Prefix", "Next number", "Padding", "Location", "Active"]}>
          {series.map((s) => (
            <tr key={s.id}>
              <Td className="font-medium text-slate-800">{s.name}</Td>
              <Td>{s.prefix}</Td>
              <Td>{s.nextNumber}</Td>
              <Td>{s.padding}</Td>
              <Td>{s.locationId ? "Specific" : "Default"}</Td>
              <Td>{s.active ? "Yes" : "No"}</Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}

function LocationModal({
  open,
  submitting,
  error,
  onClose,
  onConfirm
}: {
  open: boolean;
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
    if (open) reset({ name: "", type: "store", address: "", isDefault: false });
  }, [open, reset]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Add location"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button onClick={handleSubmit((v) => onConfirm(v))} loading={submitting}>
            Create location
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