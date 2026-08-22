import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Badge, Button, Card, EmptyState, ErrorState, Input, LoadingState, Modal, PageHeader, Table, Td } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../lib/query";
import { formatDateTime, titleCase } from "../lib/utils";
import { ApiError } from "../lib/api";
import { Tabs } from "../components/common";
import { IconPlus } from "../components/Icons";
import { ROLE_PERMISSIONS, type Permission } from "@stockflow/shared";
import type { Data, Role, User } from "../types";

const userSchema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  email: z.string().trim().email("Invalid email"),
  password: z.string().min(8, "Min 8 characters").optional().or(z.literal("")),
  roleId: z.string().min(1, "Role is required"),
  active: z.boolean()
});

const roleSchema = z.object({
  name: z.string().trim().min(1, "Role name is required"),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  permissions: z.array(z.string()).min(1, "Select at least one permission")
});

type UserForm = z.infer<typeof userSchema>;
type RoleForm = z.infer<typeof roleSchema>;

export default function Users() {
  const invalidate = useInvalidate();
  const [tab, setTab] = useState("users");
  const [userOpen, setUserOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [roleOpen, setRoleOpen] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const users = useApiQuery<Data<User[]>>(["users"], "/users");
  const roles = useApiQuery<Data<Role[]>>(["roles"], "/users/roles");

  const saveUser = useApiMutation<Data<{ id: string }>, UserForm>(
    editingUser ? `/users/${editingUser.id}` : "/users",
    editingUser ? "patch" : "post",
    {
      onSuccess: () => {
        invalidate(["users"]);
        invalidate(["audit"]);
        setUserOpen(false);
        setEditingUser(null);
        setModalError(null);
      },
      onError: (err) => setModalError(err instanceof ApiError ? err.message : "Failed to save user")
    }
  );

  const saveRole = useApiMutation<Data<Role>, RoleForm>("/users/roles", "post", {
    onSuccess: () => {
      invalidate(["roles"]);
      invalidate(["audit"]);
      setRoleOpen(false);
      setModalError(null);
    },
    onError: (err) => setModalError(err instanceof ApiError ? err.message : "Failed to create role")
  });

  return (
    <div>
      <PageHeader
        title="Users & Roles"
        description="Manage team members and their permissions."
        actions={
          <>
            {tab === "users" && (
              <Button size="sm" onClick={() => { setEditingUser(null); setUserOpen(true); setModalError(null); }}>
                <IconPlus /> Add User
              </Button>
            )}
            {tab === "roles" && (
              <Button size="sm" onClick={() => { setRoleOpen(true); setModalError(null); }}>
                <IconPlus /> New Role
              </Button>
            )}
          </>
        }
      />

      <Tabs
        tabs={[
          { key: "users", label: "Users" },
          { key: "roles", label: "Roles" }
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "users" &&
        (users.isLoading ? (
          <LoadingState label="Loading users…" />
        ) : users.error ? (
          <ErrorState message={users.error.message} onRetry={() => void users.refetch()} />
        ) : !users.data || users.data.data.length === 0 ? (
          <EmptyState title="No users yet" />
        ) : (
          <Table headers={["Name", "Email", "Role", "Last login", "Status", "Actions"]}>
            {users.data.data.map((u) => (
              <tr key={u.id}>
                <Td className="font-medium text-slate-800">{u.name}</Td>
                <Td>{u.email}</Td>
                <Td>
                  <Badge tone="blue">{u.role?.name ?? "—"}</Badge>
                </Td>
                <Td>{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : "Never"}</Td>
                <Td>
                  <Badge tone={u.active ? "green" : "gray"}>{u.active ? "Active" : "Inactive"}</Badge>
                </Td>
                <Td>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingUser(u);
                      setUserOpen(true);
                      setModalError(null);
                    }}
                  >
                    Edit
                  </Button>
                </Td>
              </tr>
            ))}
          </Table>
        ))}

      {tab === "roles" &&
        (roles.isLoading ? (
          <LoadingState label="Loading roles…" />
        ) : roles.error ? (
          <ErrorState message={roles.error.message} onRetry={() => void roles.refetch()} />
        ) : !roles.data || roles.data.data.length === 0 ? (
          <EmptyState title="No roles found" />
        ) : (
          <div className="space-y-4">
            {roles.data.data.map((r) => (
              <Card key={r.id} title={`${r.name}${r.isSystem ? " (system)" : ""}`} action={<span className="text-xs text-slate-400">{r._count?.users ?? 0} users</span>}>
                {r.description && <p className="mb-2 text-sm text-slate-500">{r.description}</p>}
                <div className="flex flex-wrap gap-1.5">
                  {(r.permissions ?? []).map((p) => (
                    <Badge key={p.id} tone="gray">
                      {titleCase(p.permission)}
                    </Badge>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        ))}

      <UserModal
        open={userOpen}
        editing={editingUser}
        roles={roles.data?.data ?? []}
        submitting={saveUser.isPending}
        error={modalError}
        onClose={() => setUserOpen(false)}
        onConfirm={(values) => saveUser.mutate(values)}
      />

      <RoleModal
        open={roleOpen}
        submitting={saveRole.isPending}
        error={modalError}
        onClose={() => setRoleOpen(false)}
        onConfirm={(values) => saveRole.mutate(values)}
      />
    </div>
  );
}

function UserModal({
  open,
  editing,
  roles,
  submitting,
  error,
  onClose,
  onConfirm
}: {
  open: boolean;
  editing: User | null;
  roles: Role[];
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (values: UserForm) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<UserForm>({
    resolver: zodResolver(userSchema),
    defaultValues: { name: "", email: "", password: "", roleId: "", active: true }
  });

  useEffect(() => {
    if (open) {
      reset(
        editing
          ? { name: editing.name, email: editing.email, password: "", roleId: editing.roleId ?? "", active: editing.active }
          : { name: "", email: "", password: "", roleId: "", active: true }
      );
    }
  }, [open, editing, reset]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? `Edit ${editing.name}` : "Add user"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            loading={submitting}
            onClick={handleSubmit((v) => onConfirm({ ...v, password: v.password || undefined }))}
          >
            {editing ? "Save changes" : "Add user"}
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
        <Input label="Email" type="email" error={errors.email?.message} {...register("email")} />
        <Input
          label="Password"
          type="password"
          hint={editing ? "Leave blank to keep current password" : "Min 8 characters"}
          error={errors.password?.message}
          {...register("password")}
        />
        <select
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/60"
          {...register("roleId")}
        >
          <option value="">Select a role</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        {errors.roleId && <p className="text-xs text-red-600">{errors.roleId.message}</p>}
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" {...register("active")} />
          Active user
        </label>
      </form>
    </Modal>
  );
}

const PERMISSION_GROUPS: Record<string, Permission[]> = {
  Dashboard: ["dashboard:view"],
  Reports: ["reports:view", "reports:export"],
  Products: ["products:view", "products:create", "products:update", "products:delete", "products:price", "products:import", "products:export"],
  Inventory: ["inventory:view", "inventory:adjust", "inventory:receive", "inventory:transfer", "inventory:damage", "inventory:movements:view"],
  Customers: ["customers:view", "customers:create", "customers:update", "customers:delete"],
  Suppliers: ["suppliers:view", "suppliers:create", "suppliers:update", "suppliers:delete"],
  Sales: ["sales:view", "sales:create", "sales:cancel", "sales:returns", "invoices:view", "invoices:print", "invoices:cancel"],
  Purchases: ["purchases:view", "purchases:create", "purchases:cancel", "purchases:returns"],
  Payments: ["payments:create", "payments:view"],
  Users: ["users:view", "users:manage", "roles:view", "roles:manage"],
  Business: ["business:settings", "business:manage", "locations:view", "locations:manage"],
  Operations: ["audit:view", "notifications:view", "tax:manage"]
};

function RoleModal({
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
  onConfirm: (values: RoleForm) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors }
  } = useForm<RoleForm>({
    resolver: zodResolver(roleSchema),
    defaultValues: { name: "", description: "", permissions: [] }
  });

  const selected = watch("permissions");

  useEffect(() => {
    if (open) reset({ name: "", description: "", permissions: [] });
  }, [open, reset]);

  function togglePermission(p: string) {
    const next = selected.includes(p) ? selected.filter((x) => x !== p) : [...selected, p];
    setValue("permissions", next, { shouldValidate: true });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New role"
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            loading={submitting}
            onClick={handleSubmit((v) => onConfirm({ ...v, permissions: v.permissions }))}
          >
            Create role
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Role name" error={errors.name?.message} {...register("name")} />
          <Input label="Description" error={errors.description?.message} {...register("description")} />
        </div>
        {errors.permissions && <p className="text-xs text-red-600">{errors.permissions.message}</p>}
        <div className="max-h-96 space-y-4 overflow-y-auto rounded-lg border border-slate-200 p-4">
          {Object.entries(PERMISSION_GROUPS).map(([group, perms]) => {
            const allSelected = perms.every((p) => selected.includes(p));
            return (
              <div key={group}>
                <div className="mb-1.5 flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-700">{group}</p>
                  <button
                    type="button"
                    className="text-xs font-medium text-blue-600 hover:text-blue-700"
                    onClick={() => {
                      const next = allSelected ? selected.filter((x) => !perms.includes(x as Permission)) : [...new Set([...selected, ...perms])];
                      setValue("permissions", next, { shouldValidate: true });
                    }}
                  >
                    {allSelected ? "Clear all" : "Select all"}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {perms.map((p) => (
                    <label
                      key={p}
                      className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        selected.includes(p)
                          ? "border-blue-300 bg-blue-50 text-blue-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="hidden"
                        checked={selected.includes(p)}
                        onChange={() => togglePermission(p)}
                      />
                      {titleCase(p)}
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        <p className="text-xs text-slate-400">
          Tip: built-in roles — {Object.keys(ROLE_PERMISSIONS).join(", ")}. Administrator gets all permissions.
        </p>
      </form>
    </Modal>
  );
}