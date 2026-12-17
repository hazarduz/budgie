import { NextRequest, NextResponse } from "next/server";
import { getOptionalSession } from "@/lib/dal";
import { getMonthsForCsv } from "@/lib/queries";
import { csvEscape } from "@/lib/format";
import { monthSlug, parseMonthSlug } from "@/lib/months";
import { EntryType } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getOptionalSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const monthParam = req.nextUrl.searchParams.get("month");
  let filter: { year: number; month: number } | undefined;
  if (monthParam) {
    const parsed = parseMonthSlug(monthParam);
    if (!parsed) {
      return NextResponse.json({ error: "Invalid month format (expected YYYY-MM)." }, { status: 400 });
    }
    filter = parsed;
  }

  const months = await getMonthsForCsv(filter);

  const lines: string[] = [
    ["Month", "Start With", "Section", "Name", "Amount", "Category", "Account", "Paid", "Notes"]
      .map(csvEscape)
      .join(","),
  ];

  for (const m of months) {
    const slug = monthSlug({ year: m.year, month: m.month });
    const startWith = Number(m.startWith).toFixed(2);
    if (m.entries.length === 0) {
      lines.push([slug, startWith, "", "", "", "", "", "", ""].map(csvEscape).join(","));
      continue;
    }
    for (const e of m.entries) {
      lines.push(
        [
          slug,
          startWith,
          e.type === EntryType.DEBIT ? "Monthly Debit" : "Planned Spend",
          e.name,
          Number(e.amount).toFixed(2),
          e.category?.name ?? "",
          e.account?.name ?? "",
          e.paid ? "Yes" : "No",
          e.notes ?? "",
        ]
          .map(csvEscape)
          .join(",")
      );
    }
  }

  const suffix = filter ? monthSlug(filter) : `all-${new Date().toISOString().slice(0, 10)}`;
  const filename = `budgie-${suffix}.csv`;

  return new NextResponse(lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
