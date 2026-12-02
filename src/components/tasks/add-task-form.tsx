"use client";

import { useState, type FormEvent } from "react";
import type { TaskDraft } from "@/lib/tasks/client";

type Props = {
  onAdd: (draft: TaskDraft) => Promise<void>;
};

export function AddTaskForm({ onAdd }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [showDescription, setShowDescription] = useState(false);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await onAdd({ title: title.trim(), description: description.trim() || null });
      setTitle("");
      setDescription("");
      setShowDescription(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <label htmlFor="new-task-title" className="sr-only">
        Task title
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id="new-task-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What needs to be done?"
          maxLength={200}
          autoComplete="off"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-base outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
        />
        <button
          type="submit"
          disabled={!title.trim() || saving}
          className="rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-indigo-300"
        >
          {saving ? "Adding…" : "Add task"}
        </button>
      </div>

      {showDescription ? (
        <>
          <label htmlFor="new-task-description" className="sr-only">
            Description
          </label>
          <textarea
            id="new-task-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Add some details (optional)"
            maxLength={2000}
            rows={2}
            className="mt-2 w-full resize-y rounded-lg border border-slate-300 px-3 py-2 text-base outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </>
      ) : (
        <button
          type="button"
          onClick={() => setShowDescription(true)}
          className="mt-2 text-sm text-slate-500 hover:text-indigo-600"
        >
          + Add description
        </button>
      )}
    </form>
  );
}
