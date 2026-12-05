import { describe, expect, it } from "bun:test";
import { createEbayState, isAllowedEbayReturnUrl, verifyEbayState } from "./ebay.oauth.state.js";

const SECRET = "test-secret-123456";

describe("eBay OAuth state", () => {
  it("round-trips a signed state", () => {
    const state = createEbayState({ userId: "user-1", returnUrl: "rslcards://oauth/ebay" }, SECRET);
    expect(verifyEbayState(state, SECRET)).toEqual({ userId: "user-1", returnUrl: "rslcards://oauth/ebay" });
  });

  it("rejects a state whose user was changed", () => {
    const state = createEbayState({ userId: "user-1", returnUrl: "rslcards://oauth/ebay" }, SECRET);
    const [body, sig] = state.split(".");
    const data = JSON.parse(Buffer.from(body, "base64url").toString());
    data.u = "attacker";
    const forged = `${Buffer.from(JSON.stringify(data)).toString("base64url")}.${sig}`;
    expect(verifyEbayState(forged, SECRET)).toBeNull();
  });

  it("rejects the old unsigned userId___returnUrl format", () => {
    expect(verifyEbayState("user-1___rslcards://oauth/ebay", SECRET)).toBeNull();
    expect(verifyEbayState("user-1", SECRET)).toBeNull();
    expect(verifyEbayState(undefined, SECRET)).toBeNull();
  });

  it("rejects a state signed with another secret", () => {
    const state = createEbayState({ userId: "user-1", returnUrl: "rslcards://oauth/ebay" }, "other-secret-999");
    expect(verifyEbayState(state, SECRET)).toBeNull();
  });

  it("rejects an expired state", () => {
    const issued = Date.now() - 16 * 60 * 1000;
    const state = createEbayState({ userId: "user-1", returnUrl: "rslcards://oauth/ebay" }, SECRET, issued);
    expect(verifyEbayState(state, SECRET)).toBeNull();
  });
});

describe("isAllowedEbayReturnUrl", () => {
  it("allows the app and RSL Cards web pages", () => {
    expect(isAllowedEbayReturnUrl("rslcards://oauth/ebay", "production")).toBe(true);
    expect(isAllowedEbayReturnUrl("com.rslcards.dealer://oauth/ebay", "production")).toBe(true);
    expect(isAllowedEbayReturnUrl("https://app.rslcards.com/settings", "production")).toBe(true);
    expect(isAllowedEbayReturnUrl("https://rslcards.com/", "production")).toBe(true);
  });

  it("blocks other sites and lookalike hosts", () => {
    expect(isAllowedEbayReturnUrl("https://evil.example/steal", "production")).toBe(false);
    expect(isAllowedEbayReturnUrl("https://rslcards.com.evil.example/", "production")).toBe(false);
    expect(isAllowedEbayReturnUrl("https://evilrslcards.com/", "production")).toBe(false);
    expect(isAllowedEbayReturnUrl("javascript:alert(1)", "production")).toBe(false);
    expect(isAllowedEbayReturnUrl("not a url", "production")).toBe(false);
  });

  it("allows local development URLs only outside production", () => {
    expect(isAllowedEbayReturnUrl("http://localhost:3011/settings", "development")).toBe(true);
    expect(isAllowedEbayReturnUrl("exp://192.168.1.5:8081/--/oauth/ebay", "development")).toBe(true);
    expect(isAllowedEbayReturnUrl("http://localhost:3011/settings", "production")).toBe(false);
    expect(isAllowedEbayReturnUrl("exp://192.168.1.5:8081/--/oauth/ebay", "production")).toBe(false);
  });
});
