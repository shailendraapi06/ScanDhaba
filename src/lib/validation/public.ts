import { z } from "zod";

export const CART_MAX_LINES = 50;
export const CART_MAX_QTY = 20;
export const ITEM_NOTE_MAX_LENGTH = 120;
export const ORDER_NOTE_MAX_LENGTH = 300;
export const CUSTOMER_NAME_MAX_LENGTH = 60;
export const CUSTOMER_PHONE_MAX_LENGTH = 20;
export const CUSTOMER_PHONE_REGEX = /^[0-9+()\-\s]{7,20}$/;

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

export const upiClaimBodySchema = z.object({
  slug: slugParamSchema,
  t: qrTokenParamSchema,
});

export const itemNoteSchema = z
  .string()
  .trim()
  .max(
    ITEM_NOTE_MAX_LENGTH,
    `Note must be ${ITEM_NOTE_MAX_LENGTH} characters or fewer.`
  );

export const customerPhoneSchema = z
  .string()
  .trim()
  .max(CUSTOMER_PHONE_MAX_LENGTH, "Please enter a valid phone number.")
  .refine(
    (val) => val === "" || CUSTOMER_PHONE_REGEX.test(val),
    "Please enter a valid phone number."
  );

const optionalTrimmedText = (maxLen: number) =>
  z
    .string()
    .trim()
    .max(maxLen)
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null));

export const placeOrderLineSchema = z.object({
  menu_item_id: z.string().uuid(),
  quantity: z.number().int().min(1).max(CART_MAX_QTY),
  note: optionalTrimmedText(ITEM_NOTE_MAX_LENGTH),
});

export const placeOrderBodySchema = z.object({
  slug: slugParamSchema,
  t: qrTokenParamSchema,
  items: z.array(placeOrderLineSchema).min(1).max(CART_MAX_LINES),
  note: optionalTrimmedText(ORDER_NOTE_MAX_LENGTH),
  customer_name: optionalTrimmedText(CUSTOMER_NAME_MAX_LENGTH),
  customer_phone: z
    .string()
    .trim()
    .max(CUSTOMER_PHONE_MAX_LENGTH)
    .nullable()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null))
    .refine(
      (val) => val === null || CUSTOMER_PHONE_REGEX.test(val),
      "Invalid phone number format."
    ),
});
