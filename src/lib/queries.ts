import "server-only";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireAdmin, verifySession } from "@/lib/dal";
import { BACKUP_VERSION, type BackupData } from "@/lib/backup";
import { EntryType, Theme, type Prisma } from "@prisma/client";

export type ThemePreference = "system" | "light" | "dark";

// ---------- Months ----------

export async function getMonth(year: number, month: number) {
  const { userId } = await verifySession();
  return prisma.month.findUnique({
    where: { userId_year_month: { userId, year, month } },
    include: {
      entries: {
        include: { category: true, account: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });
}

export async function listMonthSummaries() {
  const { userId } = await verifySession();
  const months = await prisma.month.findMany({
    where: { userId },
    orderBy: [{ year: "desc" }, { month: "desc" }],
    select: { id: true, year: true, month: true, startWith: true },
  });

  if (months.length === 0) return [];

  const monthIds = months.map((m) => m.id);
  const grouped = await prisma.entry.groupBy({
    by: ["monthId", "type"],
    where: { monthId: { in: monthIds } },
    _sum: { amount: true },
    _count: { _all: true },
  });

  const totalsByMonth = new Map<
    string,
    { debits: number; planned: number; entryCount: number }
  >();
  for (const row of grouped) {
    const existing = totalsByMonth.get(row.monthId) ?? {
      debits: 0,
      planned: 0,
      entryCount: 0,
    };
    const sum = Number(row._sum.amount ?? 0);
    if (row.type === EntryType.DEBIT) {
      existing.debits += sum;
    } else {
      existing.planned += sum;
    }
    existing.entryCount += row._count._all;
    totalsByMonth.set(row.monthId, existing);
  }

  return months.map((m) => {
    const agg = totalsByMonth.get(m.id) ?? { debits: 0, planned: 0, entryCount: 0 };
    const startWith = Number(m.startWith);
    return {
      id: m.id,
      year: m.year,
      month: m.month,
      startWith,
      totalDebits: agg.debits,
      totalPlanned: agg.planned,
      leftAfterDebits: startWith - agg.debits,
      remainAfterSpends: startWith - agg.debits - agg.planned,
      entryCount: agg.entryCount,
    };
  });
}

export async function getMonthsForCsv(filter?: { year: number; month: number }) {
  const { userId } = await verifySession();
  return prisma.month.findMany({
    where: filter ? { userId, year: filter.year, month: filter.month } : { userId },
    orderBy: [{ year: "desc" }, { month: "desc" }],
    include: {
      entries: {
        include: { category: true, account: true },
        orderBy: [{ type: "asc" }, { sortOrder: "asc" }, { createdAt: "asc" }],
      },
    },
  });
}

// ---------- Master bills ----------

export async function listMasterBills() {
  const { userId } = await verifySession();
  return prisma.masterBill.findMany({
    where: { userId },
    include: { category: true, account: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
}

export async function getMasterStartWith(): Promise<number> {
  await verifySession();
  const user = await getCurrentUser();
  return user?.masterStartWith ?? 0;
}

// ---------- Categories & Accounts ----------

export async function listCategories() {
  const { userId } = await verifySession();
  return prisma.category.findMany({
    where: { userId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function listAccounts() {
  const { userId } = await verifySession();
  return prisma.account.findMany({
    where: { userId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

// ---------- Christmas ----------

export async function getChristmasSettings() {
  const { userId } = await verifySession();
  return prisma.christmasSettings.upsert({
    where: { userId },
    update: {},
    create: { userId, budget: 250 },
  });
}

export async function listChristmasEntries() {
  const { userId } = await verifySession();
  return prisma.christmasEntry.findMany({
    where: { userId },
    orderBy: [{ purchased: "asc" }, { createdAt: "desc" }],
  });
}

// ---------- Birthdays ----------

export async function listBirthdays() {
  const { userId } = await verifySession();
  return prisma.birthday.findMany({
    where: { userId },
    orderBy: [{ dateOfBirth: "asc" }, { createdAt: "asc" }],
  });
}

// ---------- Debts ----------

export async function listDebts() {
  const { userId } = await verifySession();
  return prisma.debt.findMany({
    where: { userId },
    orderBy: [{ settled: "asc" }, { createdAt: "asc" }],
  });
}

// ---------- Users (admin only) ----------

export async function listUsers() {
  await requireAdmin();
  return prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, username: true, role: true, createdAt: true },
  });
}

// ---------- Dashboard ----------

export interface DashboardFilters {
  year: number | null;
  month: number | null;
  categoryIds: string[];
  accountIds: string[];
}

export async function getDashboardFilterOptions() {
  const { userId } = await verifySession();
  const [years, categories, accounts] = await Promise.all([
    prisma.month.findMany({
      where: { userId },
      select: { year: true },
      distinct: ["year"],
      orderBy: { year: "desc" },
    }),
    prisma.category.findMany({
      where: { userId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.account.findMany({
      where: { userId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);
  return {
    years: years.map((y) => y.year),
    categories,
    accounts,
  };
}

export async function getDashboardData(filters: DashboardFilters) {
  const { userId } = await verifySession();

  const monthWhere: Prisma.MonthWhereInput = { userId };
  if (filters.year !== null) monthWhere.year = filters.year;
  if (filters.month !== null) monthWhere.month = filters.month;

  const entryWhere: Prisma.EntryWhereInput = {};
  if (filters.categoryIds.length > 0) entryWhere.categoryId = { in: filters.categoryIds };
  if (filters.accountIds.length > 0) entryWhere.accountId = { in: filters.accountIds };

  const months = await prisma.month.findMany({
    where: monthWhere,
    orderBy: [{ year: "asc" }, { month: "asc" }],
    include: {
      entries: {
        where: entryWhere,
        include: { category: true, account: true },
      },
    },
  });

  const trend = months.map((m) => {
    const outgoings = m.entries.reduce((sum, e) => sum + Number(e.amount), 0);
    const startWith = Number(m.startWith);
    return {
      year: m.year,
      month: m.month,
      startWith,
      outgoings,
      remaining: startWith - outgoings,
    };
  });

  const categoryTotals = new Map<string, { name: string; color: string; total: number }>();
  const accountTotals = new Map<string, { name: string; color: string; total: number }>();
  let uncategorizedTotal = 0;
  let untaggedTotal = 0;

  for (const m of months) {
    for (const e of m.entries) {
      const amount = Number(e.amount);
      if (e.category) {
        const existing = categoryTotals.get(e.category.id) ?? {
          name: e.category.name,
          color: e.category.color,
          total: 0,
        };
        existing.total += amount;
        categoryTotals.set(e.category.id, existing);
      } else {
        uncategorizedTotal += amount;
      }
      if (e.account) {
        const existing = accountTotals.get(e.account.id) ?? {
          name: e.account.name,
          color: e.account.color,
          total: 0,
        };
        existing.total += amount;
        accountTotals.set(e.account.id, existing);
      } else {
        untaggedTotal += amount;
      }
    }
  }

  const totalOutgoings = trend.reduce((sum, t) => sum + t.outgoings, 0);
  const totalIncomings = trend.reduce((sum, t) => sum + t.startWith, 0);

  return {
    trend,
    categoryBreakdown: [...categoryTotals.values()].sort((a, b) => b.total - a.total),
    accountBreakdown: [...accountTotals.values()].sort((a, b) => b.total - a.total),
    uncategorizedTotal,
    untaggedTotal,
    totals: {
      outgoings: totalOutgoings,
      incomings: totalIncomings,
      net: totalIncomings - totalOutgoings,
      avgMonthlySpend: trend.length > 0 ? totalOutgoings / trend.length : 0,
      monthCount: trend.length,
    },
  };
}

// ---------- Preferences & Profile (deduplicated via getCurrentUser) ----------

export async function getShowEntryIcons(): Promise<boolean> {
  await verifySession();
  const user = await getCurrentUser();
  return user?.showEntryIcons ?? true;
}

export async function getTheme(): Promise<ThemePreference> {
  const user = await getCurrentUser();
  return (user?.theme ?? Theme.SYSTEM).toLowerCase() as ThemePreference;
}

export async function getProfile() {
  await verifySession();
  const user = await getCurrentUser();
  if (!user) return null;
  return {
    username: user.username,
    role: user.role,
    avatar: user.avatar,
  };
}

// ---------- Backup export (admin only) ----------

export async function exportBackupData(): Promise<BackupData> {
  await requireAdmin();

  const [
    users,
    categories,
    accounts,
    months,
    entries,
    christmasSettings,
    christmasEntries,
    debts,
    masterBills,
    birthdays,
  ] = await Promise.all([
    prisma.user.findMany(),
    prisma.category.findMany(),
    prisma.account.findMany(),
    prisma.month.findMany(),
    prisma.entry.findMany(),
    prisma.christmasSettings.findMany(),
    prisma.christmasEntry.findMany(),
    prisma.debt.findMany(),
    prisma.masterBill.findMany(),
    prisma.birthday.findMany(),
  ]);

  return {
    app: "budgie",
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    users: users.map((u) => ({
      id: u.id,
      username: u.username,
      passwordHash: u.passwordHash,
      role: u.role,
      showEntryIcons: u.showEntryIcons,
      theme: u.theme,
      avatar: u.avatar,
      masterStartWith: Number(u.masterStartWith),
      sessionVersion: u.sessionVersion,
      createdAt: u.createdAt.toISOString(),
    })),
    categories: categories.map((c) => ({
      id: c.id,
      userId: c.userId,
      name: c.name,
      color: c.color,
      isDefault: c.isDefault,
      sortOrder: c.sortOrder,
      createdAt: c.createdAt.toISOString(),
    })),
    accounts: accounts.map((a) => ({
      id: a.id,
      userId: a.userId,
      name: a.name,
      color: a.color,
      sortOrder: a.sortOrder,
      createdAt: a.createdAt.toISOString(),
    })),
    months: months.map((m) => ({
      id: m.id,
      userId: m.userId,
      year: m.year,
      month: m.month,
      startWith: Number(m.startWith),
      createdAt: m.createdAt.toISOString(),
      updatedAt: m.updatedAt.toISOString(),
    })),
    entries: entries.map((e) => ({
      id: e.id,
      monthId: e.monthId,
      name: e.name,
      amount: Number(e.amount),
      type: e.type,
      categoryId: e.categoryId,
      accountId: e.accountId,
      notes: e.notes,
      paid: e.paid,
      sortOrder: e.sortOrder,
      createdAt: e.createdAt.toISOString(),
      updatedAt: e.updatedAt.toISOString(),
    })),
    christmasSettings: christmasSettings.map((c) => ({
      id: c.id,
      userId: c.userId,
      budget: Number(c.budget),
    })),
    christmasEntries: christmasEntries.map((c) => ({
      id: c.id,
      userId: c.userId,
      recipient: c.recipient,
      item: c.item,
      amount: Number(c.amount),
      purchased: c.purchased,
      notes: c.notes,
      sortOrder: c.sortOrder,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    })),
    debts: debts.map((d) => ({
      id: d.id,
      userId: d.userId,
      direction: d.direction,
      name: d.name,
      category: d.category,
      amount: Number(d.amount),
      monthlyPayment: d.monthlyPayment === null ? null : Number(d.monthlyPayment),
      endDate: d.endDate ? d.endDate.toISOString() : null,
      settled: d.settled,
      notes: d.notes,
      sortOrder: d.sortOrder,
      createdAt: d.createdAt.toISOString(),
      updatedAt: d.updatedAt.toISOString(),
    })),
    masterBills: masterBills.map((b) => ({
      id: b.id,
      userId: b.userId,
      name: b.name,
      amount: Number(b.amount),
      categoryId: b.categoryId,
      accountId: b.accountId,
      notes: b.notes,
      active: b.active,
      sortOrder: b.sortOrder,
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
    })),
    birthdays: birthdays.map((b) => ({
      id: b.id,
      userId: b.userId,
      name: b.name,
      dateOfBirth: b.dateOfBirth.toISOString(),
      relationship: b.relationship,
      notes: b.notes,
      sortOrder: b.sortOrder,
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
    })),
  };
}
