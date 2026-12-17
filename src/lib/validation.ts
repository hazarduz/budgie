import { z } from "zod";
import { DebtDirection, EntryType, Role } from "@prisma/client";

// Matches Prisma's Decimal(10, 2): max absolute value 99,999,999.99.
const MAX_DECIMAL = 99_999_999.99;

export const moneySchema = z
  .number({ error: "Enter a valid number." })
  .finite("Enter a valid number.")
  .min(-MAX_DECIMAL, "Amount is out of range.")
  .max(MAX_DECIMAL, "Amount is out of range.");

export const nonNegativeMoneySchema = z
  .number({ error: "Enter a valid number." })
  .finite("Enter a valid number.")
  .min(0, "Amount cannot be negative.")
  .max(MAX_DECIMAL, "Amount is out of range.");

export const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Choose a valid hex colour.");

export const isoDateSchema = z
  .string()
  .trim()
  .refine((val) => {
    if (!/^\d{4}-\d{2}-\d{2}/.test(val)) return false;
    const d = new Date(val);
    return !Number.isNaN(d.getTime());
  }, "Enter a valid date.");

export const entryInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(120, "Name is too long."),
  amount: moneySchema,
  type: z.nativeEnum(EntryType),
  categoryId: z.string().trim().min(1).nullable().optional(),
  accountId: z.string().trim().min(1).nullable().optional(),
  notes: z.string().trim().max(500, "Notes are too long.").nullable().optional(),
});

export const createEntrySchema = entryInputSchema.extend({
  monthId: z.string().trim().min(1, "Month is required."),
});

export const masterBillInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(120, "Name is too long."),
  amount: moneySchema,
  categoryId: z.string().trim().min(1).nullable().optional(),
  accountId: z.string().trim().min(1).nullable().optional(),
  notes: z.string().trim().max(500, "Notes are too long.").nullable().optional(),
});

export const updateMasterBillSchema = masterBillInputSchema.extend({
  active: z.boolean(),
});

export const tagInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(60, "Name is too long."),
  color: hexColorSchema,
});

export const christmasEntrySchema = z.object({
  recipient: z.string().trim().min(1, "Recipient is required.").max(100, "Recipient is too long."),
  item: z.string().trim().min(1, "Gift name is required.").max(120, "Gift name is too long."),
  amount: nonNegativeMoneySchema,
  notes: z.string().trim().max(500, "Notes are too long.").nullable().optional(),
});

export const birthdayInputSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(100, "Name is too long."),
  dateOfBirth: isoDateSchema,
  relationship: z.string().trim().max(60, "Relationship is too long.").nullable().optional(),
  notes: z.string().trim().max(500, "Notes are too long.").nullable().optional(),
});

export const debtInputSchema = z.object({
  direction: z.nativeEnum(DebtDirection),
  name: z.string().trim().min(1, "Name is required.").max(120, "Name is too long."),
  category: z.string().trim().max(60, "Category is too long.").nullable().optional(),
  amount: nonNegativeMoneySchema,
  monthlyPayment: nonNegativeMoneySchema.nullable().optional(),
  endDate: isoDateSchema.nullable().optional(),
  notes: z.string().trim().max(500, "Notes are too long.").nullable().optional(),
});

export const createUserSchema = z.object({
  username: z
    .string()
    .trim()
    .min(1, "Username is required.")
    .max(50, "Username is too long."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128, "Password is too long."),
  role: z.nativeEnum(Role),
});

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password is too long.");

export function firstValidationError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input.";
}
