import { createHash, randomBytes } from "node:crypto";

export const EXPIRES_IN = 600;
export const POLL_INTERVAL = 5;
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const USER_CODE = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{10}$/;
const OPAQUE_TOKEN = /^[A-Za-z0-9_-]{43}$/;
export const ACTIVATION_PATH = "/overlay/ativar";
export const ACTIVATION_WEB_ORIGIN = "https://www.formuladota.com.br";
export const VERIFICATION_URL = ACTIVATION_WEB_ORIGIN + ACTIVATION_PATH;
export const ACTIVATION_LANDING_PATH = "/overlay#ativar";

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

export function getActivationOrigin(requestUrl: string, allowLocal = false): string {
  if (allowLocal) {
    const url = new URL(requestUrl);
    if ((url.protocol === "https:" || url.protocol === "http:") &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return url.origin;
  }
  // OpenNext can normalize the request URL at the Worker boundary. Do not
  // derive a CSRF allowlist or a redirect host from Host/forwarded headers.
  return ACTIVATION_WEB_ORIGIN;
}

export function isActivationOrigin(
  origin: string | null, requestUrl: string, fetchSite?: string | null, allowLocal = false,
): boolean {
  if (!origin || (fetchSite != null && fetchSite !== "same-origin")) return false;
  return origin === getActivationOrigin(requestUrl, allowLocal);
}

export function classifySubscription(value: boolean): { status: 200; active: true } | { status: 403; active: false } {
  return value ? { status: 200, active: true } : { status: 403, active: false };
}
