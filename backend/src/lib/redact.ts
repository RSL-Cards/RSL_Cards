/**
 * Helpers for keeping credentials out of logs.
 *
 * Request and response bodies are useful when debugging, but they can carry
 * passwords, one-time codes and session tokens. Anything logged ends up in
 * CloudWatch, where it would let a reader sign in as the user. These helpers
 * decide what may be logged and mask the rest.
 */

/** Routes whose bodies are never logged: every field there is a credential or token. */
// /v1/events: app analytics batches arrive every few seconds and would drown the log.
const NO_BODY_LOG_PREFIXES = ["/v1/auth/", "/v1/users/me/push-token", "/v1/notifications/register-token", "/v1/events"];

/** Field names whose values are always masked, wherever they appear in a body. */
const SENSITIVE_KEY = /pass(word|code)?$|^pwd$|otp|^code$|token|secret|authorization|cookie|api[-_]?key|private[-_]?key|^signature$/i;

export const REDACTED = "[REDACTED]";

/** True when bodies for this path must not be logged at all. */
export function isBodyLogBlocked(path: string): boolean {
  const p = path.split("?")[0];
  return NO_BODY_LOG_PREFIXES.some((prefix) => p.startsWith(prefix));
}

/** Deep-copies `value`, replacing sensitive fields with "[REDACTED]". */
export function redactSecrets(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => redactSecrets(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SENSITIVE_KEY.test(key) ? REDACTED : redactSecrets(v, depth + 1);
  }
  return out;
}

/**
 * A short, safe string for the trace log, or "" when nothing should be logged.
 * Strings that look like JSON are parsed first so their fields get masked too.
 */
export function bodyForLog(path: string, body: unknown, maxLength = 300): string {
  if (body === undefined || body === null || isBodyLogBlocked(path)) return "";
  let value: unknown = body;
  if (typeof body === "string") {
    try {
      value = JSON.parse(body);
    } catch {
      // Plain text body: log it only if it doesn't look like a credential-bearing form.
      if (/password|otp|token|secret/i.test(body)) return REDACTED;
    }
  }
  let text: string;
  try {
    text = JSON.stringify(redactSecrets(value));
  } catch {
    return "";
  }
  if (!text) return "";
  return text.length > maxLength ? `${text.substring(0, maxLength)}...` : text;
}

/** Shows only the end of a token ("…a1b2c3") so logs can tell devices apart without exposing them. */
export function maskToken(token?: string | null): string {
  if (!token) return "(none)";
  return token.length <= 8 ? REDACTED : `…${token.slice(-6)}`;
}

/** Query parameters whose values are credentials (SSE ?token=, OAuth ?code= and ?state=). */
const SENSITIVE_QUERY = /^(token|access_token|code|state|otp|password|key)$/i;

/** The request path with credential query values masked, for logging. */
export function urlForLog(pathWithQuery: string): string {
  const q = pathWithQuery.indexOf("?");
  if (q === -1) return pathWithQuery;
  const params = new URLSearchParams(pathWithQuery.slice(q + 1));
  for (const key of Array.from(params.keys())) {
    if (SENSITIVE_QUERY.test(key)) params.set(key, REDACTED);
  }
  return `${pathWithQuery.slice(0, q)}?${params.toString()}`;
}
