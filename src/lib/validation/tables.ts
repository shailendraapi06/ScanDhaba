import { z } from "zod";

const uuidSchema = z
  .string()
  .uuid("Invalid table selected. Please refresh and try again.");

export const tableLabelSchema = z
  .string()
  .trim()
  .min(1, "Table name is required.")
  .max(30, "Table name must be 30 characters or fewer.");

export const generateTablesSchema = z.object({
  count: z
    .number({ message: "Enter a number between 1 and 100." })
    .int("Table count must be a whole number.")
    .min(1, "Enter at least 1 table.")
    .max(100, "You can generate up to 100 tables at a time."),
});

export const renameTableSchema = z.object({
  id: uuidSchema,
  label: tableLabelSchema,
});

export const tableIdSchema = z.object({
  id: uuidSchema,
});
