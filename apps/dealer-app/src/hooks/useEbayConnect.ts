import { useState } from "react";
import { Alert } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri } from "expo-auth-session";
import { useQueryClient } from "@tanstack/react-query";
import Toast from "react-native-toast-message";
import { apiClient } from "../lib/apiClient";
import { haptics } from "../lib/haptics";

/**
 * Connects the dealer's eBay account.
 *
 * The backend builds the eBay sign-in link with a signed `state` tied to the
 * signed-in user (GET /v1/users/me/ebay/connect-url), opens it in an auth
 * session, and eBay returns to rslcards://oauth/ebay?status=success|error.
 * Used by More > eBay and by Create listing.
 */
export function useEbayConnect() {
  const queryClient = useQueryClient();
  const [isConnecting, setIsConnecting] = useState(false);

  const connect = async () => {
    if (isConnecting) return;
    setIsConnecting(true);
    const returnUrl = makeRedirectUri({ path: "oauth/ebay" });
    try {
      const { data } = await apiClient.get<{ url: string }>("/v1/users/me/ebay/connect-url", {
        params: { returnUrl },
      });
      const result = await WebBrowser.openAuthSessionAsync(data.url, returnUrl);
      if (result.type !== "success") return; // closed or cancelled by the dealer

      const status = new URL(result.url).searchParams.get("status");
      if (status === "success") {
        haptics.success();
        queryClient.invalidateQueries({ queryKey: ["connected-platforms"] });
        Toast.show({ type: "success", text1: "eBay connected", text2: "Your active listings are syncing now." });
      } else {
        haptics.error();
        const message = new URL(result.url).searchParams.get("message");
        Alert.alert("eBay not connected", message || "Something went wrong. Please try again.");
      }
    } catch (error: any) {
      haptics.error();
      Alert.alert("Couldn't open eBay", "Check your connection and try again.");
    } finally {
      setIsConnecting(false);
    }
  };

  return { connect, isConnecting };
}
