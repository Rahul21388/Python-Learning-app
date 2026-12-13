// useCheckUpdates — UI-facing state machine for the OTA flow.
//
// Wraps the imperative `updateService` calls in a single React hook that:
//   • exposes one `UpdateStatus` + a human message for the Settings screen
//   • streams live download progress from the native state machine
//   • rehydrates "last checked / pending update" from AsyncStorage on mount
//     (so it shows something useful even offline)
//   • lets the user dismiss a failed update and retry
//
// One tap on "Check for updates" runs the whole check -> download pipeline;
// when a bundle is staged the screen shows a "Restart to apply" action.

import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  applyUpdate,
  checkForUpdate,
  downloadUpdate,
  getAppVersion,
  isUpdatesSupported,
  readUpdateMetadata,
  resetUpdateError,
  subscribeToUpdateState,
} from "@/src/services/updateService";
import { UpdateManifestSummary, UpdateStatus } from "@/src/types/updates";

export interface UseCheckUpdatesResult {
  /** False on web / Expo Go / dev builds — the UI should show a passive note. */
  supported: boolean;
  status: UpdateStatus;
  /** One-line status suitable for a settings sub-label. */
  message: string;
  /** 0..1 while downloading, otherwise null. */
  progress: number | null;
  /** True when a bundle is staged and a restart will apply it. */
  restartRequired: boolean;
  /** Store version string, e.g. "1.0.1". */
  currentVersion: string;
  /** UUID of the running bundle (null for embedded/dev). */
  currentUpdateId: string | null;
  /** Manifest of the update found by the last check, if any. */
  availableManifest: UpdateManifestSummary | null;
  /** ISO timestamp of the last completed check (persisted across launches). */
  lastCheckedAt: string | null;
  /** Sticky error message from the last failed check/download. */
  error: string | null;
  /** Run check -> (auto) download. `silent` suppresses success haptics. */
  check: (options?: { silent?: boolean }) => Promise<void>;
  /** Restart into the downloaded bundle now. */
  applyAndRestart: () => Promise<void>;
  /** Clear the error and go back to idle. */
  dismissError: () => void;
  /** Clear the error and immediately re-run `check()`. */
  retry: () => Promise<void>;
}

const MESSAGES: Record<UpdateStatus, string> = {
  idle: "Tap to check for new lessons and quizzes.",
  checking: "Checking for updates…",
  "up-to-date": "No updates right now. You're on the latest version.",
  available: "An update is available.",
  downloading: "Downloading update…",
  downloaded: "Update ready — restart to apply.",
  applying: "Restarting…",
  error: "Couldn't check right now. Check your internet and tap to try again.",
  unsupported: "Updates are delivered in the published app.",
};

export function useCheckUpdates(): UseCheckUpdatesResult {
  const supported = isUpdatesSupported();

  const [status, setStatus] = useState<UpdateStatus>(
    supported ? "idle" : "unsupported",
  );
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [availableManifest, setAvailableManifest] =
    useState<UpdateManifestSummary | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [currentUpdateId, setCurrentUpdateId] = useState<string | null>(null);

  // Guards against overlapping runs and setState-after-unmount.
  const runningRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Rehydrate from persisted metadata (works fully offline).
  useEffect(() => {
    let cancelled = false;
    void readUpdateMetadata().then((meta) => {
      if (cancelled || !mountedRef.current) return;
      setLastCheckedAt(meta.lastCheckedAt);
      setCurrentUpdateId(meta.currentUpdateId);
      // A failed silent background check (e.g. no internet at launch) is kept
      // in metadata for diagnostics but never shown to the learner: the next
      // launch simply tries again. Only a check they start themselves can
      // show an error, and then in plain words (see STATUS_MESSAGES).

      if (meta.pendingUpdateId) {
        setStatus("downloaded");
      } else if (meta.lastCheckResult === "up-to-date") {
        setStatus("up-to-date");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Live download progress + restart detection from the native state machine.
  useEffect(() => {
    if (!supported) return;
    return subscribeToUpdateState((s) => {
      if (!mountedRef.current) return;
      if (s.isRestarting) {
        setStatus("applying");
        return;
      }
      if (s.isDownloading) {
        setProgress(s.downloadProgress);
        setStatus((prev) => (prev === "applying" ? prev : "downloading"));
        return;
      }
      // The download has stopped. The launch check can start a download on
      // its own, so this listener, not only check(), must end the
      // "downloading" state, or the spinner keeps going at 100%.
      if (s.isUpdatePending) {
        setProgress(null);
        setStatus((prev) => (prev === "applying" ? prev : "downloaded"));
      } else if (!runningRef.current) {
        setProgress(null);
        setStatus((prev) => (prev === "downloading" ? "up-to-date" : prev));
      }
    });
  }, [supported]);

  const check = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!supported || runningRef.current) return;
      runningRef.current = true;

      setError(null);
      setProgress(null);
      setStatus("checking");

      try {
        const outcome = await checkForUpdate();
        if (!mountedRef.current) return;
        setLastCheckedAt(outcome.checkedAt);

        if (outcome.status === "unsupported") {
          setStatus("unsupported");
          return;
        }
        if (outcome.status === "error") {
          setError(outcome.error ?? "Update check failed.");
          setStatus("error");
          return;
        }
        if (outcome.status === "up-to-date" || outcome.status === "rollback") {
          setStatus("up-to-date");
          return;
        }

        // status === "available" -> download it
        setAvailableManifest(outcome.manifest ?? null);
        setStatus("downloading");
        setProgress(0);

        const dl = await downloadUpdate();
        if (!mountedRef.current) return;

        if (dl.status === "downloaded") {
          setProgress(1);
          setStatus("downloaded");
          if (!options?.silent) {
            void Haptics.notificationAsync(
              Haptics.NotificationFeedbackType.Success,
            ).catch(() => {});
          }
        } else if (dl.status === "error") {
          setError(dl.error ?? "Download failed.");
          setStatus("error");
        } else {
          // no-op / unsupported — nothing actually staged
          setStatus("up-to-date");
        }
      } catch (err) {
        if (!mountedRef.current) return;
        setError(err instanceof Error ? err.message : "Update failed.");
        setStatus("error");
      } finally {
        runningRef.current = false;
      }
    },
    [supported],
  );

  const applyAndRestart = useCallback(async () => {
    if (!supported) return;
    setStatus("applying");
    try {
      await applyUpdate();
      // On success the JS context is torn down here — nothing after runs.
    } catch (err) {
      if (!mountedRef.current) return;
      setError(
        err instanceof Error ? err.message : "Couldn't restart to apply the update.",
      );
      setStatus("error");
    }
  }, [supported]);

  const dismissError = useCallback(() => {
    setError(null);
    setStatus("idle");
    void resetUpdateError();
  }, []);

  const retry = useCallback(async () => {
    await resetUpdateError();
    if (mountedRef.current) setError(null);
    await check();
  }, [check]);

  return {
    supported,
    status,
    message: MESSAGES[status],
    progress: status === "downloading" ? progress : null,
    restartRequired: status === "downloaded",
    currentVersion: getAppVersion(),
    currentUpdateId,
    availableManifest,
    lastCheckedAt,
    error,
    check,
    applyAndRestart,
    dismissError,
    retry,
  };
}
