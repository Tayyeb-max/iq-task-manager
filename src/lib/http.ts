import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@/generated/prisma/client";

export type ApiErrorBody = {
  error: {
    message: string;
    fields?: Record<string, string>;
  };
};

export function errorResponse(status: number, message: string, fields?: Record<string, string>) {
  const body: ApiErrorBody = { error: fields ? { message, fields } : { message } };
  return NextResponse.json(body, { status });
}

/** Reads a JSON body and returns `undefined` when it is missing or malformed. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

function zodFields(error: ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "body";
    fields[key] ??= issue.message;
  }
  return fields;
}

/** Maps any thrown error to a consistent JSON error response. */
export function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return errorResponse(400, "Validation failed.", zodFields(error));
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
    return errorResponse(404, "Task not found.");
  }
  console.error(error);
  return errorResponse(500, "Something went wrong on our side. Please try again.");
}
