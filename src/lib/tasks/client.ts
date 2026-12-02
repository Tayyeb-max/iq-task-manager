export type Task = {
  id: number;
  title: string;
  description: string | null;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
};

export type TaskDraft = {
  title: string;
  description?: string | null;
};

type ApiError = { error?: { message?: string; fields?: Record<string, string> } };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });

  if (response.status === 204) return undefined as T;

  const body = (await response.json().catch(() => ({}))) as ApiError & { data?: T };
  if (!response.ok) {
    const fieldMessage = body.error?.fields ? Object.values(body.error.fields)[0] : undefined;
    throw new Error(fieldMessage ?? body.error?.message ?? `Request failed (${response.status}).`);
  }
  return body.data as T;
}

export const tasksApi = {
  list: () => request<Task[]>("/api/tasks", { cache: "no-store" }),
  create: (draft: TaskDraft) =>
    request<Task>("/api/tasks", { method: "POST", body: JSON.stringify(draft) }),
  update: (id: number, changes: Partial<TaskDraft> & { completed?: boolean }) =>
    request<Task>(`/api/tasks/${id}`, { method: "PATCH", body: JSON.stringify(changes) }),
  remove: (id: number) => request<void>(`/api/tasks/${id}`, { method: "DELETE" }),
};
