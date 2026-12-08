import { afterEach, describe, expect, test } from "bun:test";
import { EmailService } from "./email.service.js";

const realFetch = globalThis.fetch;
const service = new EmailService({ RESEND_API_KEY: "test-key" } as any);
const email = { to: "dealer@example.com", subject: "Test", html: "<p>Hi</p>" };

function ok() {
  return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("EmailService rate limiting", () => {
  test("spaces back-to-back sends so bulk alerts stay under the provider's limit", async () => {
    const sentAt: number[] = [];
    globalThis.fetch = (async () => {
      sentAt.push(Date.now());
      return ok();
    }) as any;

    await Promise.all([service.sendEmail(email), service.sendEmail(email), service.sendEmail(email)]);

    expect(sentAt.length).toBe(3);
    sentAt.sort((a, b) => a - b);
    // 200 ms apart; allow a little timer slack.
    expect(sentAt[1] - sentAt[0]).toBeGreaterThanOrEqual(190);
    expect(sentAt[2] - sentAt[1]).toBeGreaterThanOrEqual(190);
  });

  test("waits and retries once when the provider still answers 429", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      if (calls === 1) {
        return new Response(JSON.stringify({ message: "Too many requests" }), {
          status: 429,
          headers: { "retry-after": "1" },
        });
      }
      return ok();
    }) as any;

    const result = await service.sendEmail(email);
    expect(calls).toBe(2);
    expect(result?.id).toBe("email_1");
  });

  test("gives up after one retry and reports the provider's message", async () => {
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      return new Response(JSON.stringify({ message: "Too many requests" }), {
        status: 429,
        headers: { "retry-after": "1" },
      });
    }) as any;

    await expect(service.sendEmail(email)).rejects.toThrow("Too many requests");
    expect(calls).toBe(2);
  });
});
