import { createHash, randomBytes } from "node:crypto";

export const EXPIRES_IN = 600;
export const POLL_INTERVAL = 5;
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const USER_CODE = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{10}$/;
const OPAQUE_TOKEN = /^[A-Za-z0-9_-]{43}$/;
export const ACTIVATION_PATH = "/overlay/ativar";
export const VERIFICATION_URL = "https://www.formuladota.com.br" + ACTIVATION_PATH;

export const newToken = () => randomBytes(32).toString("base64url");

export function newUserCode(): string {
  return Array.from(randomBytes(10), (b) => ALPHABET[b & 31]!).join("");
}

export function readUserCode(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 20) return null;
  const clean = value.trim().toUpperCase().replace(/[\s-]/g, "");
  return USER_CODE.test(clean) ? clean : null;
}

export function readToken(input: unknown): string | null {
  return typeof input === "string" && OPAQUE_TOKEN.test(input) ? input : null;
}

export function readBearer(header: string | null): string | null {
  return header?.startsWith("Bearer ") ? readToken(header.slice(7)) : null;
}

export function hashCode(purpose: "device" | "user" | "bearer", value: string): string {
  return createHash("sha256").update("formuladota-overlay-v1:" + purpose + ":" + value).digest("hex");
}

export function isActivationOrigin(origin: string | null, requestUrl: string): boolean {
  if (!origin) return false;
  const trusted = new URL(requestUrl);
  if (trusted.protocol !== "https:" && trusted.hostname !== "localhost" && trusted.hostname !== "127.0.0.1") return false;
  return origin === trusted.origin;
}

export function classifySubscription(value: boolean): { status: 200; active: true } | { status: 403; active: false } {
  return value ? { status: 200, active: true } : { status: 403, active: false };
}
