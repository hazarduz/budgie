import type { Prisma, PrismaClient } from "@prisma/client";
import { DEFAULT_CATEGORIES } from "@/lib/categories";

type DbClient = PrismaClient | Prisma.TransactionClient;

export async function provisionUserDefaults(db: DbClient, userId: string) {
  await db.category.createMany({
    data: DEFAULT_CATEGORIES.map(({ name, color }, i) => ({
      userId,
      name,
      color,
      isDefault: true,
      sortOrder: i,
    })),
  });

  await db.christmasSettings.create({
    data: { userId, budget: 250 },
  });
}
