import Constants, { ExecutionEnvironment } from "expo-constants";
import type * as NotificationsModule from "expo-notifications";
import { Platform } from "react-native";

const REMINDER_ID = "daily-python-reminder";
const CHANNEL_ID = "daily-reminder";

export type ReminderSyncResult =
  | "scheduled"
  | "cancelled"
  | "permission-denied"
  | "unsupported";

// Local scheduled notifications aren't available in the Expo web build, and
// expo-notifications' native module was removed from Expo Go as of SDK 53 —
// requiring it there throws immediately, so we must never import it eagerly.
export function remindersSupported(): boolean {
  return (
    Platform.OS !== "web" &&
    Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
  );
}

let Notifications: typeof NotificationsModule;
function notifications(): typeof NotificationsModule {
  if (!Notifications) {
    Notifications = require("expo-notifications");
  }
  return Notifications;
}

let handlerInstalled = false;
function ensureHandler() {
  if (handlerInstalled || !remindersSupported()) return;
  handlerInstalled = true;
  notifications().setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

async function scheduleAt(hour: number, minute: number): Promise<void> {
  const Notifications = notifications();
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Daily reminder",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: {
      title: "🐍 Keep your streak going!",
      body: "You've got a few Python lessons waiting for you today.",
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: CHANNEL_ID,
    },
  });
}

// Called from a direct user gesture (the Settings toggle/time picker) —
// may prompt the OS permission dialog.
export async function syncDailyReminder(
  enabled: boolean,
  hour: number,
  minute: number,
): Promise<ReminderSyncResult> {
  if (!remindersSupported()) return "unsupported";
  ensureHandler();
  await notifications().cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {});
  if (!enabled) return "cancelled";

  let status = await notifications().getPermissionsAsync();
  if (!status.granted) {
    status = await notifications().requestPermissionsAsync();
  }
  if (!status.granted) return "permission-denied";

  await scheduleAt(hour, minute);
  return "scheduled";
}

// Called on app launch to keep the OS-level schedule in sync with persisted
// settings (e.g. after a reinstall) — never prompts for permission itself,
// so it can safely run unattended on every cold start.
export async function silentlyResyncDailyReminder(
  enabled: boolean,
  hour: number,
  minute: number,
): Promise<ReminderSyncResult> {
  if (!remindersSupported()) return "unsupported";
  ensureHandler();
  await notifications().cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {});
  if (!enabled) return "cancelled";

  const status = await notifications().getPermissionsAsync();
  if (!status.granted) return "permission-denied";

  await scheduleAt(hour, minute);
  return "scheduled";
}
