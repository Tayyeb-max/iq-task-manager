"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import type { Task, TaskDraft } from "@/lib/tasks/client";

type Props = {
  task: Task;
  onToggle: (task: Task) => void;
  onSave: (task: Task, changes: TaskDraft) => Promise<void>;
  onDelete: (task: Task) => Promise<void>;
};

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function TaskItem({ task, onToggle, onSave, onDelete }: Props) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");

  function startEditing() {
    setTitle(task.title);
    setDescription(task.description ?? "");
    setConfirmingDelete(false);
    setEditing(true);
  }

  async function handleSave(event?: FormEvent) {
    event?.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      await onSave(task, { title: title.trim(), description: description.trim() || null });
      setEditing(false);
    } catch {
      // The board shows the error; keep the form open so nothing typed is lost.
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    try {
      await onDelete(task);
    } catch {
      setBusy(false);
      setConfirmingDelete(false);
    }
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape") setEditing(false);
  }

  if (editing) {
    return (
      <li className="rounded-xl border border-indigo-200 bg-white p-3 shadow-sm sm:p-4">
        <form onSubmit={handleSave} onKeyDown={handleKeyDown} className="flex flex-col gap-2">
          <label className="text-xs font-medium text-slate-500" htmlFor={`title-${task.id}`}>
            Title
          </label>
          <input
            id={`title-${task.id}`}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={200}
            autoFocus
            className="rounded-lg border border-slate-300 px-3 py-2 text-base outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
          <label className="text-xs font-medium text-slate-500" htmlFor={`description-${task.id}`}>
            Description
          </label>
          <textarea
            id={`description-${task.id}`}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={2000}
            rows={2}
            className="resize-y rounded-lg border border-slate-300 px-3 py-2 text-base outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
          <div className="mt-1 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim() || busy}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:bg-indigo-300"
            >
              {busy ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li
      className={`group flex items-start gap-3 rounded-xl border bg-white p-3 shadow-sm transition-colors sm:p-4 ${
        task.completed ? "border-slate-200 bg-slate-50" : "border-slate-200"
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={task.completed}
        aria-label={task.completed ? `Mark "${task.title}" as not completed` : `Mark "${task.title}" as completed`}
        onClick={() => onToggle(task)}
        className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-colors ${
          task.completed
            ? "border-emerald-500 bg-emerald-500 text-white"
            : "border-slate-300 hover:border-indigo-500"
        }`}
      >
        {task.completed && (
          <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden>
            <path
              fillRule="evenodd"
              d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.6l7.3-7.3a1 1 0 0 1 1.4 0Z"
              clipRule="evenodd"
            />
          </svg>
        )}
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={`break-words font-medium ${task.completed ? "text-slate-400 line-through" : "text-slate-900"}`}
        >
          {task.title}
        </p>
        {task.description && (
          <p className={`mt-0.5 whitespace-pre-line break-words text-sm ${task.completed ? "text-slate-400" : "text-slate-600"}`}>
            {task.description}
          </p>
        )}
        <p className="mt-1 text-xs text-slate-400">Added {dateFormat.format(new Date(task.createdAt))}</p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {confirmingDelete ? (
          <>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              disabled={busy}
              autoFocus
              className="rounded-lg px-2 py-1 text-sm text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={busy}
              className="rounded-lg bg-red-600 px-2 py-1 text-sm font-medium text-white hover:bg-red-700 disabled:bg-red-300"
            >
              {busy ? "Deleting…" : "Delete"}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={startEditing}
              aria-label={`Edit "${task.title}"`}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
                <path d="M12.5 3.5l4 4L8 16H4v-4l8.5-8.5Z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              aria-label={`Delete "${task.title}"`}
              className="rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-600"
            >
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden>
                <path d="M3.5 6h13M8 6V4h4v2M5.5 6l.8 10.5h7.4L14.5 6M8.5 9v5M11.5 9v5" />
              </svg>
            </button>
          </>
        )}
      </div>
    </li>
  );
}
