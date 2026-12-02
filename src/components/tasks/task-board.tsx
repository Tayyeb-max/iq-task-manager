"use client";

import { useEffect, useMemo, useState } from "react";
import { tasksApi, type Task, type TaskDraft } from "@/lib/tasks/client";
import { AddTaskForm } from "./add-task-form";
import { TaskItem } from "./task-item";

type Filter = "all" | "active" | "completed";

const filters: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
];

export function TaskBoard() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");

  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    tasksApi
      .list()
      .then((data) => {
        if (cancelled) return;
        setTasks(data);
        setStatus("ready");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Could not load tasks.");
        setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const counts = useMemo(() => {
    const completed = tasks.filter((task) => task.completed).length;
    return { all: tasks.length, completed, active: tasks.length - completed };
  }, [tasks]);

  const visibleTasks = useMemo(() => {
    if (filter === "all") return tasks;
    return tasks.filter((task) => task.completed === (filter === "completed"));
  }, [tasks, filter]);

  function report(err: unknown, fallback: string) {
    setError(err instanceof Error ? err.message : fallback);
  }

  async function handleAdd(draft: TaskDraft) {
    setError(null);
    try {
      const created = await tasksApi.create(draft);
      setTasks((current) => [created, ...current]);
    } catch (err) {
      report(err, "Could not add the task.");
      throw err;
    }
  }

  async function handleToggle(task: Task) {
    setError(null);
    const completed = !task.completed;
    // Optimistic update, rolled back if the request fails.
    setTasks((current) => current.map((t) => (t.id === task.id ? { ...t, completed } : t)));
    try {
      const updated = await tasksApi.update(task.id, { completed });
      setTasks((current) => current.map((t) => (t.id === task.id ? updated : t)));
    } catch (err) {
      setTasks((current) => current.map((t) => (t.id === task.id ? task : t)));
      report(err, "Could not update the task.");
    }
  }

  async function handleSave(task: Task, changes: TaskDraft) {
    setError(null);
    try {
      const updated = await tasksApi.update(task.id, changes);
      setTasks((current) => current.map((t) => (t.id === task.id ? updated : t)));
    } catch (err) {
      report(err, "Could not save your changes.");
      throw err;
    }
  }

  async function handleDelete(task: Task) {
    setError(null);
    try {
      await tasksApi.remove(task.id);
      setTasks((current) => current.filter((t) => t.id !== task.id));
    } catch (err) {
      report(err, "Could not delete the task.");
      throw err;
    }
  }

  const progress = counts.all === 0 ? 0 : Math.round((counts.completed / counts.all) * 100);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">My tasks</h1>
          <p className="mt-1 text-sm text-slate-500">
            {status === "ready"
              ? `${counts.completed} of ${counts.all} completed`
              : "Keep track of what needs to get done."}
          </p>
        </div>
        {status === "ready" && counts.all > 0 && (
          <div className="w-full sm:w-48" aria-hidden>
            <div className="h-2 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
      </div>

      <AddTaskForm onAdd={handleAdd} />

      {error && (
        <div role="alert" className="flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="font-medium hover:underline">
            Dismiss
          </button>
        </div>
      )}

      <div role="tablist" aria-label="Filter tasks" className="flex gap-1 rounded-lg bg-slate-200/60 p-1 text-sm">
        {filters.map((option) => (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={filter === option.value}
            onClick={() => setFilter(option.value)}
            className={`flex-1 rounded-md px-3 py-1.5 font-medium transition-colors ${
              filter === option.value ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            {option.label}
            <span className="ml-1.5 text-xs text-slate-400">{counts[option.value]}</span>
          </button>
        ))}
      </div>

      {status === "loading" && (
        <ul className="flex flex-col gap-2" aria-busy>
          {[0, 1, 2].map((key) => (
            <li key={key} className="h-16 animate-pulse rounded-xl bg-slate-200/70" />
          ))}
        </ul>
      )}

      {status === "error" && (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
          <p className="text-slate-600">The task list could not be loaded.</p>
          <button
            type="button"
            onClick={() => {
              setStatus("loading");
              setError(null);
              setReloadKey((key) => key + 1);
            }}
            className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Try again
          </button>
        </div>
      )}

      {status === "ready" &&
        (visibleTasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
            {filter === "all"
              ? "No tasks yet. Add your first one above."
              : filter === "active"
                ? "Nothing left to do. Nice work!"
                : "No completed tasks yet."}
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {visibleTasks.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                onToggle={handleToggle}
                onSave={handleSave}
                onDelete={handleDelete}
              />
            ))}
          </ul>
        ))}
    </div>
  );
}
