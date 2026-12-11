# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

CHERRY UI UPDATE

1. Replace: C:\Projects\CHERRY_\src\App.jsx with App.jsx from this package.
2. Copy cherry-layout.css into: C:\Projects\CHERRY_\src\styles\cherry-layout.css
   (create the file if it does not exist).
3. Save both files. Vite should reload automatically.
4. Run in PowerShell:
   cd C:\Projects\CHERRY_
   npm run build

This update adds five sidebar sections: Home, Explore, Notes, Social, Profile.
Home includes memory cards and summary counts. Explore contains Maps and Collections.
The Maps screen is currently a designed placeholder; actual map/location functionality
is not implemented yet. Social and Profile are also placeholders for the next build.
Existing memory, note and collection data remains in the same Dexie database.


CHERRY MAP UPDATE

1. Install packages in the project folder:
   npm install leaflet react-leaflet

2. Replace C:\Projects\CHERRY_\src\App.jsx with this package's src/App.jsx.
3. Create src\components if needed and copy MemoryMap.jsx there.
4. Copy cherry-map.css into src\styles. Keep your existing cherry.css and cherry-layout.css.
5. Run npm run build, then refresh the browser.

To map a memory, add/edit it, enter a place name, then use 'Use my current location' or enter latitude and longitude. Browser location requires permission and usually works on localhost or HTTPS. The map uses OpenStreetMap tiles and requires an internet connection.
