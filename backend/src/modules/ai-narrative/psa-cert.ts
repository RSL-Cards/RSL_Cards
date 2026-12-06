import { env } from "../../config/index.js";
import { redisAdapter } from "../../adapters/redis.adapter.js";
import { BadRequestError, InternalServerError, NotFoundError } from "../../errors/index.js";
import type { PsaCert } from "./psa-cert.mapping.js";

export { parseCertNumber, psaCertToCard } from "./psa-cert.mapping.js";

// PSA Public API: https://www.psacard.com/publicapi/documentation
const PSA_CERT_URL = "https://api.psacard.com/publicapi/cert/GetByCertNumber/";
const CERT_CACHE_TTL_SECONDS = 60 * 60 * 24 * 30; // a cert's label never changes
const MISS_CACHE_TTL_SECONDS = 60 * 60 * 24; // stops one unknown barcode burning daily quota
const REQUEST_TIMEOUT_MS = 8000;

/**
 * Looks up a PSA cert, using Redis so a slab scanned again doesn't spend PSA quota.
 * Throws NotFoundError when PSA has no record (often a BGS/SGC barcode), and a 500
 * when the token is missing or PSA rejects it.
 */
export async function fetchPsaCert(certNumber: string): Promise<PsaCert> {
  if (!env.PSA_API_TOKEN) {
    throw new InternalServerError("PSA lookups are not configured (PSA_API_TOKEN is empty)");
  }

  const cacheKey = `psa:cert:${certNumber}`;
  const cached = await redisAdapter.get(cacheKey);
  if (cached === "missing") throw notFound(certNumber);
  if (cached) {
    try {
      return JSON.parse(cached) as PsaCert;
    } catch {
      // fall through and refetch
    }
  }

  let res: Response;
  try {
    res = await fetch(PSA_CERT_URL + encodeURIComponent(certNumber), {
      headers: { Authorization: `bearer ${env.PSA_API_TOKEN}`, Accept: "application/json" },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err: any) {
    throw new InternalServerError(`PSA lookup failed: ${err?.name === "TimeoutError" ? "timed out" : err?.message}`);
  }

  // PSA documents 500 as "invalid credentials" (or their own server error) and 204 as an empty request.
  if (res.status === 500) throw new InternalServerError("PSA rejected the lookup (token invalid or PSA is down)");
  if (res.status === 204) throw new BadRequestError("Cert number missing");
  // 403 "Access to this API is limited to approved customers." means the PSA account behind
  // the token hasn't been approved for API access (request it at collectors-apis@collectors.com).
  if (res.status === 401 || res.status === 403) {
    throw new InternalServerError(`PSA refused the lookup (HTTP ${res.status}): account not approved for API access or token expired`);
  }
  if (!res.ok) throw new InternalServerError(`PSA lookup failed with HTTP ${res.status}`);

  const body: any = await res.json().catch(() => null);
  const cert: PsaCert | undefined = body?.PSACert;
  if (body?.IsValidRequest === false) throw new BadRequestError(`Not a valid PSA cert number: ${certNumber}`);
  if (!cert?.CertNumber || !cert.Subject) {
    await redisAdapter.set(cacheKey, "missing", MISS_CACHE_TTL_SECONDS);
    throw notFound(certNumber);
  }

  await redisAdapter.set(cacheKey, JSON.stringify(cert), CERT_CACHE_TTL_SECONDS);
  return cert;
}

function notFound(certNumber: string) {
  return new NotFoundError(`No PSA cert found for ${certNumber}. Only PSA slabs scan by barcode; tap Capture for other cards.`);
}
