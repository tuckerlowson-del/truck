# Novera Haulage Simulator

An offline-first 3D trucking simulator prototype focused on South African road freight, long-haul routes and off-road deliveries.

**Repository:** https://github.com/tuckerlowson-del/truck  
**Releases:** https://github.com/tuckerlowson-del/truck/releases  
**Build status:** https://github.com/tuckerlowson-del/truck/actions

## Platform builds

- **Android:** installable APK built with Capacitor 9.
- **Linux:** AppImage and Debian (.deb) packages built with Electron.
- **Browser:** Vite development build for testing.

Release packages include the built web game and any 3D models/sound packs successfully fetched by the asset pipeline. Assets are loaded from the local app bundle at runtime, so installed builds do not need to stream models, fonts or audio. The procedural vehicle and scenery fallbacks keep the build usable when an optional upstream model is unavailable.

## Game features

- 8 freight contracts across a fictionalized Gauteng / Highveld freight network.
- Highway, gravel, mud and snow/ice surface handling.
- Weather states: clear, rain, fog and snow.
- Steering, braking, differential lock, manual gear ranges and optional automatic shifting.
- Traffic vehicles and a police checkpoint vehicle.
- Chase, high and cab camera positions.
- Fuel, truck condition, cargo condition, delivery rewards and career balance.
- Responsive touch controls, keyboard controls and standard gamepad input.
- Synthesized engine, horn and weather audio; supported haptic feedback.
- Performance and High graphics profiles.

This is a prototype: road layouts and destinations are fictionalized, physics are lightweight gameplay approximations, and the cockpit is a camera mode rather than a fully modelled interactive interior. It does not use live Google Maps, hardware ray tracing or a full rigid-body truck physics engine.

## Build locally

### Requirements

- Node.js 24 or later and npm.
- Linux packaging: Linux x64.
- Android packaging: Android SDK Platform 37, Android build tools, JDK 21 and Capacitor 9 tooling.

### Install, fetch assets and run

```bash
npm install
npm run assets:fetch
npm run dev
```

The Vite development server prints its local URL after it starts.

### Build the web game

```bash
npm run build
```

The generated offline web payload is in `dist/`.

### Build Linux packages

```bash
npm run package:linux
```

Outputs are written to `out/linux/` as an AppImage and a Debian package. The AppImage is the portable Linux option.

### Build an Android APK

Run this once to create the native Android project:

```bash
npx cap add android
```

Then build:

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

## GitHub Actions and releases

Every push to `main` runs `.github/workflows/release.yml`. It installs the build tools, downloads the asset packs, builds the Vite bundle, creates the Android APK and Linux packages, computes SHA-256 checksums, and publishes the files to the GitHub Releases page.

The Android artifact is debug-signed for testing. A production or store release needs a separately managed signing key; do not commit a private keystore or passwords to the repository.

- [Latest GitHub Actions runs](https://github.com/tuckerlowson-del/truck/actions)
- [GitHub Releases](https://github.com/tuckerlowson-del/truck/releases)

## Performance

Performance mode is selected by default and uses reduced rendering resolution, fewer scenery objects, limited traffic and disabled real-time shadows. High mode increases the rendering load. The Dell Inspiron 1545 with Intel GMA 4500MHD should use Performance mode; actual frame rate depends on browser/WebGL driver support and cannot be guaranteed without testing on the device.

## Asset sources and licensing

- Semi truck with 13.6 m trailer: Tevy, CC0 1.0. The build downloads the pinned LOD2 GLB (11,042 triangles) to reduce runtime GPU load.
- Police vehicle: Kenney-style police car model served by Carve, marked CC0 1.0.
- Separate trailer prop: Grab3D, marked CC0 1.0.
- NPC vehicle pack: Kenney Car Kit, CC0 1.0.
- UI sound collection: Kenney Interface Sounds, CC0 1.0.
- Engine, horn and weather sound layers are synthesized locally using Web Audio.

Asset files are fetched into `public/assets/` before packaging and copied into each platform build. Their download locations and license notes are listed in [ASSET-LICENSES.md](ASSET-LICENSES.md). The project does not use ripped assets from commercial trucking games.

## Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Accelerate | W / Up | Right trigger |
| Brake | S / Down | Left trigger |
| Steer | A / D or arrows | Left stick |
| Shift down / up | Q / E | Face buttons |
| Differential lock | V | — |
| Camera | C | — |
| Handbrake | Space | — |
| Horn | H | Face button |

Mobile touch controls appear in the driving screen.
