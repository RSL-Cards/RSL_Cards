import { describe, expect, it, beforeAll } from "bun:test";
import { SignJWT, generateKeyPair, exportPKCS8, exportSPKI } from "jose";
import { generateTokens, verifyToken } from "./jwt";

const PUBLIC_SECRETS = [
  "development_secret_key",
  "PLACEHOLDER_RSA_PRIVATE_KEY_CHANGE_IN_AWS_SSM",
  "PLACEHOLDER_RSA_PUBLIC_KEY_CHANGE_IN_AWS_SSM",
];

function forge(secret: string) {
  return new SignJWT({ userId: "attacker-chosen-id", role: "super-admin", type: "access" })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("5m")
    .sign(new TextEncoder().encode(secret));
}

describe("verifyToken with RSA keys configured", () => {
  let env: any;

  beforeAll(async () => {
    const { privateKey, publicKey } = await generateKeyPair("RS256", { extractable: true });
    env = {
      NODE_ENV: "production",
      JWT_PRIVATE_KEY: await exportPKCS8(privateKey),
      JWT_PUBLIC_KEY: await exportSPKI(publicKey),
      JWT_ACCESS_EXPIRY: "15m",
      JWT_REFRESH_EXPIRY: "7d",
    };
  });

  it("accepts tokens it signed", async () => {
    const { accessToken, refreshToken } = await generateTokens({ userId: "u1", role: "dealer" } as any, env);
    expect((await verifyToken(accessToken, env)).userId).toBe("u1");
    expect((await verifyToken(refreshToken, env)).userId).toBe("u1");
  });

  for (const secret of PUBLIC_SECRETS) {
    it(`rejects a token signed with the public string "${secret}"`, async () => {
      await expect(verifyToken(await forge(secret), env)).rejects.toThrow();
    });
  }
});

describe("verifyToken without a real key", () => {
  it("refuses to fall back to the development secret in production", async () => {
    const env: any = { NODE_ENV: "production", JWT_PRIVATE_KEY: "PLACEHOLDER_RSA_PRIVATE_KEY_CHANGE_IN_AWS_SSM" };
    await expect(verifyToken(await forge("development_secret_key"), env)).rejects.toThrow();
  });

  it("still uses the development secret for local development", async () => {
    const env: any = { NODE_ENV: "development", JWT_PRIVATE_KEY: "" };
    expect((await verifyToken(await forge("development_secret_key"), env)).userId).toBe("attacker-chosen-id");
  });
});
