import { describe, expect, it } from "vitest";
import {
  birthdayInputSchema,
  createUserSchema,
  entryInputSchema,
  tagInputSchema,
} from "@/lib/validation";
import { EntryType, Role } from "@prisma/client";

describe("validation schemas", () => {
  it("validates entry inputs and enforces Decimal(10, 2) bounds", () => {
    expect(
      entryInputSchema.safeParse({ name: "Rent", amount: 850, type: EntryType.DEBIT }).success
    ).toBe(true);
    expect(
      entryInputSchema.safeParse({ name: "   ", amount: 850, type: EntryType.DEBIT }).success
    ).toBe(false);
    expect(
      entryInputSchema.safeParse({ name: "Huge", amount: 1e10, type: EntryType.DEBIT }).success
    ).toBe(false);
    expect(
      entryInputSchema.safeParse({ name: "Bad", amount: Number.NaN, type: EntryType.DEBIT }).success
    ).toBe(false);
  });

  it("validates hex colors for categories and accounts", () => {
    expect(tagInputSchema.safeParse({ name: "Bills", color: "#0d9488" }).success).toBe(true);
    expect(tagInputSchema.safeParse({ name: "Bills", color: "red" }).success).toBe(false);
  });

  it("validates ISO dates for birthdays", () => {
    expect(
      birthdayInputSchema.safeParse({ name: "Mum", dateOfBirth: "1965-04-12" }).success
    ).toBe(true);
    expect(
      birthdayInputSchema.safeParse({ name: "Mum", dateOfBirth: "not-a-date" }).success
    ).toBe(false);
  });

  it("enforces minimum password length on user creation", () => {
    expect(
      createUserSchema.safeParse({ username: "alex", password: "short", role: Role.STANDARD }).success
    ).toBe(false);
    expect(
      createUserSchema.safeParse({
        username: "alex",
        password: "strong-password",
        role: Role.STANDARD,
      }).success
    ).toBe(true);
  });
});
