# PitchXI CI/CD Setup Guide (`test` + `main`)

Workflow file: [`.github/workflows/ci-cd.yml`](../.github/workflows/ci-cd.yml)

## Branch Strategy

| Branch | GitHub Environment | Triggers | Outputs |
|---|---|---|---|
| `test` | `test` | Push / PR to `test` | Backend CI (Postgres 16) + Admin Vite build + Flutter test → triggers **Test Render Deploy Hook** + builds **Test APK** & **Test IPA** artifacts |
| `main` | `production` | Push / PR to `main` | Full CI → triggers **Production Render Deploy Hook** + **Vercel Production Deploy** + builds **Production APK + Play Store AAB** + **Production IPA** + publishes **GitHub Release** |

> Disable **Auto-Deploy** on Render if you only want Render to deploy *after* GitHub Actions CI passes.

---

## 1. Create Two GitHub Environments

In GitHub Repo → **Settings → Environments**, create:
1. `test`
2. `production`

Configure the following Variables & Secrets inside each environment:

### Required / Core Deployment Keys (per environment)

| Kind | Name | `test` Environment Value | `production` (`main`) Environment Value |
|---|---|---|---|
| **Secret** | `RENDER_DEPLOY_HOOK_URL` | Render Test Web Service → Settings → **Deploy Hook URL** | Render Production Web Service → Settings → **Deploy Hook URL** |
| **Variable** | `API_BASE_URL` | `https://<pitchxi-test-api>.onrender.com/api/v1` | `https://<pitchxi-prod-api>.onrender.com/api/v1` |
| **Variable** | `VITE_API_BASE_URL` | Same as `API_BASE_URL` (for Admin preview) | Same as `API_BASE_URL` (for Admin production) |
| **Variable** | `GOOGLE_SERVER_CLIENT_ID` | *(Optional)* Web OAuth Client ID for Google Sign-In `idToken` | *(Optional)* Production Web OAuth Client ID |

### Vercel Admin Dashboard Deploy (per environment — optional if Vercel Git Auto-Deploy is enabled)

| Kind | Name | Purpose |
|---|---|---|
| **Secret** | `VERCEL_TOKEN` | Vercel Account Token |
| **Secret** | `VERCEL_ORG_ID` | From Vercel Project Settings / `.vercel/project.json` |
| **Secret** | `VERCEL_PROJECT_ID` | From Vercel Project Settings / `.vercel/project.json` |
| **Secret** | `VERCEL_DEPLOY_HOOK_URL` | Alternative: Vercel Deploy Hook URL (used if CLI tokens are not set) |

---

## 2. Production Mobile Signing Secrets (`production` Environment)

### Android Play Store Signing (`.apk` & `.aab`)

Generate an upload keystore locally once:
```bash
keytool -genkey -v -keystore upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```
Encode to base64 and add to GitHub `production` Secrets:

| Secret Name | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Base64 contents of `upload-keystore.jks` (`[Convert]::ToBase64String([IO.File]::ReadAllBytes("upload-keystore.jks"))`) |
| `ANDROID_KEY_ALIAS` | Keystore alias (e.g. `upload`) |
| `ANDROID_STORE_PASSWORD` | Keystore password |
| `ANDROID_KEY_PASSWORD` | Key password |

*(If omitted, builds still succeed using the debug key for testing.)*

### iOS App Store / TestFlight Signing (`.ipa`)

Add these Secrets to `production` (and optionally `test` with an Ad-Hoc profile):

| Secret / Variable | Name | Value |
|---|---|---|
| **Secret** | `IOS_BUILD_CERTIFICATE_BASE64` | Base64 `.p12` Apple Distribution certificate |
| **Secret** | `IOS_P12_PASSWORD` | Password for the `.p12` file |
| **Secret** | `IOS_PROVISION_PROFILE_BASE64` | Base64 `.mobileprovision` for `com.pitchxi.app` |
| **Secret** | `IOS_TEAM_ID` | 10-character Apple Developer Team ID |
| **Variable** | `IOS_EXPORT_METHOD` | Optional override (`app-store-connect`, `ad-hoc`, or `development`) |

*(If Apple secrets are omitted, `build-ios` runs `flutter build ios --release --no-codesign` and packages an unsigned `.ipa` artifact.)*
