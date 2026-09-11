// Core OTA update logic — a thin, defensive wrapper around `expo-updates`.
//
// Responsibilities:
//   • decide whether OTA is even possible in the current runtime
//   • check the EAS Update server for a newer bundle (version check)
//   • download a newer bundle and stage it for the next restart
//   • apply a staged bundle (reloadAsync)
//   • persist a small metadata blob to AsyncStorage for offline display + recovery
//
// Everything here is failure-tolerant: network errors, timeouts and corrupted
// manifests resolve to a typed "error"/"unsupported" outcome rather than throw.
// The one exception is `applyUpdate()` (reloadAsync), whose rejection is
// meaningful and is surfaced by the hook.

import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { Platform } from "react-native";

import {
  DEFAULT_UPDATE_METADATA,
  StoredUpdateMetadata,
  UpdateCheckOutcome,
  UpdateDownloadOutcome,
  UpdateManifestSummary,
  UpdateRuntimeState,
} from "@/src/types/updates";
import { storage } from "@/src/utils/storage";

// Own namespace — never collides with `learn-python-progress`.
const METADATA_KEY = "learn-python-update-meta";

const CHECK_TIMEOUT_MS = 15_000;
const DOWNLOAD_TIMEOUT_MS = 120_000;

// ---------------------------------------------------------------------------
// Capability / environment
// ---------------------------------------------------------------------------

/**
 * True only where `eas update` can actually deliver a bundle:
 *   • not web (the web build stubs expo-updates but still reports isEnabled)
 *   • expo-updates enabled (false in Expo Go and in dev builds)
 */
export function isUpdatesSupported(): boolean {
  return Platform.OS !== "web" && Updates.isEnabled;
}

/** The store-facing app version (e.g. "1.0.1") — used as the "local version". */
export function getAppVersion(): string {
  return Constants.expoConfig?.version ?? "unknown";
}

/** Summary of the bundle currently running (embedded or a prior OTA). */
export function getCurrentManifestSummary(): UpdateManifestSummary {
  return {
    updateId: Updates.updateId,
    createdAt: Updates.createdAt ? Updates.createdAt.toISOString() : null,
    runtimeVersion: Updates.runtimeVersion,
    channel: Updates.channel,
  };
}

// ---------------------------------------------------------------------------
// Metadata persistence (AsyncStorage, JSON string under one key)
// ---------------------------------------------------------------------------

/** Read persisted metadata; any corruption/partial blob falls back to defaults. */
export async function readUpdateMetadata(): Promise<StoredUpdateMetadata> {
  const raw = await storage.getItem<string>(METADATA_KEY, "");
  if (!raw) return { ...DEFAULT_UPDATE_METADATA };
  try {
    const parsed = JSON.parse(raw) as Partial<StoredUpdateMetadata> | null;
    if (!parsed || typeof parsed !== "object" || parsed.schemaVersion !== 1) {
      return { ...DEFAULT_UPDATE_METADATA };
    }
    // Merge over defaults so a missing field can never read as `undefined`.
    return { ...DEFAULT_UPDATE_METADATA, ...parsed, schemaVersion: 1 };
  } catch {
    return { ...DEFAULT_UPDATE_METADATA };
  }
}

/** Merge a patch into persisted metadata. Write failures are swallowed by `storage`. */
async function writeUpdateMetadata(
  patch: Partial<StoredUpdateMetadata>,
): Promise<StoredUpdateMetadata> {
  const current = await readUpdateMetadata();
  const next: StoredUpdateMetadata = { ...current, ...patch, schemaVersion: 1 };
  await storage.setItem(METADATA_KEY, JSON.stringify(next));
  return next;
}

/** Clear the sticky error state so the UI can offer a clean retry. */
export async function resetUpdateError(): Promise<void> {
  await writeUpdateMetadata({ lastError: null, lastErrorAt: null, failureCount: 0 });
}

/** Wipe all update metadata (used by "Clear local data"). */
export async function clearUpdateMetadata(): Promise<void> {
  await storage.removeItem(METADATA_KEY);
}

/**
 * Record the currently-running bundle into metadata. Call once on app launch:
 * it also clears the `pending*` fields when a previously-downloaded update has
 * become the running one (i.e. the restart happened).
 */
export async function syncRuntimeMetadata(): Promise<void> {
  if (!isUpdatesSupported()) return;
  const summary = getCurrentManifestSummary();
  const meta = await readUpdateMetadata();

  const patch: Partial<StoredUpdateMetadata> = {
    currentUpdateId: summary.updateId,
    currentChannel: summary.channel,
    runtimeVersion: summary.runtimeVersion,
  };
  if (meta.pendingUpdateId && meta.pendingUpdateId === summary.updateId) {
    patch.pendingUpdateId = null;
    patch.pendingCreatedAt = null;
    patch.pendingDownloadedAt = null;
  }
  await writeUpdateMetadata(patch);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label} timed out. Check your connection and try again.`)),
      ms,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function errorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string" && err) return err;
  return "Something went wrong while updating.";
}

/** Defensively pull a JSON-safe summary out of a raw manifest of unknown shape. */
function summariseManifest(
  manifest: Updates.Manifest | undefined,
): UpdateManifestSummary | undefined {
  if (!manifest || typeof manifest !== "object") return undefined;
  const m = manifest as Partial<{
    id: string;
    createdAt: string;
    runtimeVersion: string;
  }>;
  return {
    updateId: typeof m.id === "string" ? m.id : null,
    createdAt: typeof m.createdAt === "string" ? m.createdAt : null,
    runtimeVersion: typeof m.runtimeVersion === "string" ? m.runtimeVersion : null,
    channel: Updates.channel,
  };
}

// ---------------------------------------------------------------------------
// Check / download / apply
// ---------------------------------------------------------------------------

/**
 * Ask the EAS Update server whether a newer bundle exists for this runtime.
 * Never throws. Persists the result for offline display.
 */
export async function checkForUpdate(): Promise<UpdateCheckOutcome> {
  const checkedAt = new Date().toISOString();

  if (!isUpdatesSupported()) {
    return { status: "unsupported", checkedAt };
  }

  try {
    const result = await withTimeout(
      Updates.checkForUpdateAsync(),
      CHECK_TIMEOUT_MS,
      "Update check",
    );

    if (result.isAvailable) {
      const manifest = summariseManifest(result.manifest);
      await writeUpdateMetadata({
        lastCheckedAt: checkedAt,
        lastCheckResult: "available",
        lastCheckReason: null,
        lastError: null,
        lastErrorAt: null,
        failureCount: 0,
      });
      return { status: "available", checkedAt, manifest };
    }

    if (result.isRollBackToEmbedded) {
      await writeUpdateMetadata({
        lastCheckedAt: checkedAt,
        lastCheckResult: "rollback",
        lastCheckReason: "rollBackToEmbedded",
        lastError: null,
        lastErrorAt: null,
        failureCount: 0,
      });
      return { status: "rollback", checkedAt, reason: "rollBackToEmbedded" };
    }

    await writeUpdateMetadata({
      lastCheckedAt: checkedAt,
      lastCheckResult: "up-to-date",
      lastCheckReason: result.reason ?? null,
      lastError: null,
      lastErrorAt: null,
      failureCount: 0,
    });
    return { status: "up-to-date", checkedAt, reason: result.reason };
  } catch (err) {
    const message = errorMessage(err);
    const prev = await readUpdateMetadata();
    await writeUpdateMetadata({
      lastCheckedAt: checkedAt,
      lastCheckResult: "error",
      lastError: message,
      lastErrorAt: checkedAt,
      failureCount: prev.failureCount + 1,
    });
    return { status: "error", checkedAt, error: message };
  }
}

/**
 * Download the newer bundle and stage it. Never throws. On success the bundle
 * launches automatically on the next cold start; call {@link applyUpdate} to
 * apply it immediately.
 */
export async function downloadUpdate(): Promise<UpdateDownloadOutcome> {
  if (!isUpdatesSupported()) return { status: "unsupported" };

  const downloadedAt = new Date().toISOString();
  try {
    const result = await withTimeout(
      Updates.fetchUpdateAsync(),
      DOWNLOAD_TIMEOUT_MS,
      "Update download",
    );

    if (result.isNew && result.manifest) {
      const manifest = summariseManifest(result.manifest);
      await writeUpdateMetadata({
        pendingUpdateId: manifest?.updateId ?? null,
        pendingCreatedAt: manifest?.createdAt ?? null,
        pendingDownloadedAt: downloadedAt,
        lastError: null,
        lastErrorAt: null,
        failureCount: 0,
      });
      return { status: "downloaded", manifest, downloadedAt };
    }

    if (result.isRollBackToEmbedded) {
      await writeUpdateMetadata({
        pendingUpdateId: null,
        pendingCreatedAt: null,
        pendingDownloadedAt: downloadedAt,
      });
      return { status: "downloaded", downloadedAt };
    }

    // Nothing new actually came back (rare — usually means a racing check).
    return { status: "no-op" };
  } catch (err) {
    const message = errorMessage(err);
    const prev = await readUpdateMetadata();
    await writeUpdateMetadata({
      lastError: message,
      lastErrorAt: downloadedAt,
      failureCount: prev.failureCount + 1,
    });
    return { status: "error", error: message };
  }
}

/**
 * Restart into the most recently downloaded bundle. Rejects in Expo Go / dev /
 * when nothing is staged — callers should catch and surface that.
 */
export async function applyUpdate(): Promise<void> {
  if (!isUpdatesSupported()) return;
  await Updates.reloadAsync();
}

/**
 * Convenience for app launch: check, and optionally auto-download, silently.
 * Safe to fire-and-forget — all failures are captured in metadata.
 */
export async function runBackgroundUpdateCheck(options?: {
  autoDownload?: boolean;
}): Promise<UpdateCheckOutcome> {
  const outcome = await checkForUpdate();
  if (outcome.status === "available" && options?.autoDownload) {
    await downloadUpdate();
  }
  return outcome;
}

// ---------------------------------------------------------------------------
// Live progress
// ---------------------------------------------------------------------------

/**
 * Subscribe to the native expo-updates state machine for continuous download
 * progress (0..1) and restart detection. Returns an unsubscribe function; a
 * no-op unsubscribe on unsupported platforms.
 */
export function subscribeToUpdateState(
  listener: (state: UpdateRuntimeState) => void,
): () => void {
  if (!isUpdatesSupported()) return () => {};
  try {
    const sub = Updates.addUpdatesStateChangeListener((event) => {
      const c = event.context;
      listener({
        isChecking: c.isChecking,
        isDownloading: c.isDownloading,
        isRestarting: c.isRestarting,
        isUpdatePending: c.isUpdatePending,
        downloadProgress:
          typeof c.downloadProgress === "number" ? c.downloadProgress : 0,
      });
    });
    return () => sub.remove();
  } catch {
    return () => {};
  }
}
