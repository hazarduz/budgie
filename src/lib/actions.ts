"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { verifySession, requireAdmin } from "@/lib/dal";
import { provisionUserDefaults } from "@/lib/provision-user";
import { createSession, deleteSession } from "@/lib/session";
import { parseBackup } from "@/lib/backup";
import {
  birthdayInputSchema,
  christmasEntrySchema,
  createEntrySchema,
  createUserSchema,
  debtInputSchema,
  entryInputSchema,
  firstValidationError,
  masterBillInputSchema,
  moneySchema,
  nonNegativeMoneySchema,
  passwordSchema,
  tagInputSchema,
  updateMasterBillSchema,
} from "@/lib/validation";
import type { ThemePreference } from "@/lib/queries";
import { EntryType, Role, DebtDirection, Theme, Prisma } from "@prisma/client";

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export type UserActionResult = ActionResult;
export type AvatarActionResult = ActionResult;

function monthPath(year: number, month: number) {
  return `/months/${year}-${String(month).padStart(2, "0")}`;
}

function isUniqueConstraintError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}

function revalidateMonthViews(year?: number, month?: number) {
  if (year !== undefined && month !== undefined) {
    revalidatePath(monthPath(year, month));
  } else {
    revalidatePath("/months/[slug]", "page");
  }
  revalidatePath("/history");
  revalidatePath("/dashboard");
}

// ---------- Months ----------

async function activeMasterBillsAsEntries(
  userId: string
): Promise<Prisma.EntryUncheckedCreateWithoutMonthInput[]> {
  const bills = await prisma.masterBill.findMany({
    where: { userId, active: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return bills.map((b, index) => ({
    name: b.name,
    amount: b.amount,
    type: EntryType.DEBIT,
    categoryId: b.categoryId,
    accountId: b.accountId,
    notes: b.notes,
    paid: false,
    sortOrder: index,
  }));
}

export async function createMonth(
  year: number,
  month: number,
  options: { populateFromMaster: boolean }
) {
  const { userId } = await verifySession();

  if (!Number.isInteger(year) || year < 1900 || year > 2200 || !Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Invalid month.");
  }

  const existing = await prisma.month.findUnique({
    where: { userId_year_month: { userId, year, month } },
  });
  if (existing) {
    return { id: existing.id, year: existing.year, month: existing.month };
  }

  let entriesToCreate: Prisma.EntryUncheckedCreateWithoutMonthInput[] = [];
  let startWith: Prisma.Decimal | number = 0;

  if (options.populateFromMaster) {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { masterStartWith: true },
    });
    entriesToCreate = await activeMasterBillsAsEntries(userId);
    startWith = user.masterStartWith;
  }

  const created = await prisma.month.create({
    data: {
      userId,
      year,
      month,
      startWith,
      entries: { create: entriesToCreate },
    },
  });

  revalidateMonthViews(year, month);
  return { id: created.id, year: created.year, month: created.month };
}

export async function clearAndRefreshMonth(monthId: string): Promise<ActionResult> {
  const { userId } = await verifySession();
  const month = await prisma.month.findFirst({ where: { id: monthId, userId } });
  if (!month) return { ok: false, error: "Month not found." };

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { masterStartWith: true },
  });
  const entriesToCreate = await activeMasterBillsAsEntries(userId);

  await prisma.$transaction([
    prisma.entry.deleteMany({ where: { monthId } }),
    prisma.entry.createMany({
      data: entriesToCreate.map((e) => ({ ...e, monthId })),
    }),
    prisma.month.update({ where: { id: monthId }, data: { startWith: user.masterStartWith } }),
  ]);

  revalidateMonthViews(month.year, month.month);
  return { ok: true };
}

export async function updateMonthStartWith(
  monthId: string,
  startWith: number
): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = moneySchema.safeParse(startWith);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }

  const month = await prisma.month.findFirst({ where: { id: monthId, userId } });
  if (!month) return { ok: false, error: "Month not found." };

  await prisma.month.update({
    where: { id: monthId },
    data: { startWith: parsed.data },
  });

  revalidateMonthViews(month.year, month.month);
  return { ok: true };
}

// ---------- Entries ----------

async function findOwnedEntry(userId: string, entryId: string) {
  return prisma.entry.findFirst({
    where: { id: entryId, month: { userId } },
    include: { month: { select: { year: true, month: true } } },
  });
}

export async function createEntry(input: {
  monthId: string;
  name: string;
  amount: number;
  type: EntryType;
  categoryId?: string | null;
  accountId?: string | null;
  notes?: string | null;
}): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = createEntrySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }
  const data = parsed.data;

  const month = await prisma.month.findFirst({ where: { id: data.monthId, userId } });
  if (!month) return { ok: false, error: "Month not found." };

  if (data.categoryId) {
    const category = await prisma.category.findFirst({ where: { id: data.categoryId, userId } });
    if (!category) return { ok: false, error: "Category not found." };
  }
  if (data.accountId) {
    const account = await prisma.account.findFirst({ where: { id: data.accountId, userId } });
    if (!account) return { ok: false, error: "Account not found." };
  }

  const maxSort = await prisma.entry.aggregate({
    where: { monthId: data.monthId, type: data.type },
    _max: { sortOrder: true },
  });
  const nextSortOrder = (maxSort._max.sortOrder ?? -1) + 1;

  await prisma.entry.create({
    data: {
      monthId: data.monthId,
      name: data.name,
      amount: data.amount,
      type: data.type,
      categoryId: data.categoryId || null,
      accountId: data.accountId || null,
      notes: data.notes || null,
      sortOrder: nextSortOrder,
    },
  });

  revalidateMonthViews(month.year, month.month);
  return { ok: true };
}

export async function updateEntry(
  entryId: string,
  input: {
    name: string;
    amount: number;
    type: EntryType;
    categoryId?: string | null;
    accountId?: string | null;
    notes?: string | null;
  }
): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = entryInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }
  const data = parsed.data;

  const owned = await findOwnedEntry(userId, entryId);
  if (!owned) return { ok: false, error: "Entry not found." };

  if (data.categoryId) {
    const category = await prisma.category.findFirst({ where: { id: data.categoryId, userId } });
    if (!category) return { ok: false, error: "Category not found." };
  }
  if (data.accountId) {
    const account = await prisma.account.findFirst({ where: { id: data.accountId, userId } });
    if (!account) return { ok: false, error: "Account not found." };
  }

  await prisma.entry.update({
    where: { id: entryId },
    data: {
      name: data.name,
      amount: data.amount,
      type: data.type,
      categoryId: data.categoryId || null,
      accountId: data.accountId || null,
      notes: data.notes || null,
    },
  });

  revalidateMonthViews(owned.month.year, owned.month.month);
  return { ok: true };
}

export async function toggleEntryPaid(entryId: string, paid: boolean): Promise<ActionResult> {
  const { userId } = await verifySession();
  const owned = await findOwnedEntry(userId, entryId);
  if (!owned) return { ok: false, error: "Entry not found." };

  await prisma.entry.update({
    where: { id: entryId },
    data: { paid: Boolean(paid) },
  });

  revalidatePath(monthPath(owned.month.year, owned.month.month));
  return { ok: true };
}

export async function reorderEntries(
  monthId: string,
  orderedIds: string[]
): Promise<ActionResult> {
  const { userId } = await verifySession();
  const month = await prisma.month.findFirst({ where: { id: monthId, userId } });
  if (!month) return { ok: false, error: "Month not found." };

  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.entry.updateMany({ where: { id, monthId }, data: { sortOrder: index } })
    )
  );

  revalidatePath(monthPath(month.year, month.month));
  return { ok: true };
}

export async function deleteEntry(entryId: string): Promise<ActionResult> {
  const { userId } = await verifySession();
  const owned = await findOwnedEntry(userId, entryId);
  if (!owned) return { ok: false, error: "Entry not found." };

  await prisma.entry.delete({ where: { id: entryId } });
  revalidateMonthViews(owned.month.year, owned.month.month);
  return { ok: true };
}

// ---------- Master bills ----------

export async function updateMasterStartWith(value: number): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = moneySchema.safeParse(value);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }
  await prisma.user.update({ where: { id: userId }, data: { masterStartWith: parsed.data } });
  revalidatePath("/master");
  return { ok: true };
}

export async function createMasterBill(input: {
  name: string;
  amount: number;
  categoryId?: string | null;
  accountId?: string | null;
  notes?: string | null;
}): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = masterBillInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }
  const data = parsed.data;

  if (data.categoryId) {
    const category = await prisma.category.findFirst({ where: { id: data.categoryId, userId } });
    if (!category) return { ok: false, error: "Category not found." };
  }
  if (data.accountId) {
    const account = await prisma.account.findFirst({ where: { id: data.accountId, userId } });
    if (!account) return { ok: false, error: "Account not found." };
  }

  const maxSort = await prisma.masterBill.aggregate({
    where: { userId },
    _max: { sortOrder: true },
  });
  const nextSortOrder = (maxSort._max.sortOrder ?? -1) + 1;

  await prisma.masterBill.create({
    data: {
      userId,
      name: data.name,
      amount: data.amount,
      categoryId: data.categoryId || null,
      accountId: data.accountId || null,
      notes: data.notes || null,
      sortOrder: nextSortOrder,
    },
  });
  revalidatePath("/master");
  return { ok: true };
}

async function findOwnedMasterBill(userId: string, id: string) {
  return prisma.masterBill.findFirst({ where: { id, userId } });
}

export async function updateMasterBill(
  id: string,
  input: {
    name: string;
    amount: number;
    categoryId?: string | null;
    accountId?: string | null;
    notes?: string | null;
    active: boolean;
  }
): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = updateMasterBillSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }
  const data = parsed.data;

  const owned = await findOwnedMasterBill(userId, id);
  if (!owned) return { ok: false, error: "Bill not found." };

  if (data.categoryId) {
    const category = await prisma.category.findFirst({ where: { id: data.categoryId, userId } });
    if (!category) return { ok: false, error: "Category not found." };
  }
  if (data.accountId) {
    const account = await prisma.account.findFirst({ where: { id: data.accountId, userId } });
    if (!account) return { ok: false, error: "Account not found." };
  }

  await prisma.masterBill.update({
    where: { id },
    data: {
      name: data.name,
      amount: data.amount,
      categoryId: data.categoryId || null,
      accountId: data.accountId || null,
      notes: data.notes || null,
      active: data.active,
    },
  });
  revalidatePath("/master");
  return { ok: true };
}

export async function deleteMasterBill(id: string): Promise<ActionResult> {
  const { userId } = await verifySession();
  const owned = await findOwnedMasterBill(userId, id);
  if (!owned) return { ok: false, error: "Bill not found." };

  await prisma.masterBill.delete({ where: { id } });
  revalidatePath("/master");
  return { ok: true };
}

export async function reorderMasterBills(orderedIds: string[]): Promise<ActionResult> {
  const { userId } = await verifySession();
  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.masterBill.updateMany({ where: { id, userId }, data: { sortOrder: index } })
    )
  );
  revalidatePath("/master");
  return { ok: true };
}

// ---------- Categories ----------

export async function createCategory(name: string, color: string): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = tagInputSchema.safeParse({ name, color });
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }

  try {
    await prisma.category.create({
      data: { userId, name: parsed.data.name, color: parsed.data.color },
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return { ok: false, error: "A category with that name already exists." };
    }
    throw err;
  }

  revalidatePath("/settings/categories");
  revalidatePath("/master");
  revalidateMonthViews();
  return { ok: true };
}

export async function updateCategory(
  id: string,
  name: string,
  color: string
): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = tagInputSchema.safeParse({ name, color });
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }

  try {
    const updated = await prisma.category.updateMany({
      where: { id, userId },
      data: { name: parsed.data.name, color: parsed.data.color },
    });
    if (updated.count === 0) return { ok: false, error: "Category not found." };
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return { ok: false, error: "A category with that name already exists." };
    }
    throw err;
  }

  revalidatePath("/settings/categories");
  revalidatePath("/master");
  revalidateMonthViews();
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  const { userId } = await verifySession();
  await prisma.category.deleteMany({ where: { id, userId } });
  revalidatePath("/settings/categories");
  revalidatePath("/master");
  revalidateMonthViews();
  return { ok: true };
}

// ---------- Accounts ----------

export async function createAccount(name: string, color: string): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = tagInputSchema.safeParse({ name, color });
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }

  try {
    await prisma.account.create({
      data: { userId, name: parsed.data.name, color: parsed.data.color },
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return { ok: false, error: "An account with that name already exists." };
    }
    throw err;
  }

  revalidatePath("/settings/accounts");
  revalidatePath("/master");
  revalidateMonthViews();
  return { ok: true };
}

export async function updateAccount(
  id: string,
  name: string,
  color: string
): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = tagInputSchema.safeParse({ name, color });
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }

  try {
    const updated = await prisma.account.updateMany({
      where: { id, userId },
      data: { name: parsed.data.name, color: parsed.data.color },
    });
    if (updated.count === 0) return { ok: false, error: "Account not found." };
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return { ok: false, error: "An account with that name already exists." };
    }
    throw err;
  }

  revalidatePath("/settings/accounts");
  revalidatePath("/master");
  revalidateMonthViews();
  return { ok: true };
}

export async function deleteAccount(id: string): Promise<ActionResult> {
  const { userId } = await verifySession();
  await prisma.account.deleteMany({ where: { id, userId } });
  revalidatePath("/settings/accounts");
  revalidatePath("/master");
  revalidateMonthViews();
  return { ok: true };
}

// ---------- Christmas ----------

export async function updateChristmasBudget(budget: number): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = nonNegativeMoneySchema.safeParse(budget);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }

  await prisma.christmasSettings.upsert({
    where: { userId },
    update: { budget: parsed.data },
    create: { userId, budget: parsed.data },
  });
  revalidatePath("/christmas");
  return { ok: true };
}

export async function createChristmasEntry(input: {
  recipient: string;
  item: string;
  amount: number;
  notes?: string | null;
}): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = christmasEntrySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }
  const data = parsed.data;

  await prisma.christmasEntry.create({
    data: {
      userId,
      recipient: data.recipient,
      item: data.item,
      amount: data.amount,
      notes: data.notes || null,
    },
  });
  revalidatePath("/christmas");
  return { ok: true };
}

export async function updateChristmasEntry(
  id: string,
  input: { recipient: string; item: string; amount: number; notes?: string | null }
): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = christmasEntrySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }
  const data = parsed.data;

  const updated = await prisma.christmasEntry.updateMany({
    where: { id, userId },
    data: {
      recipient: data.recipient,
      item: data.item,
      amount: data.amount,
      notes: data.notes || null,
    },
  });
  if (updated.count === 0) return { ok: false, error: "Gift not found." };

  revalidatePath("/christmas");
  return { ok: true };
}

export async function toggleChristmasPurchased(
  id: string,
  purchased: boolean
): Promise<ActionResult> {
  const { userId } = await verifySession();
  await prisma.christmasEntry.updateMany({
    where: { id, userId },
    data: { purchased: Boolean(purchased) },
  });
  revalidatePath("/christmas");
  return { ok: true };
}

export async function deleteChristmasEntry(id: string): Promise<ActionResult> {
  const { userId } = await verifySession();
  await prisma.christmasEntry.deleteMany({ where: { id, userId } });
  revalidatePath("/christmas");
  return { ok: true };
}

// ---------- Birthdays ----------

export async function createBirthday(input: {
  name: string;
  dateOfBirth: string;
  relationship?: string | null;
  notes?: string | null;
}): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = birthdayInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }
  const data = parsed.data;

  await prisma.birthday.create({
    data: {
      userId,
      name: data.name,
      dateOfBirth: new Date(data.dateOfBirth),
      relationship: data.relationship || null,
      notes: data.notes || null,
    },
  });
  revalidatePath("/birthdays");
  return { ok: true };
}

export async function updateBirthday(
  id: string,
  input: {
    name: string;
    dateOfBirth: string;
    relationship?: string | null;
    notes?: string | null;
  }
): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = birthdayInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }
  const data = parsed.data;

  const updated = await prisma.birthday.updateMany({
    where: { id, userId },
    data: {
      name: data.name,
      dateOfBirth: new Date(data.dateOfBirth),
      relationship: data.relationship || null,
      notes: data.notes || null,
    },
  });
  if (updated.count === 0) return { ok: false, error: "Birthday not found." };

  revalidatePath("/birthdays");
  return { ok: true };
}

export async function deleteBirthday(id: string): Promise<ActionResult> {
  const { userId } = await verifySession();
  await prisma.birthday.deleteMany({ where: { id, userId } });
  revalidatePath("/birthdays");
  return { ok: true };
}

// ---------- Debts ----------

export async function createDebt(input: {
  direction: DebtDirection;
  name: string;
  category?: string | null;
  amount: number;
  monthlyPayment?: number | null;
  endDate?: string | null;
  notes?: string | null;
}): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = debtInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }
  const data = parsed.data;

  await prisma.debt.create({
    data: {
      userId,
      direction: data.direction,
      name: data.name,
      category: data.category || null,
      amount: data.amount,
      monthlyPayment: data.monthlyPayment ?? null,
      endDate: data.endDate ? new Date(data.endDate) : null,
      notes: data.notes || null,
    },
  });
  revalidatePath("/debts");
  return { ok: true };
}

export async function updateDebt(
  id: string,
  input: {
    direction: DebtDirection;
    name: string;
    category?: string | null;
    amount: number;
    monthlyPayment?: number | null;
    endDate?: string | null;
    notes?: string | null;
  }
): Promise<ActionResult> {
  const { userId } = await verifySession();
  const parsed = debtInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }
  const data = parsed.data;

  const updated = await prisma.debt.updateMany({
    where: { id, userId },
    data: {
      direction: data.direction,
      name: data.name,
      category: data.category || null,
      amount: data.amount,
      monthlyPayment: data.monthlyPayment ?? null,
      endDate: data.endDate ? new Date(data.endDate) : null,
      notes: data.notes || null,
    },
  });
  if (updated.count === 0) return { ok: false, error: "Debt not found." };

  revalidatePath("/debts");
  return { ok: true };
}

export async function toggleDebtSettled(id: string, settled: boolean): Promise<ActionResult> {
  const { userId } = await verifySession();
  await prisma.debt.updateMany({
    where: { id, userId },
    data: { settled: Boolean(settled) },
  });
  revalidatePath("/debts");
  return { ok: true };
}

export async function deleteDebt(id: string): Promise<ActionResult> {
  const { userId } = await verifySession();
  await prisma.debt.deleteMany({ where: { id, userId } });
  revalidatePath("/debts");
  return { ok: true };
}

// ---------- Users (admin only) ----------

export async function createUserAccount(input: {
  username: string;
  password: string;
  role: Role;
}): Promise<UserActionResult> {
  await requireAdmin();

  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }
  const { username, password, role } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { username } });
  if (existing) {
    return { ok: false, error: "That username is already taken." };
  }

  const passwordHash = await bcrypt.hash(password, 10);
  try {
    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { username, passwordHash, role },
      });
      await provisionUserDefaults(tx, user.id);
    });
  } catch (err) {
    if (isUniqueConstraintError(err)) {
      return { ok: false, error: "That username is already taken." };
    }
    throw err;
  }

  revalidatePath("/settings/users");
  return { ok: true };
}

export async function resetUserPassword(
  userId: string,
  newPassword: string
): Promise<UserActionResult> {
  const session = await requireAdmin();

  const parsed = passwordSchema.safeParse(newPassword);
  if (!parsed.success) {
    return { ok: false, error: firstValidationError(parsed.error) };
  }

  const passwordHash = await bcrypt.hash(parsed.data, 10);
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { passwordHash, sessionVersion: { increment: 1 } },
    select: { id: true, username: true, role: true, sessionVersion: true },
  });

  // If the admin reset their own password, keep their current browser signed in.
  if (updated.id === session.userId) {
    await createSession({
      userId: updated.id,
      username: updated.username,
      role: updated.role,
      sessionVersion: updated.sessionVersion,
    });
  }

  revalidatePath("/settings/users");
  return { ok: true };
}

export async function updateUserRole(userId: string, role: Role): Promise<UserActionResult> {
  const session = await requireAdmin();

  if (userId === session.userId && role !== Role.ADMIN) {
    return { ok: false, error: "You can't remove your own admin access." };
  }

  if (role !== Role.ADMIN) {
    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (target?.role === Role.ADMIN) {
      const adminCount = await prisma.user.count({ where: { role: Role.ADMIN } });
      if (adminCount <= 1) {
        return { ok: false, error: "Cannot remove the last admin account." };
      }
    }
  }

  await prisma.user.update({
    where: { id: userId },
    data: { role, sessionVersion: { increment: 1 } },
  });
  revalidatePath("/settings/users");
  return { ok: true };
}

export async function deleteUserAccount(userId: string): Promise<UserActionResult> {
  const session = await requireAdmin();

  if (userId === session.userId) {
    return { ok: false, error: "You can't delete your own account." };
  }

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (target?.role === Role.ADMIN) {
    const adminCount = await prisma.user.count({ where: { role: Role.ADMIN } });
    if (adminCount <= 1) {
      return { ok: false, error: "Cannot delete the last admin account." };
    }
  }

  await prisma.user.delete({ where: { id: userId } });
  revalidatePath("/settings/users");
  return { ok: true };
}

// ---------- Preferences ----------

export async function updateShowEntryIcons(value: boolean): Promise<ActionResult> {
  const { userId } = await verifySession();
  await prisma.user.update({ where: { id: userId }, data: { showEntryIcons: Boolean(value) } });
  revalidatePath("/settings/preferences");
  revalidatePath("/master");
  revalidateMonthViews();
  return { ok: true };
}

export async function updateTheme(value: ThemePreference): Promise<ActionResult> {
  const { userId } = await verifySession();
  const normalized = value.toUpperCase();
  if (normalized !== Theme.SYSTEM && normalized !== Theme.LIGHT && normalized !== Theme.DARK) {
    return { ok: false, error: "Invalid theme." };
  }
  await prisma.user.update({ where: { id: userId }, data: { theme: normalized as Theme } });
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------- Profile ----------

const MAX_AVATAR_DATA_URL_LENGTH = 2_000_000;

export async function updateAvatar(dataUrl: string): Promise<AvatarActionResult> {
  const { userId } = await verifySession();

  if (!/^data:image\/(png|jpe?g|gif|webp);base64,/.test(dataUrl)) {
    return { ok: false, error: "That doesn't look like an image." };
  }
  if (dataUrl.length > MAX_AVATAR_DATA_URL_LENGTH) {
    return { ok: false, error: "That image is too large." };
  }

  await prisma.user.update({ where: { id: userId }, data: { avatar: dataUrl } });
  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function removeAvatar(): Promise<AvatarActionResult> {
  const { userId } = await verifySession();
  await prisma.user.update({ where: { id: userId }, data: { avatar: null } });
  revalidatePath("/profile");
  revalidatePath("/", "layout");
  return { ok: true };
}

export interface ChangePasswordState {
  error?: string;
  success?: boolean;
}

export async function changeOwnPassword(
  _prevState: ChangePasswordState | undefined,
  formData: FormData
): Promise<ChangePasswordState> {
  const { userId } = await verifySession();

  const currentPassword = String(formData.get("currentPassword") ?? "");
  const newPassword = String(formData.get("newPassword") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!currentPassword || !newPassword) {
    return { error: "Fill in all fields." };
  }
  const parsedPassword = passwordSchema.safeParse(newPassword);
  if (!parsedPassword.success) {
    return { error: firstValidationError(parsedPassword.error) };
  }
  if (newPassword !== confirmPassword) {
    return { error: "New passwords don't match." };
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    return { error: "Something went wrong — try logging in again." };
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    return { error: "Current password is incorrect." };
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { passwordHash, sessionVersion: { increment: 1 } },
    select: { id: true, username: true, role: true, sessionVersion: true },
  });

  // Re-issue cookie for this browser while invalidating all other sessions.
  await createSession({
    userId: updated.id,
    username: updated.username,
    role: updated.role,
    sessionVersion: updated.sessionVersion,
  });

  return { success: true };
}

// ---------- Backup restore (admin only, or empty DB bootstrap) ----------

export interface RestoreState {
  error?: string;
}

export async function restoreBackup(
  _prevState: RestoreState | undefined,
  formData: FormData
): Promise<RestoreState> {
  const userCount = await prisma.user.count();
  if (userCount > 0) {
    await requireAdmin();
  }

  if (formData.get("confirm") !== "on") {
    return { error: "Please confirm you understand this replaces all existing data." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a backup file to restore." };
  }

  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    return { error: "That file isn't valid JSON." };
  }

  const parsed = parseBackup(raw);
  if (!parsed.ok) {
    return { error: parsed.error };
  }
  const data = parsed.data;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.user.deleteMany();

      await tx.user.createMany({
        data: data.users.map((u) => ({
          id: u.id,
          username: u.username,
          passwordHash: u.passwordHash,
          role: u.role,
          showEntryIcons: u.showEntryIcons,
          theme: u.theme,
          avatar: u.avatar,
          masterStartWith: u.masterStartWith,
          sessionVersion: u.sessionVersion,
          createdAt: new Date(u.createdAt),
        })),
      });
      await tx.category.createMany({
        data: data.categories.map((c) => ({
          id: c.id,
          userId: c.userId,
          name: c.name,
          color: c.color,
          isDefault: c.isDefault,
          sortOrder: c.sortOrder,
          createdAt: new Date(c.createdAt),
        })),
      });
      await tx.account.createMany({
        data: data.accounts.map((a) => ({
          id: a.id,
          userId: a.userId,
          name: a.name,
          color: a.color,
          sortOrder: a.sortOrder,
          createdAt: new Date(a.createdAt),
        })),
      });
      await tx.month.createMany({
        data: data.months.map((m) => ({
          id: m.id,
          userId: m.userId,
          year: m.year,
          month: m.month,
          startWith: m.startWith,
          createdAt: new Date(m.createdAt),
          updatedAt: new Date(m.updatedAt),
        })),
      });
      await tx.entry.createMany({
        data: data.entries.map((e) => ({
          id: e.id,
          monthId: e.monthId,
          name: e.name,
          amount: e.amount,
          type: e.type,
          categoryId: e.categoryId,
          accountId: e.accountId,
          notes: e.notes,
          paid: e.paid,
          sortOrder: e.sortOrder,
          createdAt: new Date(e.createdAt),
          updatedAt: new Date(e.updatedAt),
        })),
      });
      await tx.christmasSettings.createMany({
        data: data.christmasSettings.map((c) => ({
          id: c.id,
          userId: c.userId,
          budget: c.budget,
        })),
      });
      await tx.christmasEntry.createMany({
        data: data.christmasEntries.map((c) => ({
          id: c.id,
          userId: c.userId,
          recipient: c.recipient,
          item: c.item,
          amount: c.amount,
          purchased: c.purchased,
          notes: c.notes,
          sortOrder: c.sortOrder,
          createdAt: new Date(c.createdAt),
          updatedAt: new Date(c.updatedAt),
        })),
      });
      await tx.debt.createMany({
        data: data.debts.map((d) => ({
          id: d.id,
          userId: d.userId,
          direction: d.direction,
          name: d.name,
          category: d.category,
          amount: d.amount,
          monthlyPayment: d.monthlyPayment,
          endDate: d.endDate ? new Date(d.endDate) : null,
          settled: d.settled,
          notes: d.notes,
          sortOrder: d.sortOrder,
          createdAt: new Date(d.createdAt),
          updatedAt: new Date(d.updatedAt),
        })),
      });
      await tx.masterBill.createMany({
        data: data.masterBills.map((b) => ({
          id: b.id,
          userId: b.userId,
          name: b.name,
          amount: b.amount,
          categoryId: b.categoryId,
          accountId: b.accountId,
          notes: b.notes,
          active: b.active,
          sortOrder: b.sortOrder,
          createdAt: new Date(b.createdAt),
          updatedAt: new Date(b.updatedAt),
        })),
      });
      await tx.birthday.createMany({
        data: data.birthdays.map((b) => ({
          id: b.id,
          userId: b.userId,
          name: b.name,
          dateOfBirth: new Date(b.dateOfBirth),
          relationship: b.relationship,
          notes: b.notes,
          sortOrder: b.sortOrder,
          createdAt: new Date(b.createdAt),
          updatedAt: new Date(b.updatedAt),
        })),
      });
    });
  } catch (e) {
    return { error: `Restore failed: ${e instanceof Error ? e.message : "unknown error"}` };
  }

  await deleteSession();
  redirect("/login");
}
