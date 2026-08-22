import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button, EmptyState, ErrorState, Input, LoadingState, Modal, PageHeader, Pagination, Select, Table, Td } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../../lib/query";
import { formatPaise, qs } from "../../lib/utils";
import { ApiError } from "../../lib/api";
import { StatusBadge } from "../../components/common";
import { IconPlus } from "../../components/Icons";
import type { Data, Paginated, Supplier } from "../../types";

const supplierSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  contactPerson: z.string().trim().max(200).optional().or(z.literal("")),
  mobile: z.string().trim().max(20).optional().or(z.literal("")),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  address: z.string().trim().max(500).optional().or(z.literal("")),
  gstin: z.string().trim().max(20).optional().or(z.literal("")),
  openingBalance: z.coerce.number(),
  active: z.boolean()
});

type SupplierForm = z.infer<typeof supplierSchema>;

export default function Suppliers() {
  const invalidate = useInvalidate();
  const [params] = useSearchParams();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useApiQuery<Paginated<Supplier>>(
    ["suppliers", search, status, page],
    `/contacts/suppliers${qs({ search: search || undefined, status, page, pageSize: 20 })}`
  );

  const save = useApiMutation<Data<Supplier>, SupplierForm>(
    editing ? `/contacts/suppliers/${editing.id}` : "/contacts/suppliers",
    editing ? "patch" : "post",
    {
      onSuccess: () => {
        invalidate(["suppliers"]);
        invalidate(["dashboard"]);
        setModalOpen(false);
        setEditing(null);
        setModalError(null);
      },
      onError: (err) => setModalError(err instanceof ApiError ? err.message : "Failed to save supplier")
    }
  );

  useEffect(() => {
    if (params.get("new") === "1") {
      setEditing(null);
      setModalOpen(true);
    }
  }, [params]);

  return (
    <div>
      <PageHeader
        title="Suppliers"
        description="Vendors you purchase from."
        actions={
          <Button size="sm" onClick={() => { setEditing(null); setModalOpen(true); setModalError(null); }}>
            <IconPlus /> Add Supplier
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-64">
          <Input placeholder="Search name, contact or email…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <div className="w-40">
          <Select label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
        </div>
      </div>

      {isLoading ? (
        <LoadingState label="Loading suppliers…" />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState title="No suppliers found" description="Add suppliers to record purchases." />
      ) : (
        <>
          <Table headers={["Supplier", "Contact", "Mobile", "Payable", "Status", "Actions"]}>
            {data.data.map((s) => (
              <tr key={s.id}>
                <Td>
                  <Link to={`/suppliers/${s.id}`} className="font-medium text-blue-600 hover:text-blue-700">
                    {s.name}
                  </Link>
                  {s.gstin && <p className="text-xs text-slate-400">{s.gstin}</p>}
                </Td>
                <Td>{s.contactPerson ?? "—"}</Td>
                <Td>{s.mobile ?? "—"}</Td>
                <Td className={s.balance && s.balance > 0 ? "font-medium text-red-600" : "text-slate-500"}>
                  {formatPaise(s.balance ?? 0)}
                </Td>
                <Td>
                  <StatusBadge status={s.active ? "active" : "inactive"} />
                </Td>
                <Td>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditing(s);
                      setModalOpen(true);
                      setModalError(null);
                    }}
                  >
                    Edit
                  </Button>
                </Td>
              </tr>
            ))}
          </Table>
          <Pagination page={data.pagination.page} pages={data.pagination.pages} onPage={setPage} />
        </>
      )}

      <SupplierModal
        open={modalOpen}
        editing={editing}
        submitting={save.isPending}
        error={modalError}
        onClose={() => setModalOpen(false)}
        onConfirm={(values) => save.mutate(values)}
      />
    </div>
  );
}

function SupplierModal({
  open,
  editing,
  submitting,
  error,
  onClose,
  onConfirm
}: {
  open: boolean;
  editing: Supplier | null;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (values: SupplierForm) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<SupplierForm>({
    resolver: zodResolver(supplierSchema),
    defaultValues: {
      name: "",
      contactPerson: "",
      mobile: "",
      email: "",
      address: "",
      gstin: "",
      openingBalance: 0,
      active: true
    }
  });

  useEffect(() => {
    if (open) {
      reset(
        editing
          ? {
              name: editing.name,
              contactPerson: editing.contactPerson ?? "",
              mobile: editing.mobile ?? "",
              email: editing.email ?? "",
              address: editing.address ?? "",
              gstin: editing.gstin ?? "",
              openingBalance: editing.openingBalance / 100,
              active: editing.active
            }
          : {
              name: "",
              contactPerson: "",
              mobile: "",
              email: "",
              address: "",
              gstin: "",
              openingBalance: 0,
              active: true
            }
      );
    }
  }, [open, editing, reset]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${editing.name}` : "Add supplier"}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            loading={submitting}
            onClick={handleSubmit((v) => onConfirm({ ...v, openingBalance: Math.round(v.openingBalance * 100) }))}
          >
            {editing ? "Save changes" : "Add supplier"}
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
        <Input label="Supplier name" error={errors.name?.message} {...register("name")} />
        <Input label="Contact person" error={errors.contactPerson?.message} {...register("contactPerson")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Mobile" error={errors.mobile?.message} {...register("mobile")} />
          <Input label="Email" type="email" error={errors.email?.message} {...register("email")} />
        </div>
        <Input label="Address" error={errors.address?.message} {...register("address")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="GSTIN" error={errors.gstin?.message} {...register("gstin")} />
          <Input
            label="Opening balance (₹)"
            type="number"
            step="0.01"
            hint="Positive = you owe the supplier"
            disabled={Boolean(editing)}
            error={errors.openingBalance?.message}
            {...register("openingBalance")}
          />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" {...register("active")} />
          Active supplier
        </label>
      </form>
    </Modal>
  );
}