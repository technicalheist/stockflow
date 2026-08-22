import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Badge, Button, EmptyState, ErrorState, Input, LoadingState, Modal, PageHeader } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../lib/query";
import { ApiError } from "../lib/api";
import { formatDateTime } from "../lib/utils";
import type { Data, Note } from "../types";
import { IconPlus } from "../components/Icons";

const noteSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  content: z.string().trim().max(10000).optional().or(z.literal(""))
});

type NoteForm = z.infer<typeof noteSchema>;

export default function Notes() {
  const invalidate = useInvalidate();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Note | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useApiQuery<Data<Note[]>>(["notes"], "/notes");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<NoteForm>({ resolver: zodResolver(noteSchema) });

  const save = useApiMutation<Data<Note>, NoteForm>(
    editing ? `/notes/${editing.id}` : "/notes",
    editing ? "patch" : "post",
    {
      onSuccess: () => {
        invalidate(["notes"]);
        setOpen(false);
        setEditing(null);
        setModalError(null);
      },
      onError: (err) => setModalError(err instanceof ApiError ? err.message : "Failed to save note")
    }
  );

  const togglePin = useApiMutation<Data<Note>, { pinned: boolean }>(
    (vars) => `/notes/${confirmDelete?.id ?? ""}`,
    "patch",
    {
      onSuccess: () => invalidate(["notes"])
    }
  );

  const remove = useApiMutation<{ data: { deleted: boolean } }, Record<string, never>>(
    `/notes/${confirmDelete?.id ?? ""}`,
    "delete",
    {
      onSuccess: () => {
        invalidate(["notes"]);
        setConfirmDelete(null);
        setDeleteError(null);
      },
      onError: (err) => setDeleteError(err instanceof ApiError ? err.message : "Failed to delete note")
    }
  );

  function openCreate() {
    setEditing(null);
    setModalError(null);
    reset({ title: "", content: "" });
    setOpen(true);
  }

  function openEdit(note: Note) {
    setEditing(note);
    setModalError(null);
    reset({ title: note.title, content: note.content });
    setOpen(true);
  }

  async function pin(note: Note) {
    try {
      await fetch(`/api/notes/${note.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ pinned: !note.pinned })
      });
      invalidate(["notes"]);
    } catch {
      // ignore
    }
  }

  return (
    <div>
      <PageHeader
        title="Notes"
        description="Your personal quick notes — only visible to you."
        actions={
          <Button size="sm" onClick={openCreate}>
            <IconPlus /> New Note
          </Button>
        }
      />

      {isLoading ? (
        <LoadingState label="Loading notes…" />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState title="No notes yet" description="Create quick notes for yourself — reminders, numbers, anything." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.data.map((note) => (
            <div
              key={note.id}
              className={`flex flex-col rounded-xl border bg-white p-4 shadow-sm ${note.pinned ? "border-amber-300" : "border-slate-200"}`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">{note.title}</h3>
                {note.pinned && <Badge tone="yellow">Pinned</Badge>}
              </div>
              <p className="mt-2 flex-1 whitespace-pre-wrap text-sm text-slate-600">{note.content || "—"}</p>
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5">
                <span className="text-[11px] text-slate-400">{formatDateTime(note.updatedAt)}</span>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => void pin(note)}>
                    {note.pinned ? "Unpin" : "Pin"}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(note)}>
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-600"
                    onClick={() => { setConfirmDelete(note); setDeleteError(null); }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? "Edit note" : "New note"}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button loading={save.isPending} onClick={() => void handleSubmit((v) => save.mutate(v))()}>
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
          <Input label="Title" error={errors.title?.message} {...register("title")} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="note-content" className="text-sm font-medium text-slate-700">Content</label>
            <textarea
              id="note-content"
              rows={6}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/60"
              placeholder="Write anything…"
              {...register("content")}
            />
          </div>
        </div>
      </Modal>

      <Modal
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        title="Delete note"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDelete(null)}>Cancel</Button>
            <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate({})}>
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Delete <span className="font-semibold text-slate-900">{confirmDelete?.title}</span>? This cannot be undone.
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