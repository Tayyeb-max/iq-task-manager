import { z } from "zod";

const title = z
  .string({ error: "Title is required." })
  .trim()
  .min(1, "Title is required.")
  .max(200, "Title must be 200 characters or fewer.");

// An empty string or null clears the description (stored as NULL); leaving the
// field out keeps the current value on updates.
const description = z
  .string()
  .trim()
  .max(2000, "Description must be 2000 characters or fewer.")
  .nullable()
  .optional()
  .transform((value) => (value === undefined ? undefined : value || null));

export const createTaskSchema = z.object({
  title,
  description,
  completed: z.boolean().optional().default(false),
});

export const updateTaskSchema = z
  .object({
    title: title.optional(),
    description,
    completed: z.boolean().optional(),
  })
  .refine(
    (data) => data.title !== undefined || data.description !== undefined || data.completed !== undefined,
    { message: "Provide at least one of title, description or completed." },
  );

export const taskIdSchema = z.coerce
  .number({ error: "Task id must be a positive integer." })
  .int("Task id must be a positive integer.")
  .positive("Task id must be a positive integer.");

export const taskListQuerySchema = z.object({
  status: z.enum(["all", "active", "completed"]).default("all"),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
