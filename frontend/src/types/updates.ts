// Types for the OTA (Expo Updates / EAS Update) content-delivery flow.
//
// The app ships lessons/quizzes embedded in the JS bundle. `eas update` pushes a
// new bundle to the same runtime version; expo-updates downloads it in the
// background and launches it on the next cold start. Nothing here touches the
// AsyncStorage progress schema — update metadata lives under its own key.

/**
 * High-level state of the update flow, surfaced to the UI. This is a superset of
 * the raw expo-updates flags so the Settings screen can render one clear status
 * line + the right action button.
 */
export type UpdateStatus =
  | "idle" // no check run yet this session
  | "checking" // contacting the update server
  | "up-to-date" // server has nothing newer for this runtime
  | "available" // a newer bundle exists (about to download)
  | "downloading" // fetching the new bundle
  | "downloaded" // new bundle staged — restart applies it
  | "applying" // reloadAsync() in progress
  | "error" // check or download failed
  | "unsupported"; // web, Expo Go, or a dev build — OTA is a no-op

/**
 * A trimmed, JSON-safe view of an update manifest. We never persist the raw
 * manifest (it can be large and its shape varies) — just the fields the UI and
 * recovery logic need.
 */
export interface UpdateManifestSummary {
  /** The update's UUID, or null for the embedded/dev bundle. */
  updateId: string | null;
  /** ISO timestamp the update was published, if known. */
  createdAt: string | null;
  /** Runtime version the update targets. */
  runtimeVersion: string | null;
  /** EAS channel the running build is bound to (production / preview / …). */
  channel: string | null;
}

/** Result of a single `checkForUpdate()` call. */
export interface UpdateCheckOutcome {
  status: "available" | "up-to-date" | "rollback" | "error" | "unsupported";
  /** ISO timestamp the check completed. */
  checkedAt: string;
  /** expo-updates "no update" reason, or a rollback marker. */
  reason?: string;
  /** Present when `status === "available"`. */
  manifest?: UpdateManifestSummary;
  /** Present when `status === "error"`. */
  error?: string;
}

/** Result of a single `downloadUpdate()` call. */
export interface UpdateDownloadOutcome {
  status: "downloaded" | "no-op" | "error" | "unsupported";
  manifest?: UpdateManifestSummary;
  error?: string;
  /** ISO timestamp the download finished. */
  downloadedAt?: string;
}

/**
 * Persisted to AsyncStorage (key: `learn-python-update-meta`) as a JSON string.
 * Survives restarts so the UI can show "last checked" offline, and so a
 * download that finished before a crash is still remembered on next launch.
 *
 * Read defensively — a corrupted or partial blob falls back to
 * {@link DEFAULT_UPDATE_METADATA}.
 */
export interface StoredUpdateMetadata {
  /** Bump when the shape below changes; mismatches reset to defaults. */
  schemaVersion: 1;
  /** UUID of the bundle currently running (null for embedded/dev). */
  currentUpdateId: string | null;
  /** EAS channel of the running build. */
  currentChannel: string | null;
  /** Runtime version of the running build. */
  runtimeVersion: string | null;
  /** ISO timestamp of the last completed check (any result). */
  lastCheckedAt: string | null;
  /** Outcome label of the last completed check. */
  lastCheckResult: UpdateCheckOutcome["status"] | null;
  /** expo-updates reason string from the last check, if any. */
  lastCheckReason: string | null;
  /** UUID of an update downloaded and waiting for the next restart. */
  pendingUpdateId: string | null;
  /** ISO publish time of the pending update. */
  pendingCreatedAt: string | null;
  /** ISO time the pending update finished downloading. */
  pendingDownloadedAt: string | null;
  /** Last user-facing error message (for retry UX). */
  lastError: string | null;
  /** ISO time of the last error. */
  lastErrorAt: string | null;
  /** Consecutive failed check/download attempts (for back-off). */
  failureCount: number;
}

export const DEFAULT_UPDATE_METADATA: StoredUpdateMetadata = {
  schemaVersion: 1,
  currentUpdateId: null,
  currentChannel: null,
  runtimeVersion: null,
  lastCheckedAt: null,
  lastCheckResult: null,
  lastCheckReason: null,
  pendingUpdateId: null,
  pendingCreatedAt: null,
  pendingDownloadedAt: null,
  lastError: null,
  lastErrorAt: null,
  failureCount: 0,
};

/** Live snapshot of the native expo-updates state machine (progress polling). */
export interface UpdateRuntimeState {
  isChecking: boolean;
  isDownloading: boolean;
  isRestarting: boolean;
  isUpdatePending: boolean;
  /** 0..1 — only meaningful while `isDownloading`. */
  downloadProgress: number;
}
