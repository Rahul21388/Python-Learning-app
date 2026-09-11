import { Platform } from "react-native";

// react-native-in-app-review is a bare native module — absent from Expo Go
// and web — so it must never be imported eagerly (same failure mode
// expo-notifications hit under Expo Go: a static import throws at module
// evaluation time). require() it lazily, inside the try/catch below, only
// on Android.
export async function showRatingPrompt(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    const InAppReview = require("react-native-in-app-review");
    if (!InAppReview?.isAvailable?.()) return;
    await InAppReview.RequestInAppReview();
  } catch {
    // Native API unavailable (Expo Go, a dev client built without this
    // module, or the OS declining the request) — fail silently, never
    // surface an error or block the app.
  }
}
