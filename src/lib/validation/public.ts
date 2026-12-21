import { z } from "zod";

export const CART_MAX_LINES = 50;
export const CART_MAX_QTY = 20;
export const ITEM_NOTE_MAX_LENGTH = 120;

export const slugParamSchema = z
  .string()
  .min(1)
  .max(60)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

export const qrTokenParamSchema = z
  .string()
  .regex(/^[A-Za-z0-9]{24,64}$/);

export const publicMenuQuerySchema = z.object({
  slug: slugParamSchema,
  t: qrTokenParamSchema,
});

export const itemNoteSchema = z
  .string()
  .trim()
  .max(ITEM_NOTE_MAX_LENGTH, `Note must be ${ITEM_NOTE_MAX_LENGTH} characters or fewer.`);
