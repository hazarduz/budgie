import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { decrypt, getSessionCookie, type SessionPayload } from "@/lib/session";
import type { Role, Theme } from "@prisma/client";

export interface CurrentUser {
  id: string;
  username: string;
  role: Role;
  theme: Theme;
  showEntryIcons: boolean;
  avatar: string | null;
  masterStartWith: number;
  sessionVersion: number;
}

/**
 * Loads the authenticated user once per request, verifying the JWT's
 * `sessionVersion` against the database so deleted accounts, role changes,
 * and password resets take effect immediately instead of waiting for cookie expiry.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = await getSessionCookie();
  const payload = await decrypt(token);
  if (!payload?.userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: {
      id: true,
      username: true,
      role: true,
      theme: true,
      showEntryIcons: true,
      avatar: true,
      masterStartWith: true,
      sessionVersion: true,
    },
  });
  if (!user) return null;

  const tokenVersion = payload.sessionVersion ?? 0;
  if (user.sessionVersion !== tokenVersion) return null;

  return {
    ...user,
    masterStartWith: Number(user.masterStartWith),
  };
});

export const getOptionalSession = cache(async (): Promise<SessionPayload | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  return {
    userId: user.id,
    username: user.username,
    role: user.role,
    sessionVersion: user.sessionVersion,
  };
});

export const verifySession = cache(async (): Promise<SessionPayload> => {
  const session = await getOptionalSession();
  if (!session?.userId) {
    redirect("/login");
  }
  return session;
});

export const requireAdmin = cache(async (): Promise<SessionPayload> => {
  const session = await verifySession();
  if (session.role !== "ADMIN") {
    redirect("/");
  }
  return session;
});
