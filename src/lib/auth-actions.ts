"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession, deleteSession } from "@/lib/session";
import { provisionUserDefaults } from "@/lib/provision-user";
import { checkLoginRateLimit, clearLoginRateLimit, recordFailedLogin } from "@/lib/rate-limit";
import { createUserSchema, firstValidationError } from "@/lib/validation";
import { Role } from "@prisma/client";

export interface LoginState {
  error?: string;
}

// Precomputed dummy bcrypt hash (cost 10) used when a username isn't found so
// response timing doesn't trivially distinguish valid vs invalid usernames.
const DUMMY_BCRYPT_HASH =
  "$2b$10$CwTycUXWue0Thq9StjUM0uJ8h7l6f1m1e.6x6r.hC4u4O2mN6cE9K";

async function getClientKey(username: string): Promise<string> {
  const hdrs = await headers();
  const forwarded = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || hdrs.get("x-real-ip") || "local";
  return `${ip}:${username.toLowerCase()}`;
}

export async function registerFirstAdmin(
  _prevState: LoginState | undefined,
  formData: FormData
): Promise<LoginState> {
  const parsed = createUserSchema.safeParse({
    username: String(formData.get("username") ?? ""),
    password: String(formData.get("password") ?? ""),
    role: Role.ADMIN,
  });

  if (!parsed.success) {
    return { error: firstValidationError(parsed.error) };
  }

  const { username, password } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 10);

  let createdUser: { id: string; username: string; role: Role; sessionVersion: number };
  try {
    createdUser = await prisma.$transaction(async (tx) => {
      const userCount = await tx.user.count();
      if (userCount > 0) {
        throw new Error("ADMIN_EXISTS");
      }
      const user = await tx.user.create({
        data: { username, passwordHash, role: Role.ADMIN },
        select: { id: true, username: true, role: true, sessionVersion: true },
      });
      await provisionUserDefaults(tx, user.id);
      return user;
    });
  } catch (err) {
    if (err instanceof Error && err.message === "ADMIN_EXISTS") {
      return { error: "An admin account already exists — please log in instead." };
    }
    return { error: "Could not create account — please try again." };
  }

  await createSession({
    userId: createdUser.id,
    username: createdUser.username,
    role: createdUser.role,
    sessionVersion: createdUser.sessionVersion,
  });
  redirect("/");
}

export async function login(
  _prevState: LoginState | undefined,
  formData: FormData
): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!username || !password) {
    return { error: "Enter a username and password." };
  }

  const rateKey = await getClientKey(username);
  const limit = checkLoginRateLimit(rateKey);
  if (!limit.allowed) {
    const mins = Math.max(1, Math.ceil(limit.retryAfterSeconds / 60));
    return {
      error: `Too many failed sign-in attempts. Try again in ${mins} ${mins === 1 ? "minute" : "minutes"}.`,
    };
  }

  const user = await prisma.user.findUnique({ where: { username } });
  const hashToCheck = user?.passwordHash ?? DUMMY_BCRYPT_HASH;
  const valid = await bcrypt.compare(password, hashToCheck);

  if (!user || !valid) {
    recordFailedLogin(rateKey);
    return { error: "Invalid username or password." };
  }

  clearLoginRateLimit(rateKey);
  await createSession({
    userId: user.id,
    username: user.username,
    role: user.role,
    sessionVersion: user.sessionVersion,
  });
  redirect("/");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
