import { NotImplementedError } from "../../errors/index.js";
import { UserService } from "./user.service.js";
import { AuthError } from "../../lib/errors.js";

export class UserController {
  constructor(private readonly service: UserService) {}

  private getUserId(request: Request): string {
    const userId = request.headers.get("x-user-id");
    if (!userId) {
      throw AuthError.unauthorized("User ID not found in request headers");
    }
    return userId;
  }

  onboarding = async ({ request, body }: { request: Request; body: any }) => {
    const userId = this.getUserId(request);
    await this.service.updateOnboarding(userId, body);
    return { success: true };
  };

  getMe = async ({ request }: { request: Request }) => {
    const userId = this.getUserId(request);
    return await this.service.getUsersMe(userId);
  };

  patchMe = async ({ request, body }: { request: Request; body: any }) => {
    const userId = this.getUserId(request);
    return await this.service.patchUsersMe(userId, body);
  };

  getPaymentMethods = async ({ request }: { request: Request }) => {
    const userId = this.getUserId(request);
    return await this.service.getUsersMePaymentMethods(userId);
  };

  postPaymentMethod = async ({ body }: { body: any }) => {
    throw new NotImplementedError("Add new payment method");
  };

  patchPaymentMethod = async ({ params }: { params: any }) => {
    throw new NotImplementedError("Update payment method");
  };

  deletePaymentMethod = async ({ params }: { params: any }) => {
    throw new NotImplementedError("Remove payment method");
  };

  getConnectedPlatforms = async ({ request }: { request: Request }) => {
    const userId = this.getUserId(request);
    return await this.service.getUsersMeConnectedPlatforms(userId);
  };

  postConnectedPlatform = async ({ request, body }: { request: Request; body: any }) => {
    const userId = this.getUserId(request);
    return await this.service.postUsersMeConnectedPlatforms(userId, body);
  };

  deleteConnectedPlatform = async ({ request, params }: { request: Request; params: any }) => {
    const userId = this.getUserId(request);
    const { platform } = params;
    return await this.service.deleteUsersMeConnectedPlatformsPlatform(userId, platform);
  };

  /** Signed eBay sign-in link for the current user (GET /v1/users/me/ebay/connect-url?returnUrl=…). */
  getEbayConnectUrl = async ({ request, query, set }: { request: Request; query: any; set: any }) => {
    const userId = this.getUserId(request);
    const returnUrl = typeof query?.returnUrl === "string" ? query.returnUrl : "";
    try {
      return { url: this.service.getEbayConnectUrl(userId, returnUrl) };
    } catch (error: any) {
      set.status = 400;
      return { error: error.message };
    }
  };

  /**
   * Public callback eBay redirects to. The user and return URL come only from
   * the signed `state`; an unsigned, tampered or expired state is rejected
   * without redirecting anywhere.
   */
  ebayCallback = async ({ query, set }: { query: any; set: any }) => {
    const { code, state } = query;
    const verified = this.service.verifyEbayConnectState(state);

    if (!code || !verified) {
      set.status = 400;
      return { error: "This eBay link is invalid or has expired. Start the connection again from RSL Cards." };
    }

    const { userId, returnUrl } = verified;
    const back = (status: string, message?: string) => {
      const url = new URL(returnUrl);
      url.searchParams.set("status", status);
      if (message) url.searchParams.set("message", message);
      return Response.redirect(url.toString(), 302);
    };

    try {
      await this.service.postUsersMeConnectedPlatforms(userId, { platform: "ebay", code });
      return back("success");
    } catch (error: any) {
      console.error("eBay callback error:", error?.message ?? error);
      return back("error", "We couldn't connect your eBay account. Please try again.");
    }
  };

  getNotificationPreferences = async ({ request }: { request: Request }) => {
    const userId = this.getUserId(request);
    return await this.service.getUsersMeNotificationPreferences(userId);
  };

  patchNotificationPreferences = async ({ request, body }: { request: Request; body: any }) => {
    const userId = this.getUserId(request);
    return await this.service.patchUsersMeNotificationPreferences(userId, body);
  };

  getDealerByUrl = async ({ params }: { params: any }) => {
    return await this.service.getDealerByUrl(params.customUrl);
  };

  listDealers = async () => {
    return await this.service.listDealers();
  };

  getCustomers = async ({ request }: { request: Request }) => {
    const userId = this.getUserId(request);
    return await this.service.getCustomers(userId);
  };

  postCustomer = async ({ request, body }: { request: Request; body: any }) => {
    const userId = this.getUserId(request);
    return await this.service.postCustomer(userId, body);
  };

  patchCustomer = async ({ request, params, body }: { request: Request; params: any; body: any }) => {
    const userId = this.getUserId(request);
    return await this.service.patchCustomer(userId, params.id, body);
  };

  deleteCustomer = async ({ request, params }: { request: Request; params: any }) => {
    const userId = this.getUserId(request);
    return await this.service.deleteCustomer(userId, params.id);
  };

  exportData = async ({ request }: { request: Request }) => {
    const userId = this.getUserId(request);
    return await this.service.postUsersMeExport(userId);
  };

  deleteMe = async ({ request }: { request: Request }) => {
    const userId = this.getUserId(request);
    return await this.service.deleteMe(userId);
  };

  postMeAvatar = async ({ request, body }: { request: Request; body: any }) => {
    const userId = this.getUserId(request);
    const { contentType = "image/jpeg" } = body ?? {};
    return await this.service.presignAvatarUpload(userId, contentType);
  };
}
