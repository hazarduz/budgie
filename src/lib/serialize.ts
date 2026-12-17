import type {
  Account,
  Birthday,
  Category,
  ChristmasEntry,
  Debt,
  DebtDirection,
  Entry,
  EntryType,
  MasterBill,
} from "@prisma/client";
import {
  calculateAge,
  daysUntilNextBirthday,
  estimateDebtPayoff,
  formatDDMMYYYY,
  isDateInCurrentYear,
} from "@/lib/format";

export interface PlainCategory {
  id: string;
  name: string;
  color: string;
}

export interface PlainAccount {
  id: string;
  name: string;
  color: string;
}

export interface PlainEntry {
  id: string;
  monthId: string;
  name: string;
  amount: number;
  type: EntryType;
  categoryId: string | null;
  category: PlainCategory | null;
  accountId: string | null;
  account: PlainAccount | null;
  notes: string | null;
  paid: boolean;
}

export interface PlainChristmasEntry {
  id: string;
  recipient: string;
  item: string;
  amount: number;
  purchased: boolean;
  notes: string | null;
}

export function serializeEntry(
  entry: Entry & { category: Category | null; account: Account | null }
): PlainEntry {
  return {
    id: entry.id,
    monthId: entry.monthId,
    name: entry.name,
    amount: Number(entry.amount),
    type: entry.type,
    categoryId: entry.categoryId,
    category: entry.category
      ? { id: entry.category.id, name: entry.category.name, color: entry.category.color }
      : null,
    accountId: entry.accountId,
    account: entry.account
      ? { id: entry.account.id, name: entry.account.name, color: entry.account.color }
      : null,
    notes: entry.notes,
    paid: entry.paid,
  };
}

export function serializeCategory(category: Category): PlainCategory {
  return { id: category.id, name: category.name, color: category.color };
}

export function serializeAccount(account: Account): PlainAccount {
  return { id: account.id, name: account.name, color: account.color };
}

export function serializeChristmasEntry(entry: ChristmasEntry): PlainChristmasEntry {
  return {
    id: entry.id,
    recipient: entry.recipient,
    item: entry.item,
    amount: Number(entry.amount),
    purchased: entry.purchased,
    notes: entry.notes,
  };
}

export interface PlainMasterBill {
  id: string;
  name: string;
  amount: number;
  categoryId: string | null;
  category: PlainCategory | null;
  accountId: string | null;
  account: PlainAccount | null;
  notes: string | null;
  active: boolean;
}

export function serializeMasterBill(
  bill: MasterBill & { category: Category | null; account: Account | null }
): PlainMasterBill {
  return {
    id: bill.id,
    name: bill.name,
    amount: Number(bill.amount),
    categoryId: bill.categoryId,
    category: bill.category
      ? { id: bill.category.id, name: bill.category.name, color: bill.category.color }
      : null,
    accountId: bill.accountId,
    account: bill.account
      ? { id: bill.account.id, name: bill.account.name, color: bill.account.color }
      : null,
    notes: bill.notes,
    active: bill.active,
  };
}

export interface PlainBirthday {
  id: string;
  name: string;
  dateOfBirth: string;
  formattedDateOfBirth: string;
  age: number;
  daysUntilBirthday: number;
  isToday: boolean;
  relationship: string | null;
  notes: string | null;
}

export function serializeBirthday(birthday: Birthday, asOf: Date = new Date()): PlainBirthday {
  const daysUntil = daysUntilNextBirthday(birthday.dateOfBirth, asOf);
  return {
    id: birthday.id,
    name: birthday.name,
    dateOfBirth: birthday.dateOfBirth.toISOString(),
    formattedDateOfBirth: formatDDMMYYYY(birthday.dateOfBirth),
    age: calculateAge(birthday.dateOfBirth, asOf),
    daysUntilBirthday: daysUntil,
    isToday: daysUntil === 0,
    relationship: birthday.relationship,
    notes: birthday.notes,
  };
}

export interface PlainDebt {
  id: string;
  direction: DebtDirection;
  name: string;
  category: string | null;
  amount: number;
  monthlyPayment: number | null;
  endDate: string | null;
  formattedEndDate: string | null;
  endingThisYear: boolean;
  estimatedPayoff: { months: number; label: string } | null;
  settled: boolean;
  notes: string | null;
}

export function serializeDebt(debt: Debt, asOf: Date = new Date()): PlainDebt {
  const amount = Number(debt.amount);
  const monthlyPayment = debt.monthlyPayment === null ? null : Number(debt.monthlyPayment);
  return {
    id: debt.id,
    direction: debt.direction,
    name: debt.name,
    category: debt.category,
    amount,
    monthlyPayment,
    endDate: debt.endDate ? debt.endDate.toISOString() : null,
    formattedEndDate: debt.endDate ? formatDDMMYYYY(debt.endDate) : null,
    endingThisYear: debt.endDate ? isDateInCurrentYear(debt.endDate, asOf) : false,
    estimatedPayoff: debt.settled ? null : estimateDebtPayoff(amount, monthlyPayment, asOf),
    settled: debt.settled,
    notes: debt.notes,
  };
}
