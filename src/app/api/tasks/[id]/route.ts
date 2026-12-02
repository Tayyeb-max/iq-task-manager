import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { errorResponse, handleError, readJson } from "@/lib/http";
import { taskIdSchema, updateTaskSchema } from "@/lib/tasks/validation";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

async function parseId(context: Context) {
  const { id } = await context.params;
  const parsed = taskIdSchema.safeParse(id);
  return parsed.success ? parsed.data : null;
}

// GET /api/tasks/:id
export async function GET(_request: Request, context: Context) {
  try {
    const id = await parseId(context);
    if (id === null) return errorResponse(400, "Task id must be a positive integer.");

    const task = await getDb().task.findUnique({ where: { id } });
    if (!task) return errorResponse(404, "Task not found.");

    return NextResponse.json({ data: task });
  } catch (error) {
    return handleError(error);
  }
}

// PATCH /api/tasks/:id  (PUT is accepted as an alias)
// Any subset of { title, description, completed } may be sent.
export async function PATCH(request: Request, context: Context) {
  try {
    const id = await parseId(context);
    if (id === null) return errorResponse(400, "Task id must be a positive integer.");

    const body = await readJson(request);
    if (body === undefined) return errorResponse(400, "Request body must be valid JSON.");

    const input = updateTaskSchema.parse(body);
    const task = await getDb().task.update({ where: { id }, data: input });

    return NextResponse.json({ data: task });
  } catch (error) {
    return handleError(error);
  }
}

export const PUT = PATCH;

// DELETE /api/tasks/:id
export async function DELETE(_request: Request, context: Context) {
  try {
    const id = await parseId(context);
    if (id === null) return errorResponse(400, "Task id must be a positive integer.");

    await getDb().task.delete({ where: { id } });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return handleError(error);
  }
}
