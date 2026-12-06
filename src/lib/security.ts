import "server-only";

import {
  createHash,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "node:crypto";

const SALT_LENGTH = 16;
const KEY_LENGTH = 64;
const SCRYPT_OPTIONS = {
  N: 32_768,
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024,
};
const passwordHashPattern =
  /^scrypt\$32768\$([A-Za-z0-9_-]{22})\$([a-f0-9]{128})$/;

const deriveKey = (password: string, salt: Buffer): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS, (error, key) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(key);
    });
  });

export const hashPassword = async (password: string): Promise<string> => {
  const salt = randomBytes(SALT_LENGTH);
  const key = await deriveKey(password, salt);

  return `scrypt$32768$${salt.toString("base64url")}$${key.toString("hex")}`;
};

export const verifyPassword = async (
  password: string,
  encodedHash: string,
): Promise<boolean> => {
  const match = passwordHashPattern.exec(encodedHash);
  if (!match) {
    return false;
  }

  const salt = Buffer.from(match[1], "base64url");
  const expectedKey = Buffer.from(match[2], "hex");
  if (salt.length !== SALT_LENGTH || expectedKey.length !== KEY_LENGTH) {
    return false;
  }

  const actualKey = await deriveKey(password, salt);
  return timingSafeEqual(actualKey, expectedKey);
};

export const generateToken = (): string =>
  randomBytes(32).toString("base64url");

export const hashToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex");

type RateLimitAction = "login" | "registration" | "invite";

const rateLimits: Record<
  RateLimitAction,
  { maxAttempts: number; windowMs: number }
> = {
  login: { maxAttempts: 10, windowMs: 15 * 60 * 1000 },
  registration: { maxAttempts: 5, windowMs: 60 * 60 * 1000 },
  invite: { maxAttempts: 5, windowMs: 60 * 60 * 1000 },
};

const attempts = new Map<string, { count: number; expiresAt: number }>();
const MAX_RATE_LIMIT_ENTRIES = 10_000;
let lastRateLimitCleanup = 0;

export const isRateLimited = (
  requestHeaders: Headers,
  action: RateLimitAction,
): boolean => {
  const forwardedIp = requestHeaders
    .get("x-forwarded-for")
    ?.split(",")
    .at(-1)
    ?.trim();
  const ip = (
    requestHeaders.get("x-real-ip")?.trim() ||
    forwardedIp ||
    "unknown"
  ).slice(0, 128);
  const key = `${action}:${ip}`;
  const now = Date.now();
  if (
    attempts.size >= MAX_RATE_LIMIT_ENTRIES &&
    now - lastRateLimitCleanup >= 60_000
  ) {
    lastRateLimitCleanup = now;
    for (const [entryKey, entry] of attempts) {
      if (entry.expiresAt <= now) {
        attempts.delete(entryKey);
      }
    }
  }

  const current = attempts.get(key);
  if (!current || current.expiresAt <= now) {
    if (!current && attempts.size >= MAX_RATE_LIMIT_ENTRIES) {
      return true;
    }

    attempts.set(key, {
      count: 1,
      expiresAt: now + rateLimits[action].windowMs,
    });
    return false;
  }

  if (current.count >= rateLimits[action].maxAttempts) {
    return true;
  }

  current.count += 1;
  return false;
};

export const assertSameOrigin = (requestHeaders: Headers): void => {
  const origin = requestHeaders.get("origin");
  const host = (
    requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host")
  )
    ?.split(",")[0]
    .trim()
    .toLowerCase();

  if (!origin || origin.length > 2_048 || !host || host.length > 255) {
    throw new Error("Request origin could not be verified");
  }

  const forwardedProtocol = requestHeaders
    .get("x-forwarded-proto")
    ?.split(",")[0]
    .trim()
    .toLowerCase();
  const expectedProtocol =
    forwardedProtocol ??
    (process.env.NODE_ENV === "production" ? "https" : undefined);
  if (!URL.canParse(origin)) {
    throw new Error("Request origin could not be verified");
  }

  const parsedOrigin = new URL(origin);
  if (
    (parsedOrigin.protocol !== "https:" && parsedOrigin.protocol !== "http:") ||
    parsedOrigin.origin !== origin ||
    parsedOrigin.host.toLowerCase() !== host ||
    (expectedProtocol !== undefined &&
      parsedOrigin.protocol !== `${expectedProtocol}:`)
  ) {
    throw new Error("Request origin could not be verified");
  }
};
