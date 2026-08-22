import { useState } from "react";
import { Button, EmptyState, ErrorState, Input, LoadingState, PageHeader, Pagination, Select, Table, Td } from "@stockflow/ui";
import { useApiQuery } from "../lib/query";
import { formatDateTime, qs, titleCase } from "../lib/utils";
import { StatusBadge, jsonPreview } from "../components/common";
import type { AuditEvent, Paginated } from "../types";

const ACTIONS = ["", "create", "update", "delete", "deactivate", "activate", "complete", "cancel", "adjust", "login", "logout", "import", "export", "payment", "return"];
const ENTITY_TYPES = ["", "product", "sale", "purchase", "customer", "supplier", "user", "role", "category", "brand", "location", "payment", "settings", "business", "sales_return", "purchase_return", "session", "invoice"];

export default function Audit() {
  const [search, setSearch] = useState("");
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const { data, isLoading, error, refetch } = useApiQuery<Paginated<AuditEvent>>(
    ["audit", search, entityType, action, page, pageSize],
    `/audit${qs({ search: search || undefined, entityType: entityType || undefined, action: action || undefined, page, pageSize })}`
  );

  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div>
      <PageHeader title="Audit History" description="Every important change, who did it and when." />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-56">
          <Input placeholder="Search entity label…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <div className="w-40">
          <Select label="Entity" value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }}>
            {ENTITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t === "" ? "All entities" : t.replace(/_/g, " ")}
              </option>
            ))}
          </Select>
        </div>
        <div className="w-40">
          <Select label="Action" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a === "" ? "All actions" : a}
              </option>
            ))}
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
        <LoadingState label="Loading audit history…" />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState title="No audit events" description="Activity will be recorded here as changes happen." />
      ) : (
        <>
          <Table headers={["Date", "User", "Action", "Entity", "Label", "Changes"]}>
            {data.data.map((e) => {
              const hasDiff = e.before !== null || e.after !== null;
              const isOpen = expanded.has(e.id);
              return (
                <tr key={e.id} className="align-top">
                  <Td>{formatDateTime(e.createdAt)}</Td>
                  <Td>
                    <p className="font-medium text-slate-800">{e.user?.name ?? "System"}</p>
                    <p className="text-xs text-slate-400">{e.user?.email ?? ""}</p>
                  </Td>
                  <Td>
                    <StatusBadge status={e.action} />
                  </Td>
                  <Td>{titleCase(e.entityType)}</Td>
                  <Td>{e.entityLabel ?? "—"}</Td>
                  <Td>
                    {hasDiff && (
                      <Button variant="ghost" size="sm" onClick={() => toggleExpand(e.id)}>
                        {isOpen ? "Hide" : "View"}
                      </Button>
                    )}
                  </Td>
                </tr>
              );
            })}
          </Table>
          {data.data.some((e) => expanded.has(e.id)) && (
            <div className="mt-4 space-y-2">
              {data.data
                .filter((e) => expanded.has(e.id))
                .map((e) => (
                  <div key={e.id} className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-2">
                    <div>
                      <p className="mb-1 font-semibold uppercase tracking-wide text-slate-400">Before</p>
                      <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-white p-2 text-slate-600">{jsonPreview(e.before) || "—"}</pre>
                    </div>
                    <div>
                      <p className="mb-1 font-semibold uppercase tracking-wide text-slate-400">After</p>
                      <pre className="overflow-x-auto whitespace-pre-wrap rounded bg-white p-2 text-slate-600">{jsonPreview(e.after) || "—"}</pre>
                    </div>
                  </div>
                ))}
            </div>
          )}
          <Pagination page={data.pagination.page} pages={data.pagination.pages} onPage={setPage} />
        </>
      )}
    </div>
  );
}