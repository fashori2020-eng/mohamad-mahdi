import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

const DEVELOPMENT_SECRET = "local-only-maarej-session-key-change-before-deploy";

export function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be configured with at least 32 characters");
  }
  return DEVELOPMENT_SECRET;
}

export function generateOtp(): string {
  return String(randomInt(10000, 100000));
}

export function hashOtp(mobile: string, code: string): string {
  return createHmac("sha256", sessionSecret()).update(`${mobile}:${code}`).digest("hex");
}

export function secureEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
