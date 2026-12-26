import { z } from "zod";

export const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Please enter your email address.")
    .email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
});

export type LoginInput = z.infer<typeof loginSchema>;

function hasAtMostTwoDecimals(value: number): boolean {
  return Math.abs(Math.round(value * 100) - value * 100) < 1e-6;
}

const percentSchema = z
  .number({ message: "Please enter a valid percentage." })
  .finite("Please enter a valid percentage.")
  .min(0, "Must be between 0 and 100.")
  .max(100, "Must be between 0 and 100.")
  .refine(hasAtMostTwoDecimals, "Use up to 2 decimal places.");

export const phoneSchema = z
  .string()
  .trim()
  .max(20, "Phone number must be 20 characters or fewer.")
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null));

export const addressSchema = z
  .string()
  .trim()
  .max(200, "Address must be 200 characters or fewer.")
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null));

export const settingsSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Restaurant name is required.")
      .max(80, "Restaurant name must be 80 characters or fewer."),
    logo_url: z
      .string()
      .trim()
      .max(500, "Logo URL is too long.")
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null))
      .refine(
        (val) => {
          if (!val) return true;
          try {
            const parsed = new URL(val);
            return parsed.protocol === "https:" || parsed.protocol === "http:";
          } catch {
            return false;
          }
        },
        { message: "Logo URL is invalid." }
      ),
    phone: phoneSchema,
    address: addressSchema,
    upi_id: z
      .string()
      .trim()
      .max(60, "UPI ID must be 60 characters or fewer.")
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
    online_payment_enabled: z.boolean(),
    counter_payment_enabled: z.boolean(),
    tax_enabled: z.boolean(),
    tax_percent: percentSchema,
    prices_include_tax: z.boolean(),
    service_charge_percent: percentSchema,
    accept_orders: z.boolean(),
    require_approval: z.boolean(),
    sound_alerts: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (!data.online_payment_enabled && !data.counter_payment_enabled) {
      ctx.addIssue({
        code: "custom",
        path: ["counter_payment_enabled"],
        message:
          "Keep at least one payment option on (Online payment or Pay at counter).",
      });
    }

    if (data.online_payment_enabled) {
      if (!data.upi_id) {
        ctx.addIssue({
          code: "custom",
          path: ["upi_id"],
          message: "Enter your UPI ID to turn on online UPI payments.",
        });
      } else if (!UPI_ID_REGEX.test(data.upi_id)) {
        ctx.addIssue({
          code: "custom",
          path: ["upi_id"],
          message: "Enter a valid UPI ID (for example: name@okicici).",
        });
      }
    } else if (data.upi_id && !UPI_ID_REGEX.test(data.upi_id)) {
      ctx.addIssue({
        code: "custom",
        path: ["upi_id"],
        message: "Enter a valid UPI ID (for example: name@okicici).",
      });
    }
  });

export type SettingsFormValues = z.input<typeof settingsSchema>;
export type SettingsParsedValues = z.output<typeof settingsSchema>;

export const changePasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, "Password must be at least 8 characters long.")
      .max(128, "Password is too long."),
    confirmPassword: z.string().min(1, "Please confirm your new password."),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
