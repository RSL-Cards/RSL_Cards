import { describe, expect, it } from "bun:test";
import { bodyForLog, isBodyLogBlocked, maskToken, redactSecrets, REDACTED, urlForLog } from "./redact.js";

describe("redactSecrets", () => {
  it("masks credential fields at any depth and keeps the rest", () => {
    const out = redactSecrets({
      email: "dealer@example.com",
      password: "hunter2!",
      otp: "123456",
      tokens: { accessToken: "a.b.c", refreshToken: "r.e.f" },
      profile: { newPassword: "x", apiKey: "k", name: "Dealer" },
      items: [{ code: "999999", cardNumber: "#311" }],
    }) as any;
    expect(out.email).toBe("dealer@example.com");
    expect(out.password).toBe(REDACTED);
    expect(out.otp).toBe(REDACTED);
    expect(out.tokens).toBe(REDACTED);
    expect(out.profile.newPassword).toBe(REDACTED);
    expect(out.profile.apiKey).toBe(REDACTED);
    expect(out.profile.name).toBe("Dealer");
    expect(out.items[0].code).toBe(REDACTED);
    expect(out.items[0].cardNumber).toBe("#311");
  });
});

describe("bodyForLog", () => {
  it("never logs bodies for auth routes", () => {
    expect(isBodyLogBlocked("/v1/auth/login")).toBe(true);
    expect(isBodyLogBlocked("/v1/auth/login-with-otp?x=1")).toBe(true);
    expect(bodyForLog("/v1/auth/login", { email: "a@b.c", password: "pw" })).toBe("");
    expect(bodyForLog("/v1/auth/login", { tokens: { accessToken: "t" } })).toBe("");
  });

  it("masks secrets in other routes, including JSON strings", () => {
    const logged = bodyForLog("/v1/users/me", JSON.stringify({ name: "Dealer", password: "pw123456" }));
    expect(logged).toContain("Dealer");
    expect(logged).not.toContain("pw123456");
    expect(logged).toContain(REDACTED);
  });

  it("truncates long bodies", () => {
    const logged = bodyForLog("/v1/inventory", { notes: "x".repeat(1000) }, 50);
    expect(logged.length).toBe(53);
    expect(logged.endsWith("...")).toBe(true);
  });
});

describe("maskToken", () => {
  it("keeps only the last characters", () => {
    expect(maskToken("ExponentPushToken[abcdefghij123456]")).toBe("…23456]");
    expect(maskToken("short")).toBe(REDACTED);
    expect(maskToken(undefined)).toBe("(none)");
  });
});

describe("urlForLog", () => {
  it("masks credential query values and keeps the rest", () => {
    const logged = urlForLog("/v1/notifications/stream?token=eyJabc.def&since=10");
    expect(logged).not.toContain("eyJabc");
    expect(logged).toContain("since=10");
    expect(urlForLog("/v1/users/ebay/callback?code=v%5E1.1&state=abc")).not.toMatch(/v%5E1|abc/);
    expect(urlForLog("/v1/inventory")).toBe("/v1/inventory");
  });
});
