# RIDER Launcher

**RIDER Launcher** is an Android launcher project that brings interactive 3D character backgrounds and home-screen customization together in one experience.

Designed and developed by **RIDER**, the project combines a custom interface with modern web and Android technologies for a **premium look and feel**.

## Features

- Interactive 3D character backgrounds.
- Android home-screen launcher experience with an app drawer.
- Premium customization interface and experience.
- **Character Selection:** Choose from the available 3D characters.
- **Character Scale Control:** Adjust the character's size.
- **Horizontal Position Control:** Move the character left or right on the screen.
- **Vertical Position Control:** Move the character up or down on the screen.
- **Lighting Presets:** Choose Studio, Golden, Cyber, or Moonlight lighting.
- **Lighting Brightness Control:** Adjust the character's lighting brightness.
- **Animation Speed Control:** Customize the character's movement speed.
- **Auto-Rotation Control:** Turn automatic character rotation on or off.
- **Wallpaper Dimming Control:** Adjust the background dimming level.
- **Custom Gallery Wallpaper:** Select an image from your device gallery and set it as the wallpaper background.
- **Reset Customization:** Restore the character's pose, scale, position, lighting, and animation settings to their defaults.
- **Wallpaper Preview and Apply:** Preview the customized wallpaper and apply it to the Lock Screen, Home Screen, or both.
- Android integration powered by Capacitor.
- 3D rendering powered by Three.js.

## Technology Stack

- React
- TypeScript
- Vite
- Three.js
- Capacitor (Android)

## Project Requirements

- Node.js and npm
- Android Studio and Android SDK for native Android development
- Java / Android build tools compatible with the installed Capacitor Android version

## Getting Started

Clone the repository:

```bash
git clone https://github.com/RIDER013/RIDER-Loncher-.git
cd RIDER-Loncher-
```

Install dependencies:

```bash
npm install --legacy-peer-deps
```

Start the development server:

```bash
npm run dev
```

Create a production web build:

```bash
npm run build
```

The Android build workflow is available in **GitHub Actions** under `.github/workflows/android-apk.yml`. Run the workflow from the repository's Actions tab to generate the Android build artifact.

## Development

The main application source code is in the `src/` directory. Public assets and project resources are maintained in their respective `public/` and `assets/` directories.

Please review the existing project configuration and workflow before changing build settings.

## Original Design & Development

RIDER Launcher is designed and developed by **RIDER**. The application interface, original project code, and app functionality are part of the RIDER Launcher project.

## 3D Character Model Credit

One 3D character model used in this application is sourced from Sketchfab. The model remains the property of its original creator and is used subject to the applicable license. Please refer to the original Sketchfab model page for creator attribution and license details.

---

**Project:** RIDER Launcher  
**Repository:** https://github.com/RIDER013/RIDER-Loncher-
