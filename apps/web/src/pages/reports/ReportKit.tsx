import type { ReactNode } from "react";
import { Card, StatCard, Table, Td, ErrorState, LoadingState } from "@stockflow/ui";
import { formatPaise, fmtQty } from "../../lib/utils";
import { StatusBadge } from "../../components/common";

export function ReportCard({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <Card title={title} action={action}>{children}</Card>;
}

export function ReportStatGrid({ items }: { items: Array<{ label: string; value: string; tone?: "blue" | "green" | "red" | "yellow" | "gray" | "purple" }> }) {
  return (
    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      {items.map((it) => (
        <StatCard key={it.label} label={it.label} value={it.value} tone={it.tone ?? "blue"} />
      ))}
    </div>
  );
}

export function DataTable<T>({
  headers,
  rows,
  render,
  empty,
  loading,
  error,
  onRetry
}: {
  headers: string[];
  rows: T[];
  render: (row: T) => ReactNode;
  empty: string;
  loading: boolean;
  error: Error | null;
  onRetry?: () => void;
}) {
  if (loading) return <LoadingState label="Loading…" />;
  if (error) return <ErrorState message={error.message} onRetry={onRetry} />;
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-slate-400">{empty}</p>;
  return (
    <Table headers={headers}>
      {rows.map((r, i) => (
        <tr key={i}>{render(r)}</tr>
      ))}
    </Table>
  );
}

export function MoneyCell({ paise, className = "" }: { paise: number; className?: string }) {
  return <Td className={`font-medium ${className}`}>{formatPaise(paise)}</Td>;
}

export function QtyCell({ micro }: { micro: number }) {
  return <Td>{fmtQty(micro)}</Td>;
}

export { StatusBadge };
export { formatPaise, fmtQty };