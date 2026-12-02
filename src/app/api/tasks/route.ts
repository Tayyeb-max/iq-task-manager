import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { errorResponse, handleError, readJson } from "@/lib/http";
import { createTaskSchema, taskListQuerySchema } from "@/lib/tasks/validation";

export const dynamic = "force-dynamic";

// GET /api/tasks?status=all|active|completed
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { status } = taskListQuerySchema.parse({ status: searchParams.get("status") ?? undefined });

    const tasks = await getDb().task.findMany({
      where: status === "all" ? undefined : { completed: status === "completed" },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });

    return NextResponse.json({ data: tasks });
  } catch (error) {
    return handleError(error);
  }
}

// POST /api/tasks
export async function POST(request: Request) {
  try {
    const body = await readJson(request);
    if (body === undefined) {
      return errorResponse(400, "Request body must be valid JSON.");
    }
    const input = createTaskSchema.parse(body);
    const task = await getDb().task.create({ data: input });

    return NextResponse.json(
      { data: task },
      { status: 201, headers: { Location: `/api/tasks/${task.id}` } },
    );
  } catch (error) {
    return handleError(error);
  }
}
