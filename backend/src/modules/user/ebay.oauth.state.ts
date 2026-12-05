import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Signed OAuth `state` for the eBay connect flow.
 *
 * eBay sends `state` back to our public callback unchanged. It must tell us
 * which RSL user started the flow and where to send them afterwards, and it
 * must be impossible to forge: otherwise anyone could craft a link that ties
 * a victim's eBay account to another RSL account, or bounce users to an
 * arbitrary site. So the backend creates it (only for a signed-in user),
 * signs it with HMAC-SHA256, and the callback rejects anything unsigned,
 * tampered with, expired, or pointing at a return URL we don't own.
 */

/** How long a connect link stays valid. */
const STATE_TTL_MS = 15 * 60 * 1000;

export interface EbayStatePayload {
  userId: string;
  returnUrl: string;
}

const b64url = (buf: Buffer) => buf.toString("base64url");

function hmacKey(secret: string): Buffer {
  // Derive a purpose-specific key so this signature can't be confused with any
  // other use of the same secret.
  return createHash("sha256").update(`rsl:ebay-oauth-state:${secret}`).digest();
}

function sign(data: string, secret: string): string {
  return b64url(createHmac("sha256", hmacKey(secret)).update(data).digest());
}

/**
 * Where users may be sent after connecting: the mobile app's own URL schemes,
 * RSL Cards web pages, and (outside production) local development URLs.
 */
export function isAllowedEbayReturnUrl(returnUrl: string, nodeEnv = process.env.NODE_ENV): boolean {
  let url: URL;
  try {
    url = new URL(returnUrl);
  } catch {
    return false;
  }
  const isProd = nodeEnv === "production";
  if (url.protocol === "rslcards:" || url.protocol === "com.rslcards.dealer:") return true;
  if (url.protocol === "https:") {
    return url.hostname === "rslcards.com" || url.hostname.endsWith(".rslcards.com");
  }
  if (!isProd) {
    if (url.protocol === "exp:" || url.protocol === "exps:") return true; // Expo Go / dev builds
    if (url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1")) return true;
  }
  return false;
}

export function createEbayState(payload: EbayStatePayload, secret: string, now = Date.now()): string {
  const body = b64url(
    Buffer.from(
      JSON.stringify({ u: payload.userId, r: payload.returnUrl, e: now + STATE_TTL_MS, n: b64url(randomBytes(9)) }),
    ),
  );
  return `${body}.${sign(body, secret)}`;
}

/** Returns the payload when the state is authentic, unexpired and points somewhere allowed; otherwise null. */
export function verifyEbayState(state: string | undefined | null, secret: string, now = Date.now()): EbayStatePayload | null {
  if (!state || typeof state !== "string") return null;
  const [body, signature, extra] = state.split(".");
  if (!body || !signature || extra !== undefined) return null;

  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof data.u !== "string" || typeof data.r !== "string" || typeof data.e !== "number") return null;
    if (now > data.e) return null;
    if (!isAllowedEbayReturnUrl(data.r)) return null;
    return { userId: data.u, returnUrl: data.r };
  } catch {
    return null;
  }
}
