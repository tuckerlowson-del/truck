# Novera Haulage Simulator

A mobile and Linux trucking simulator prototype focused on South African road freight and off-road haulage.

## Targets
- Android APK (Capacitor WebView; game content and downloaded assets are bundled for offline play).
- Linux AppImage and Debian package (Electron; game content and downloaded assets are bundled for offline play).
- Browser development build (Vite).

## Build locally
Requirements: Node.js 24+, npm, and (for Android) Android Studio / SDK + JDK 21.

```bash
npm install
npm run assets:fetch
npm run dev
```

Build the web payload:
```bash
npm run build
```

Build Linux packages:
```bash
npm run package:linux
```

Build Android:
```bash
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

The GitHub Actions workflow downloads and pins the free assets before packaging both platforms. Tagged releases contain the Android APK, Linux AppImage and Debian package.

## Performance
The game defaults to Performance mode: capped render resolution, low shadow quality, limited traffic count and frustum-aware scenery. High mode is optional. The 3D renderer targets WebGL 1-compatible Three.js APIs for broader support; if WebGL is unavailable, a lightweight fallback scene is shown.

## Assets and licensing
- Semi truck + trailer LOD2: Tevy, CC0 1.0, pinned v1 model.
- Police car: Kenney model via Carve, CC0 1.0.
- Truck trailer prop: Grab3D lightweight truck trailer, CC0 1.0.
- Vehicle set: Kenney Car Kit, CC0 1.0.
- Interface sound pack: Kenney Interface Sounds, CC0 1.0.
- Dynamic engine, rain, gravel, air-brake and horn layers are synthesized locally with Web Audio so they work offline and do not require streaming.

See `ASSET-LICENSES.md` for source URLs and attribution notes. All game logic and UI are original project code.
