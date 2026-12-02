import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { GET as listTasks, POST as createTask } from "@/app/api/tasks/route";
import { DELETE as deleteTask, GET as getTask, PATCH as updateTask } from "@/app/api/tasks/[id]/route";
import { getDb } from "@/lib/db";

// These tests call the route handlers directly against a real Postgres test database.

const BASE = "http://localhost/api/tasks";

function jsonRequest(method: string, url: string, body?: unknown) {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

function params(id: number | string) {
  return { params: Promise.resolve({ id: String(id) }) };
}

async function seedTask(title = "Write tests", completed = false) {
  return getDb().task.create({ data: { title, completed } });
}

beforeEach(async () => {
  await getDb().$executeRawUnsafe('TRUNCATE TABLE "tasks" RESTART IDENTITY');
});

afterAll(async () => {
  await getDb().$disconnect();
});

describe("GET /api/tasks", () => {
  it("returns an empty list when there are no tasks", async () => {
    const response = await listTasks(new Request(BASE));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [] });
  });

  it("returns newest tasks first and filters by status", async () => {
    await seedTask("first", true);
    await seedTask("second");

    const all = await (await listTasks(new Request(BASE))).json();
    expect(all.data.map((t: { title: string }) => t.title)).toEqual(["second", "first"]);

    const done = await (await listTasks(new Request(`${BASE}?status=completed`))).json();
    expect(done.data).toHaveLength(1);
    expect(done.data[0].title).toBe("first");
  });

  it("rejects an unknown status filter", async () => {
    const response = await listTasks(new Request(`${BASE}?status=archived`));
    expect(response.status).toBe(400);
  });
});

describe("POST /api/tasks", () => {
  it("creates a task and returns 201 with a Location header", async () => {
    const response = await createTask(jsonRequest("POST", BASE, { title: "  New task ", description: "Details" }));
    expect(response.status).toBe(201);

    const { data } = await response.json();
    expect(data).toMatchObject({ title: "New task", description: "Details", completed: false });
    expect(response.headers.get("Location")).toBe(`/api/tasks/${data.id}`);
    expect(await getDb().task.count()).toBe(1);
  });

  it("returns 400 with field errors for invalid input", async () => {
    const response = await createTask(jsonRequest("POST", BASE, { title: "" }));
    expect(response.status).toBe(400);
    const body = await response.json();
    expect(body.error.fields.title).toBe("Title is required.");
    expect(await getDb().task.count()).toBe(0);
  });

  it("returns 400 for a malformed JSON body", async () => {
    const response = await createTask(jsonRequest("POST", BASE, "{not json"));
    expect(response.status).toBe(400);
  });
});

describe("/api/tasks/:id", () => {
  it("returns a single task", async () => {
    const task = await seedTask();
    const response = await getTask(new Request(`${BASE}/${task.id}`), params(task.id));
    expect(response.status).toBe(200);
    expect((await response.json()).data.title).toBe("Write tests");
  });

  it("marks a task as completed and edits its title", async () => {
    const task = await seedTask();

    const toggled = await updateTask(jsonRequest("PATCH", `${BASE}/${task.id}`, { completed: true }), params(task.id));
    expect(toggled.status).toBe(200);
    expect((await toggled.json()).data.completed).toBe(true);

    const edited = await updateTask(jsonRequest("PATCH", `${BASE}/${task.id}`, { title: "Renamed" }), params(task.id));
    expect((await edited.json()).data).toMatchObject({ title: "Renamed", completed: true });
  });

  it("returns 404 when updating or deleting a missing task", async () => {
    const update = await updateTask(jsonRequest("PATCH", `${BASE}/999`, { completed: true }), params(999));
    expect(update.status).toBe(404);

    const remove = await deleteTask(new Request(`${BASE}/999`, { method: "DELETE" }), params(999));
    expect(remove.status).toBe(404);
  });

  it("returns 400 for a non-numeric id", async () => {
    const response = await getTask(new Request(`${BASE}/abc`), params("abc"));
    expect(response.status).toBe(400);
  });

  it("deletes a task and returns 204", async () => {
    const task = await seedTask();
    const response = await deleteTask(new Request(`${BASE}/${task.id}`, { method: "DELETE" }), params(task.id));
    expect(response.status).toBe(204);
    expect(await getDb().task.count()).toBe(0);
  });
});
