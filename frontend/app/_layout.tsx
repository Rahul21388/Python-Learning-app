import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { useCallback, useEffect, useRef } from "react";
import { Image, LogBox, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { BadgeUnlockToast } from "@/src/components/BadgeUnlockToast";
import { OtaUpdateGate } from "@/src/components/OtaUpdateGate";
import { useIconFonts } from "@/src/hooks/use-icon-fonts";
import {
  runBackgroundUpdateCheck,
  syncRuntimeMetadata,
} from "@/src/services/updateService";
import { useProgressStore } from "@/src/store/progressStore";
import { useTheme } from "@/src/theme/useTheme";
import { showRatingPrompt } from "@/src/utils/rating";
import { silentlyResyncDailyReminder } from "@/src/utils/reminders";
import { storage } from "@/src/utils/storage";

// Disable logbox errors etc so that users can see the app
// and agent works as expected.
LogBox.ignoreAllLogs(true);

const RATING_SHOWN_KEY = "rating_shown_v1";

// The native splash (app.json) is just a flat background color — Android 12+
// only supports a small centered icon there, not our full illustration. We
// hide it the instant our own full-screen splash image has painted, so the
// two hand off without a visible flash, then swap to the real app once icon
// fonts register. (@expo/vector-icons' componentDidMount fallback fires
// Font.loadAsync against a broken vendor path if any <Icon> mounts before
// the family is registered — which throws on Android Expo Go.)
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [iconsLoaded, iconsError] = useIconFonts();
  // Learn-series typography (Plus Jakarta Sans + Nunito), bundled as assets so
  // they ship with the JS update and work offline. If they fail to load the
  // app still boots on the system font.
  const [appFontsLoaded, appFontsError] = useFonts({
    "PlusJakartaSans-ExtraBold": require("@/assets/fonts/PlusJakartaSans-ExtraBold.ttf"),
    "PlusJakartaSans-Bold": require("@/assets/fonts/PlusJakartaSans-Bold.ttf"),
    "PlusJakartaSans-SemiBold": require("@/assets/fonts/PlusJakartaSans-SemiBold.ttf"),
    "Nunito-Regular": require("@/assets/fonts/Nunito-Regular.ttf"),
    "Nunito-SemiBold": require("@/assets/fonts/Nunito-SemiBold.ttf"),
    "Nunito-Bold": require("@/assets/fonts/Nunito-Bold.ttf"),
  });
  const loaded = (iconsLoaded || !!iconsError) && (appFontsLoaded || !!appFontsError);
  const { dark } = useTheme();
  const hasHydrated = useProgressStore((s) => s._hasHydrated);
  const quizzesTaken = useProgressStore((s) => Object.keys(s.quizScores).length);
  const lessonsCompletedCount = useProgressStore((s) => s.lessonsCompleted.length);

  const onSplashLayout = useCallback(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  // Fallback for when the custom splash view below never renders at all. In
  // a standalone/production build useIconFonts passes an empty font map, and
  // expo-font's useFonts initializes `loaded` to `isMapLoaded({})` — which is
  // vacuously true for an empty map — so it's already `true` on the very
  // first render. That skips the `!loaded && !error` branch entirely, so
  // onLayout (the only other place hideAsync() is called) never fires, and
  // the native splash — armed by preventAutoHideAsync() above — is stuck on
  // screen forever even though the real app has already rendered underneath
  // it. (Expo Go doesn't hit this: there the font map is the real CDN list,
  // so `loaded` genuinely starts false and the branch below does mount.)
  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [loaded]);

  // Once on cold start, re-arm the OS-level daily reminder from persisted
  // settings (covers a reinstall/update wiping the OS schedule). Never
  // prompts for permission itself — see silentlyResyncDailyReminder.
  const resyncedRef = useRef(false);
  useEffect(() => {
    if (!hasHydrated || resyncedRef.current) return;
    resyncedRef.current = true;
    const { dailyReminderEnabled, dailyReminderHour, dailyReminderMinute } =
      useProgressStore.getState();
    void silentlyResyncDailyReminder(
      dailyReminderEnabled,
      dailyReminderHour,
      dailyReminderMinute,
    );
  }, [hasHydrated]);

  // Once per cold start: record the running bundle into update metadata, then
  // silently check for (and pre-download) a newer content bundle. All failures
  // are captured in AsyncStorage — this never blocks or surfaces UI. The
  // downloaded bundle applies automatically on the next app restart.
  const updateCheckRef = useRef(false);
  useEffect(() => {
    if (updateCheckRef.current) return;
    updateCheckRef.current = true;
    void (async () => {
      await syncRuntimeMetadata();
      await runBackgroundUpdateCheck({ autoDownload: true });
    })();
  }, []);

  // Native "rate this app" prompt: fires once ever, after the user's first
  // completed quiz or their 3rd completed lesson (whichever comes first) —
  // both are natural pause points, not mid-task. The short delay lets
  // whatever screen transition just triggered the condition (a quiz result,
  // a "lesson complete" toast) settle before the OS dialog appears on top of
  // it. Guarded by a persisted flag so it never shows twice, even across
  // reinstalls of the JS bundle via OTA.
  useEffect(() => {
    if (!hasHydrated) return;
    if (quizzesTaken < 1 && lessonsCompletedCount < 3) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void (async () => {
      const alreadyShown = await storage.getItem(RATING_SHOWN_KEY, false);
      if (alreadyShown || cancelled) return;
      await storage.setItem(RATING_SHOWN_KEY, true);
      timer = setTimeout(() => {
        if (!cancelled) void showRatingPrompt();
      }, 1500);
    })();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [hasHydrated, quizzesTaken, lessonsCompletedCount]);

  // If the CDN is unreachable we fall through on error rather than wedging
  // the app — icons will tofu, but the app still boots.
  if (!loaded) {
    return (
      <View style={styles.splash} onLayout={onSplashLayout}>
        <Image
          source={require("@/assets/images/splash-image.png")}
          style={styles.splashImage}
          resizeMode="cover"
        />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style={dark ? "light" : "dark"} />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="module/[moduleId]" />
          <Stack.Screen name="lesson/[lessonId]" />
          <Stack.Screen name="daily-challenge" />
          <Stack.Screen name="legal" />
        </Stack>
        <BadgeUnlockToast />
        <OtaUpdateGate />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: "#01071C",
  },
  splashImage: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
});
