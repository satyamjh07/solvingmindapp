import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { isSupabaseConfigured, supabase } from "./supabase";

const EAS_PROJECT_ID =
  (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) ??
  "e0c86f51-0af6-4b5a-845c-c53db2fae831";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerForPushNotifications(
  userId: string
): Promise<string | null> {
  if (Platform.OS === "web") return null;
  if (!Device.isDevice) return null;

  try {
    const { status: existing } = await Notifications.getPermissionsAsync();
    let final = existing;
    if (existing !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      final = status;
    }
    if (final !== "granted") return null;

    const { data: token } = await Notifications.getExpoPushTokenAsync({
      projectId: EAS_PROJECT_ID,
    });
    if (!token) return null;

    if (isSupabaseConfigured) {
      await supabase
        .from("push_tokens")
        .upsert({ user_id: userId, token }, { onConflict: "user_id" });
    }
    return token;
  } catch (e) {
    console.warn("[notifications] registration error:", e);
    return null;
  }
}

export async function sendPushToTokens(
  tokens: string[],
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<void> {
  if (tokens.length === 0) return;

  const messages = tokens.map((token) => ({
    to: token,
    title,
    body,
    data: data ?? {},
    sound: "default",
    priority: "high",
    channelId: "default",
  }));

  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    try {
      await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "Accept-Encoding": "gzip, deflate",
        },
        body: JSON.stringify(batch),
      });
    } catch (e) {
      console.warn("[notifications] send error:", e);
    }
  }
}

export async function sendPushToUsers(
  userIds: string[],
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<void> {
  if (!isSupabaseConfigured || userIds.length === 0) return;
  const { data: rows } = await supabase
    .from("push_tokens")
    .select("token")
    .in("user_id", userIds);
  const tokens = (rows ?? [])
    .map((r: { token: string }) => r.token)
    .filter(Boolean);
  await sendPushToTokens(tokens, title, body, data);
}

export async function notifyAdminsAndMods(
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<void> {
  if (!isSupabaseConfigured) return;
  const { data: admins } = await supabase
    .from("profiles")
    .select("user_id")
    .in("role", ["admin", "mod"]);
  const ids = (admins ?? []).map((a: { user_id: string }) => a.user_id);
  await sendPushToUsers(ids, title, body, data);
}

export async function sendPushToEveryone(
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  const { data: rows } = await supabase.from("push_tokens").select("token");
  const tokens = (rows ?? [])
    .map((r: { token: string }) => r.token)
    .filter(Boolean);
  await sendPushToTokens(tokens, title, body, data);
  return tokens.length;
}
