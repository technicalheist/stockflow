import { useEffect, useState, type ReactNode } from "react";
import { Badge, Button, Input, Modal, Select, statusTone } from "@stockflow/ui";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { formatPaise } from "../lib/utils";
import type { PaymentMethod } from "../types";

export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTone(status)}>{status.replace(/_/g, " ")}</Badge>;
}

export function Money({ paise, className = "" }: { paise: number; className?: string }) {
  return <span className={className}>{formatPaise(paise)}</span>;
}

export function MoneyInput({
  label,
  value,
  onChange,
  error,
  placeholder,
  hint,
  id
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  placeholder?: string;
  hint?: string;
  id?: string;
}) {
  return (
    <div className="relative">
      <Input
        label={label}
        id={id}
        value={value}
        error={error}
        hint={hint}
        placeholder={placeholder ?? "0.00"}
        inputMode="decimal"
        onChange={(e) => onChange(e.target.value)}
        className="pl-7"
      />
      <span className="pointer-events-none absolute left-3 top-[34px] text-sm text-slate-400">₹</span>
    </div>
  );
}

export function QtyInput({
  value,
  onChange,
  min = 0.0001,
  max,
  step = 1,
  disabled = false
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
}) {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  const commit = (v: string) => {
    setText(v);
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) onChange(n);
  };

  return (
    <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white">
      <button
        type="button"
        disabled={disabled}
        aria-label="Decrease quantity"
        className="rounded-l-lg px-2.5 py-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
        onClick={() => commit(String(Math.max(min, Number(text || 0) - step)))}
      >
        −
      </button>
      <input
        type="number"
        className="w-20 border-x border-slate-200 px-2 py-1.5 text-center text-sm text-slate-800 focus:outline-none"
        value={text}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(e) => commit(e.target.value)}
        onBlur={() => {
          const n = Number(text);
          if (!Number.isFinite(n) || n <= 0) {
            setText(String(value));
          } else {
            setText(String(n));
            onChange(n);
          }
        }}
      />
      <button
        type="button"
        disabled={disabled}
        aria-label="Increase quantity"
        className="rounded-r-lg px-2.5 py-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-40"
        onClick={() => {
          const next = Math.min(max ?? Number.MAX_SAFE_INTEGER, Number(text || 0) + step);
          commit(String(next));
        }}
      >
        +
      </button>
    </div>
  );
}

export function useDebounce<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export function Tabs({
  tabs,
  active,
  onChange
}: {
  tabs: Array<{ key: string; label: string }>;
  active: string;
  onChange: (key: string) => void;
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-1 border-b border-slate-200">
      {tabs.map((t) => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          className={`-mb-px rounded-t-lg border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
            active === t.key
              ? "border-blue-600 text-blue-700"
              : "border-transparent text-slate-500 hover:text-slate-700"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function FilterBar({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-end gap-3">{children}</div>;
}

const cancelSchema = z.object({
  reason: z.string().trim().min(1, "Reason is required").max(500)
});

export function CancelModal({
  open,
  title,
  submitting,
  error,
  onClose,
  onConfirm
}: {
  open: boolean;
  title: string;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<z.infer<typeof cancelSchema>>({
    resolver: zodResolver(cancelSchema),
    defaultValues: { reason: "" }
  });

  useEffect(() => {
    if (open) reset({ reason: "" });
  }, [open, reset]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Keep
          </Button>
          <Button variant="danger" onClick={handleSubmit((v) => onConfirm(v.reason))} loading={submitting}>
            Confirm cancellation
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}
        <p className="text-sm text-slate-600">
          This action cannot be undone. Stock, payments and customer balances will be reversed.
        </p>
        <Input
          label="Reason"
          placeholder="Why are you cancelling?"
          error={errors.reason?.message}
          {...register("reason")}
        />
      </div>
    </Modal>
  );
}

const paymentSchema = z.object({
  method: z.enum(["cash", "card", "upi", "credit", "bank_transfer"] as const),
  amount: z.coerce.number().min(0.01, "Amount must be positive"),
  reference: z.string().trim().max(100).optional().or(z.literal(""))
});

export type PaymentFormValues = z.infer<typeof paymentSchema>;

export function PaymentModal({
  open,
  title,
  maxAmountPaise,
  submitting,
  error,
  onClose,
  onConfirm
}: {
  open: boolean;
  title: string;
  maxAmountPaise: number;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (values: { method: PaymentMethod; amountPaise: number; reference?: string }) => void;
}) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { method: "cash", amount: maxAmountPaise / 100, reference: "" }
  });

  useEffect(() => {
    if (open) reset({ method: "cash", amount: Math.max(0, maxAmountPaise) / 100, reference: "" });
  }, [open, maxAmountPaise, reset]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit((v) =>
              onConfirm({ method: v.method, amountPaise: Math.round(v.amount * 100), reference: v.reference || undefined })
            )}
            loading={submitting}
          >
            Record payment
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        )}
        <p className="text-sm text-slate-600">
          Amount due: <span className="font-semibold text-slate-800">{formatPaise(maxAmountPaise)}</span>
        </p>
        <Select label="Method" error={errors.method?.message} {...register("method")}>
          {["cash", "card", "upi", "credit", "bank_transfer"].map((m) => (
            <option key={m} value={m}>
              {m.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
            </option>
          ))}
        </Select>
        <Input
          label="Amount (₹)"
          type="number"
          step="0.01"
          min="0.01"
          error={errors.amount?.message}
          {...register("amount")}
        />
        <Input label="Reference" placeholder="Optional (transaction id, cheque no…)" error={errors.reference?.message} {...register("reference")} />
      </div>
    </Modal>
  );
}

export function jsonPreview(value: unknown): string {
  if (value === null || value === undefined) return "";
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}