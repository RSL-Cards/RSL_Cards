import type { Env } from "../../config/index.js";
import { emailTemplates } from "./email.templates.js";

export type EmailTemplateName =
  | "welcome"
  | "emailVerification"
  | "passwordReset"
  | "orderConfirmation"
  | "deliveryStatus"
  | "notificationAlert";

type SendEmailInput = {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
};

type EmailEnv = Env & {
  RESEND_FROM_EMAIL?: string;
  RESEND_FROM_NAME?: string;
  APP_WEB_URL?: string;
};
type ResendResponse = {
  id?: string;
  message?: string;
  error?: string;
};

// Resend accepts at most 10 requests per second per account. Background jobs can
// send many alerts in a row, so every send from this process is spaced at least
// MIN_SEND_INTERVAL_MS apart (5 per second), shared by all EmailService instances.
const MIN_SEND_INTERVAL_MS = 200;
const RATE_LIMIT_RETRY_FALLBACK_MS = 1000;
let nextSendAt = 0;

async function waitForSendSlot() {
  const now = Date.now();
  const slot = Math.max(now, nextSendAt);
  nextSendAt = slot + MIN_SEND_INTERVAL_MS;
  if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));
}

function retryAfterMs(response: Response) {
  const seconds = Number(response.headers.get("retry-after"));
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : RATE_LIMIT_RETRY_FALLBACK_MS;
}
export class EmailService {
  private readonly resendUrl = "https://api.resend.com/emails";

  constructor(private readonly env: EmailEnv) { }

  private get from() {
    return `${this.env.RESEND_FROM_NAME || "RSL Cards"} <${this.env.RESEND_FROM_EMAIL || "noreply@rslcardspro.com"}>`;
  }

  private get appWebUrl() {
    return this.env.APP_WEB_URL || "https://rslcardspro.com";
  }

  private ensureConfigured() {
    if (!this.env.RESEND_API_KEY) {
      throw new Error("RESEND_API_KEY is not configured");
    }
  }

async sendEmail(input: SendEmailInput) {
  console.log("📧 sendEmail() called");
  console.log("To:", input.to);
  console.log("Subject:", input.subject);

  this.ensureConfigured();

  console.log(
    "🔑 RESEND_API_KEY exists:",
    !!this.env.RESEND_API_KEY
  );
  console.log("📨 From:", this.from);

  const send = async () => {
    await waitForSendSlot();
    return fetch(this.resendUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: Array.isArray(input.to) ? input.to : [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        reply_to: input.replyTo,
      }),
    });
  };

  let response = await send();
  if (response.status === 429) {
    // Rate limited anyway (for example by another process): wait as told, then try once more.
    await new Promise((resolve) => setTimeout(resolve, retryAfterMs(response)));
    response = await send();
  }

const rawData: unknown = await response.json().catch(() => null);

const data: ResendResponse | null =
  typeof rawData === "object" && rawData !== null
    ? rawData as ResendResponse
    : null;

  console.log("📨 RESEND RESPONSE");
  console.log("Status:", response.status);
  console.log("Body:", JSON.stringify(data, null, 2));

  if (!response.ok) {
    const message =
      data?.message ||
      data?.error ||
      `Resend request failed with ${response.status}`;

    throw new Error(message);
  }

  return data;
}

  async sendWelcomeEmail(to: string, input: { displayName?: string | null } = {}) {
    const template = emailTemplates.welcome({
      displayName: input.displayName,
      appUrl: this.appWebUrl,
    });

    return this.sendEmail({ to, ...template });
  }

  async sendEmailVerification(
    to: string,
    input: { displayName?: string | null; token?: string; code?: string | null; verificationUrl?: string },
  ) {
    const verificationUrl =
      input.verificationUrl ||
      `${this.appWebUrl}/verify-email?token=${encodeURIComponent(input.token || "")}`;
    const template = emailTemplates.emailVerification({
      displayName: input.displayName,
      verificationUrl,
      code: input.code,
    });

    return this.sendEmail({ to, ...template });
  }

  async sendPasswordReset(
    to: string,
    input: {
      displayName?: string | null;
      otp?: string | null;
      token?: string;
      resetUrl?: string;
      expiresInMinutes?: number;
    },
  ) {
    const resetUrl =
      input.resetUrl ||
      (input.token
        ? `${this.appWebUrl}/reset-password?token=${encodeURIComponent(input.token)}`
        : null);
    const template = emailTemplates.passwordReset({
      displayName: input.displayName,
      resetUrl,
      otp: input.otp,
      expiresInMinutes: input.expiresInMinutes,
    });

    return this.sendEmail({ to, ...template });
  }

  async sendPasswordResetSuccess(
    to: string,
    input: { displayName?: string | null } = {},
  ) {
    const template = emailTemplates.passwordResetSuccess({
      displayName: input.displayName,
    });

    return this.sendEmail({ to, ...template });
  }

  async sendPasswordResetFailed(
    to: string,
    input: { displayName?: string | null; reason?: string } = {},
  ) {
    const template = emailTemplates.passwordResetFailed({
      displayName: input.displayName,
      reason: input.reason,
    });

    return this.sendEmail({ to, ...template });
  }

  async sendOrderConfirmation(
    to: string,
    input: {
      displayName?: string | null;
      orderId: string;
      itemName: string;
      total: string;
      orderUrl?: string | null;
    },
  ) {
    const template = emailTemplates.orderConfirmation(input);
    return this.sendEmail({ to, ...template });
  }

  async sendDeliveryStatusUpdate(
    to: string,
    input: {
      displayName?: string | null;
      orderId: string;
      status: string;
      trackingNumber?: string | null;
      trackingUrl?: string | null;
    },
  ) {
    const template = emailTemplates.deliveryStatus(input);
    return this.sendEmail({ to, ...template });
  }

  async sendNotificationAlert(
    to: string,
    input: {
      displayName?: string | null;
      alertTitle: string;
      alertBody: string;
      actionUrl?: string | null;
      actionText?: string | null;
    },
  ) {
    const template = emailTemplates.notificationAlert(input);
    return this.sendEmail({ to, ...template });
  }

  async sendTestEmail(templateName: EmailTemplateName, to: string, payload: any = {}) {
    if (templateName === "welcome") {
      return this.sendWelcomeEmail(to, payload);
    }

    if (templateName === "emailVerification") {
      return this.sendEmailVerification(to, {
        verificationUrl: payload.verificationUrl || `${this.appWebUrl}/verify-email?token=test-token`,
        code: payload.code || "123456",
        displayName: payload.displayName,
      });
    }

    if (templateName === "passwordReset") {
      return this.sendPasswordReset(to, {
        otp: payload.otp || "123456",
        displayName: payload.displayName,
        expiresInMinutes: payload.expiresInMinutes || 15,
      });
    }

    if (templateName === "orderConfirmation") {
      return this.sendOrderConfirmation(to, {
        displayName: payload.displayName,
        orderId: payload.orderId || "RSL-TEST-1001",
        itemName: payload.itemName || "2023 Panini Prizm Demo Card PSA 10",
        total: payload.total || "$149.00",
        orderUrl: payload.orderUrl || `${this.appWebUrl}/orders/RSL-TEST-1001`,
      });
    }

    return this.sendDeliveryStatusUpdate(to, {
      displayName: payload.displayName,
      orderId: payload.orderId || "RSL-TEST-1001",
      status: payload.status || "In transit",
      trackingNumber: payload.trackingNumber || "1Z999AA10123456784",
      trackingUrl: payload.trackingUrl || "https://www.ups.com/track",
    });
  }

  async sendCompRefreshReport(
    toEmail: string,
    data: Parameters<typeof emailTemplates.compRefreshReport>[0]
  ) {
    const { subject, html, text } = emailTemplates.compRefreshReport(data);
    return this.sendEmail({
      to: toEmail,
      subject,
      html,
      text,
    });
  }
}
