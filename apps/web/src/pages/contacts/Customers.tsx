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
import type { Customer, Data, Paginated } from "../../types";

const customerSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  mobile: z.string().trim().max(20).optional().or(z.literal("")),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  address: z.string().trim().max(500).optional().or(z.literal("")),
  gstin: z.string().trim().max(20).optional().or(z.literal("")),
  type: z.enum(["retail", "wholesale", "distributor", "walk_in"]),
  creditLimit: z.coerce.number().min(0),
  openingBalance: z.coerce.number(),
  active: z.boolean()
});

type CustomerForm = z.infer<typeof customerSchema>;

export default function Customers() {
  const invalidate = useInvalidate();
  const [params] = useSearchParams();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useApiQuery<Paginated<Customer>>(
    ["customers", search, status, page],
    `/contacts/customers${qs({ search: search || undefined, status, page, pageSize: 20 })}`
  );

  const save = useApiMutation<Data<Customer>, CustomerForm>(
    editing ? `/contacts/customers/${editing.id}` : "/contacts/customers",
    editing ? "patch" : "post",
    {
      onSuccess: () => {
        invalidate(["customers"]);
        invalidate(["dashboard"]);
        setModalOpen(false);
        setEditing(null);
        setModalError(null);
      },
      onError: (err) => setModalError(err instanceof ApiError ? err.message : "Failed to save customer")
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
        title="Customers"
        description="People and businesses you sell to."
        actions={
          <Button size="sm" onClick={() => { setEditing(null); setModalOpen(true); setModalError(null); }}>
            <IconPlus /> Add Customer
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-64">
          <Input placeholder="Search name, mobile or email…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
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
        <LoadingState label="Loading customers…" />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState title="No customers found" description="Add customers to track credit sales and balances." />
      ) : (
        <>
          <Table headers={["Customer", "Mobile", "Type", "Credit limit", "Balance", "Status", "Actions"]}>
            {data.data.map((c) => (
              <tr key={c.id}>
                <Td>
                  <Link to={`/customers/${c.id}`} className="font-medium text-blue-600 hover:text-blue-700">
                    {c.name}
                  </Link>
                  {c.gstin && <p className="text-xs text-slate-400">{c.gstin}</p>}
                </Td>
                <Td>{c.mobile ?? "—"}</Td>
                <Td className="capitalize">{c.type.replace(/_/g, " ")}</Td>
                <Td>{c.creditLimit > 0 ? formatPaise(c.creditLimit) : "—"}</Td>
                <Td className={c.balance && c.balance > 0 ? "font-medium text-red-600" : "text-slate-500"}>
                  {formatPaise(c.balance ?? 0)}
                </Td>
                <Td>
                  <StatusBadge status={c.active ? "active" : "inactive"} />
                </Td>
                <Td>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditing(c);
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

      <CustomerModal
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

function CustomerModal({
  open,
  editing,
  submitting,
  error,
  onClose,
  onConfirm
}: {
  open: boolean;
  editing: Customer | null;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (values: CustomerForm) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<CustomerForm>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      name: "",
      mobile: "",
      email: "",
      address: "",
      gstin: "",
      type: "retail",
      creditLimit: 0,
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
              mobile: editing.mobile ?? "",
              email: editing.email ?? "",
              address: editing.address ?? "",
              gstin: editing.gstin ?? "",
              type: editing.type,
              creditLimit: editing.creditLimit / 100,
              openingBalance: editing.openingBalance / 100,
              active: editing.active
            }
          : {
              name: "",
              mobile: "",
              email: "",
              address: "",
              gstin: "",
              type: "retail",
              creditLimit: 0,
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
      title={editing ? `Edit ${editing.name}` : "Add customer"}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            loading={submitting}
            onClick={handleSubmit((v) =>
              onConfirm({
                ...v,
                creditLimit: Math.round(v.creditLimit * 100),
                openingBalance: Math.round(v.openingBalance * 100)
              })
            )}
          >
            {editing ? "Save changes" : "Add customer"}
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
        <Input label="Name" error={errors.name?.message} {...register("name")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Mobile" error={errors.mobile?.message} {...register("mobile")} />
          <Input label="Email" type="email" error={errors.email?.message} {...register("email")} />
        </div>
        <Input label="Address" error={errors.address?.message} {...register("address")} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="GSTIN" error={errors.gstin?.message} {...register("gstin")} />
          <Select label="Type" error={errors.type?.message} {...register("type")}>
            {["retail", "wholesale", "distributor", "walk_in"].map((t) => (
              <option key={t} value={t}>
                {t.replace(/_/g, " ")}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Credit limit (₹)" type="number" step="0.01" min="0" error={errors.creditLimit?.message} {...register("creditLimit")} />
          <Input
            label="Opening balance (₹)"
            type="number"
            step="0.01"
            hint="Positive = customer owes you"
            disabled={Boolean(editing)}
            error={errors.openingBalance?.message}
            {...register("openingBalance")}
          />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" {...register("active")} />
          Active customer
        </label>
      </form>
    </Modal>
  );
}