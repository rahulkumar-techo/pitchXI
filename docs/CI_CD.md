# PitchXI Mobile CI/CD (`test` + `main`)

Workflow file: [`.github/workflows/ci-cd.yml`](../.github/workflows/ci-cd.yml)

- **Backend (Render)** and **Admin Dashboard (Vercel)** deploy automatically via their native GitHub integrations when commits hit the configured branch.
- **GitHub Actions** focuses exclusively on **Flutter testing**, **Android APK/AAB builds**, **iOS IPA builds**, and **GitHub Releases**.

## Branch Behavior

| Branch | GitHub Environment | Outputs |
|---|---|---|
| `test` | `test` | `dart analyze` + `flutter test` → builds **Test APK** (`PitchXI-test-v1.0.<run>.apk`) & **Test IPA** artifact |
| `main` | `production` | `dart analyze` + `flutter test` → builds **Production APK + Play Store AAB** & **Production IPA** + creates **GitHub Release** (`v1.0.<run>`) |

---

## GitHub Environment Configuration (`test` & `production`)

Add these in GitHub Repo → **Settings → Environments** (`test` and `production`) or as **Repository Secrets/Variables** if shared:

| Kind | Name | Value |
|---|---|---|
| **Variable / Secret** | `API_BASE_URL` | Render live API URL (`https://pitchxi.onrender.com/api/v1`) |
| **Variable / Secret** | `GOOGLE_SERVER_CLIENT_ID` | *(Optional)* Web OAuth Client ID for Google Sign-In `idToken` |

### Optional Production Signing Secrets (`production`)

- **Android Play Store (`.apk` & `.aab`)**: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEY_ALIAS`, `ANDROID_STORE_PASSWORD`, `ANDROID_KEY_PASSWORD` *(uses Android debug key if omitted)*
- **iOS App Store / TestFlight (`.ipa`)**: `IOS_BUILD_CERTIFICATE_BASE64`, `IOS_P12_PASSWORD`, `IOS_PROVISION_PROFILE_BASE64`, `IOS_TEAM_ID`, optional var `IOS_EXPORT_METHOD` *(builds unsigned `.ipa` via `--no-codesign` if omitted)*
