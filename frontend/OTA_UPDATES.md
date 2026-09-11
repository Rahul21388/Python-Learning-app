# OTA content updates (EAS Update)

Ship new lessons / quizzes (and any JS/asset change) to installed apps **without a
Play Store or App Store resubmission**.

## How it works here

- Lessons live in the JS bundle (`src/data/modules/*`). `eas update` publishes a new
  bundle to Expo's CDN; `expo-updates` downloads it in the background and launches it
  on the **next cold start**.
- An update only reaches a build whose **runtime version matches**. This project uses
  `runtimeVersion: { policy: "appVersion" }`, so an update built against app version
  `1.0.1` reaches every installed `1.0.1` build. Bump the app version (native rebuild)
  **only** when native dependencies change — pure content changes must stay on the
  same version.
- **Channel** selects which builds get an update. Channels are defined **per build
  profile in `eas.json`** (`development` / `preview` / `internal` / `production`) —
  they are intentionally *not* pinned in `app.json`.
- `app.json` → `expo.updates`:
  - `enabled: true`
  - `checkAutomatically: "ON_ERROR_RECOVERY"` — the JS layer (`updateService` /
    `useCheckUpdates` / the launch check in `app/_layout.tsx`) drives update checks,
    not the native auto-checker.
  - `fallbackToCacheTimeout: 0` — never block the splash waiting on the network;
    always boot the cached bundle and check in the background.

## Code map

| File | Role |
| --- | --- |
| `src/types/updates.ts` | All update payload + persisted-metadata types |
| `src/services/updateService.ts` | `checkForUpdate` / `downloadUpdate` / `applyUpdate`, metadata persistence, progress subscription |
| `src/hooks/useCheckUpdates.ts` | React state machine for the Settings UI |
| `app/(tabs)/settings.tsx` | "UPDATES" section — check button, progress bar, restart / retry |
| `app/_layout.tsx` | Silent check + pre-download once per cold start |
| `app.json` | `expo.updates` config |
| `eas.json` | Per-profile `channel` |

Update metadata is stored as a JSON string under the AsyncStorage key
`learn-python-update-meta` — completely separate from `learn-python-progress`.

---

## One-time EAS setup

Most of this is already done in this repo (`projectId`, `updates.url`, `eas.json`
channels, `expo-updates` installed). Full list for reference / a fresh clone:

1. **Install the CLI and log in**
   ```bash
   npm i -g eas-cli
   eas login
   eas whoami
   ```

2. **`expo-updates` is installed** (`~29.0.20`). If it ever needs adding:
   ```bash
   npx expo install expo-updates
   ```

3. **Project is linked** — `app.json` already has:
   ```json
   "extra": { "eas": { "projectId": "7e35cda0-f288-4483-8ae3-df7631365342" } },
   "owner": "rahul_prakash",
   "updates": { "url": "https://u.expo.dev/7e35cda0-f288-4483-8ae3-df7631365342" },
   "runtimeVersion": { "policy": "appVersion" }
   ```
   For a fresh project: `eas init` then `eas update:configure`.

4. **Channels are configured in `eas.json`** (already present):
   ```jsonc
   "build": {
     "development": { "channel": "development", ... },
     "preview":     { "channel": "preview", ... },
     "internal":    { "channel": "internal", ... },
     "production":  { "channel": "production", ... }
   }
   ```
   Each channel maps to a branch (default: same name). Manage the mapping with:
   ```bash
   eas channel:list
   eas channel:view production
   eas channel:edit production --branch production
   ```

5. **Build once per channel you want to test/ship.** OTA updates only apply on top of
   a build that already contains `expo-updates` (i.e. any build made after step 2):
   ```bash
   eas build --profile preview --platform android      # sideloadable APK for testing OTA
   eas build --profile production --platform android    # Play Store AAB
   ```
   Expo Go and `expo start` **cannot** receive `eas update` bundles — the app will
   correctly report "Updates are delivered in the published app".

---

## Publishing a content update

After editing lessons / quizzes / any JS:

1. **Sanity-check locally**
   ```bash
   npx tsc --noEmit
   npx expo lint
   ```

2. **Publish to a branch**
   ```bash
   # test audience first
   eas update --branch preview --message "Add module 13: async & asyncio"

   # then production
   eas update --branch production --message "Add module 13: async & asyncio"
   ```
   `eas update` auto-bundles for both platforms and prints an update group ID + the
   runtime version it targets. Confirm that runtime version matches your live builds.

3. **Verify runtime compatibility**
   ```bash
   eas update:list --branch production
   ```
   If the update's runtime version differs from your shipped build's, existing
   installs will **not** pick it up — you changed something native and need a new
   store build.

4. **On device:** open the app twice (first launch downloads in the background, second
   launch runs the new bundle), or use **Settings → Check for updates → Restart to
   apply update** to apply immediately.

### Rolling back

```bash
eas update:list --branch production                # find a known-good update group id
eas update:republish --group <good-group-id> --message "Roll back module 13"
```
Or point the channel at a different branch:
```bash
eas channel:edit production --branch production-hotfix
```

### Useful commands

```bash
eas update:list --branch production      # history for a branch
eas update:view <group-id>               # details of one update
eas branch:list                          # all branches
eas channel:list                         # channel → branch mapping
```

---

## Behaviour & failure handling (already implemented)

- **Offline / network error / timeout** → `checkForUpdate` / `downloadUpdate` resolve
  to a typed `error` outcome (never throw); the last error + a `failureCount` are
  persisted. Settings shows a "tap to retry" row.
- **Corrupted metadata blob** → `readUpdateMetadata` falls back to
  `DEFAULT_UPDATE_METADATA`.
- **No update available** → status `up-to-date`, "You have the latest lessons",
  timestamped "checked 5m ago".
- **Download finished** → status `downloaded`; applies automatically on next cold
  start, or immediately via the "Restart to apply update" button.
- **Crash between download and restart** → the pending update is remembered in
  metadata and `expo-updates` still launches it on the next start;
  `syncRuntimeMetadata()` clears the pending flag once it's the running bundle.
- **Web / Expo Go / dev build** → `isUpdatesSupported()` is `false`; all calls are
  no-ops and the UI shows a passive note.
