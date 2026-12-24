# CoalFlow Field Mobile App (Android APK + iOS)

Cross-platform **React Native + Expo (TypeScript)** app dedicated to **Transporters (Dispatchers / Independent Owners)** and **Drivers**.

- **Android:** builds a standalone installable `.apk` via EAS Build (`preview` profile).
- **iOS:** builds a TestFlight / App Store / ad-hoc `.ipa` from the exact same codebase (no Mac required when using EAS cloud build).
- **Instant testing:** run directly in **Expo Go** on both Android and iOS devices.

## Quick start (local)

```bash
cd apps/mobile
npm install
npx expo start
```

Scan the QR code with **Expo Go** (Android or iOS). Set your computer's LAN IP or deployed portal URL on the sign-in screen (e.g. `https://<your-domain>/api/v1`).

## Build Android `.apk` & iOS `.ipa`

> Note: `.apk` is Android-only; iOS requires an `.ipa` (or TestFlight / Expo Go).

```bash
npm install -g eas-cli
eas login

# Standalone Android APK (direct install)
eas build --platform android --profile preview

# iOS build (requires Apple Developer account for device/TestFlight install)
eas build --platform ios --profile preview
```

## Included workflows

- **Driver:** Next pickup & countdown, Trip register, Digital QR pass, Private offline-capable Grievance submission, EN/HI/OR language switcher, Offline sync queue.
- **Transporter / Owner:** Fleet readiness KPIs, FIFO Truck Check-In (3 distinct ranked destinations), Live immutable FIFO Queue monitor, Trip & assignment view, EN/HI/OR language switcher, Offline sync queue.
