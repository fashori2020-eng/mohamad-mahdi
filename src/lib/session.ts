import { createHmac } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type Role, type User } from "@/db/schema";
import { secureEqual, sessionSecret } from "@/lib/security";

const COOKIE_NAME = "maarej_session";
const MAX_AGE = 60 * 60 * 24 * 30;

function sign(value: string) {
  return createHmac("sha256", sessionSecret()).update(value).digest("hex");
}

export async function createSession(userId: number) {
  const expires = Date.now() + MAX_AGE * 1000;
  const payload = `${userId}.${expires}`;
  const token = `${payload}.${sign(payload)}`;
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export const getCurrentUser = cache(async (): Promise<User | null> => {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [rawId, rawExpires, signature] = parts;
  if (!secureEqual(sign(`${rawId}.${rawExpires}`), signature)) return null;
  if (!/^\d+$/.test(rawId) || !/^\d+$/.test(rawExpires)) return null;
  if (Number(rawExpires) < Date.now()) return null;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id < 1) return null;
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0]?.isActive ? rows[0] : null;
});

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHENTICATED");
  }
  return user;
}

export async function requireRole(...roles: Role[]): Promise<User> {
  const user = await requireUser();
  if (!roles.includes(user.role)) {
    throw new Error("FORBIDDEN");
  }
  return user;
}

export function roleLabel(role: Role): string {
  switch (role) {
    case "manager":
      return "مدیر مجموعه";
    case "teacher":
      return "استاد";
    case "student":
      return "قرآن‌آموز";
    case "parent":
      return "ولی قرآن‌آموز";
    default:
      return "کاربر";
  }
}

export function roleHome(role: Role): string {
  return "/dashboard";
}
