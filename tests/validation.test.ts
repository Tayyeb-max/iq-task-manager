import { describe, expect, it } from "vitest";
import { createTaskSchema, taskIdSchema, updateTaskSchema } from "@/lib/tasks/validation";

describe("createTaskSchema", () => {
  it("trims the title and defaults completed to false", () => {
    const result = createTaskSchema.parse({ title: "  Buy milk  " });
    expect(result).toEqual({ title: "Buy milk", completed: false });
  });

  it("rejects a missing or blank title", () => {
    expect(createTaskSchema.safeParse({}).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: "   " }).success).toBe(false);
  });

  it("rejects titles longer than 200 characters", () => {
    expect(createTaskSchema.safeParse({ title: "a".repeat(201) }).success).toBe(false);
    expect(createTaskSchema.safeParse({ title: "a".repeat(200) }).success).toBe(true);
  });

  it("stores an empty description as null", () => {
    expect(createTaskSchema.parse({ title: "x", description: "  " }).description).toBeNull();
  });

  it("rejects a non-boolean completed flag", () => {
    expect(createTaskSchema.safeParse({ title: "x", completed: "yes" }).success).toBe(false);
  });
});

describe("updateTaskSchema", () => {
  it("accepts a partial update", () => {
    expect(updateTaskSchema.parse({ completed: true })).toEqual({ completed: true });
  });

  it("keeps description undefined when it is not sent and null when cleared", () => {
    expect(updateTaskSchema.parse({ title: "x" }).description).toBeUndefined();
    expect(updateTaskSchema.parse({ description: "" }).description).toBeNull();
  });

  it("rejects an empty body", () => {
    expect(updateTaskSchema.safeParse({}).success).toBe(false);
  });
});

describe("taskIdSchema", () => {
  it("accepts positive integers given as strings", () => {
    expect(taskIdSchema.parse("42")).toBe(42);
  });

  it.each(["0", "-1", "1.5", "abc", ""])("rejects %j", (value) => {
    expect(taskIdSchema.safeParse(value).success).toBe(false);
  });
});
