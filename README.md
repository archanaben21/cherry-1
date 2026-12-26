# CHERRY — Your Personal Space

**CHERRY** is a privacy-focused personal memory application designed to help people organise, preserve and revisit meaningful moments through photos, memories, notes and collections.

Built with React and Vite, CHERRY combines local-first data storage, encryption, cloud services and Progressive Web App (PWA) capabilities to provide a personal space accessible through modern browsers and supported mobile platforms.

**Live application:** https://cherry-rose.vercel.app  
**Repository:** https://github.com/archanaben21/cherry

---

## 1. Project Overview

CHERRY aims to provide a personal digital environment where users can:

- Create and organise personal memories.
- Store and manage photographs.
- Write private notes.
- Organise memories into collections.
- Revisit photographs and memories through map-based features.
- Maintain a personal profile and profile posts.
- Explore social features.
- Protect locally stored information using encryption and device authentication.

The application follows a privacy-first approach, with local storage and encryption playing important roles in its architecture.

## 2. Main Features

### Home
- Personal dashboard.
- Memory cards and summary information.
- Quick access to important application sections.

### Explore
- Memories.
- Collections.
- Favourites and Photo Library.
- Memory map and location-related functionality.

### Notes
- Create and manage personal notes.
- Store note records in the local database.
- Protect supported records through encryption.

### Friends / Social
- Social feed interface.
- Photo-based social posts.
- Photo upload validation.
- Social discovery and interaction interfaces.

### Profile
- Personal profile management.
- Profile photographs and posts.
- Private profile-post storage.

### Camera and Photo Management
- Capture or select photographs.
- Add photographs to Favourites.
- Create social posts.
- Add profile posts.
- Preserve photograph metadata where supported.

### Settings
- Application preferences.
- Theme selection.
- Account and device-related settings.

## 3. Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React 19 |
| Build tool | Vite 8 |
| Programming language | JavaScript (ES modules) |
| Local database | Dexie.js / IndexedDB |
| Backend services | Supabase |
| Authentication | Supabase Auth |
| Cloud database | Supabase |
| Cloud file storage | Supabase Storage |
| Encryption | Web Crypto API |
| Encryption algorithm | AES-256-GCM |
| Key derivation | PBKDF2-SHA256 |
| Image metadata | Exifr |
| Maps | Leaflet, React Leaflet |
| Icons | Lucide React |
| Resumable uploads | tus-js-client |
| PWA | vite-plugin-pwa / Workbox |
| Mobile integration | Capacitor |

## 4. Application Architecture

CHERRY uses a frontend application supported by local database services and Supabase cloud services.

### Frontend

The React application manages:
- User interface and navigation.
- Memories, Notes and Collections.
- Photo management.
- Profile and social interfaces.
- Authentication screens.
- Settings and themes.

### Local data layer

Dexie.js provides access to IndexedDB through the `CHERRY_Database` database.

The database contains tables for:

- `memories`
- `notes`
- `collections`
- `appMeta`
- `localPhotos`
- `photoLibrary`
- `profilePosts`
- `socialPosts`
- `photoLibrarySecure`

Versioned database migrations support changes to the local data structure.

### Backend and cloud services

Supabase provides:
- User authentication.
- Email verification.
- Cloud database access.
- Photo storage.
- Signed URL generation.
- Encrypted master-key backup and recovery support.

### Simplified architecture

```text
                 CHERRY APPLICATION
                         |
                   React + Vite
                         |
          +--------------+--------------+
          |              |              |
       Features       Components      Auth
          |              |              |
          +--------------+--------------+
                         |
                   Service Layer
                         |
             +-----------+-----------+
             |                       |
       Local Services           Supabase Services
             |                       |
       Dexie / IndexedDB        Authentication
             |                  Cloud Database
       Web Crypto API           Cloud Storage
             |
       Encrypted Records
       Local Photographs
       Device Key Management
```

## 5. Project Structure

```text
CHERRY_/
│
├── public/
│
├── src/
│   ├── auth/
│   │   ├── AuthCallback.jsx
│   │   ├── AuthGate.jsx
│   │   ├── EmailLoginScreen.jsx
│   │   ├── ForgotPinScreen.jsx
│   │   ├── LoginScreen.jsx
│   │   ├── RecoveryKeyScreen.jsx
│   │   ├── ResetPinScreen.jsx
│   │   ├── SetupPinScreen.jsx
│   │   ├── SignupScreen.jsx
│   │   └── VerifyEmailScreen.jsx
│   │
│   ├── components/
│   │   ├── cameraPage.jsx
│   │   ├── HomeDashboard.jsx
│   │   ├── ItemEditor.jsx
│   │   ├── MemoryMap.jsx
│   │   ├── Notes.jsx
│   │   ├── PhotoActionsPage.jsx
│   │   ├── PhotoLibrary.jsx
│   │   ├── ProfileEdit.jsx
│   │   ├── ProfilePosts.jsx
│   │   ├── Settings.jsx
│   │   ├── SocialFeed.jsx
│   │   └── ThemeSwitcher.jsx
│   │
│   ├── database/
│   │   └── db.js
│   │
│   ├── features/
│   │   ├── collections/
│   │   ├── memories/
│   │   └── notes/
│   │
│   ├── services/
│   │   ├── authController.js
│   │   ├── authService.js
│   │   ├── authStorage.js
│   │   ├── backupService.js
│   │   ├── dataService.js
│   │   ├── encryptionService.js
│   │   ├── keyManagementService.js
│   │   ├── localKeyService.js
│   │   ├── masterKeySafetyService.js
│   │   ├── localPhotoService.js
│   │   ├── photoLibraryService.js
│   │   ├── photoService.js
│   │   ├── pinService.js
│   │   ├── profilePosts.js
│   │   ├── profileService.js
│   │   ├── restoreService.js
│   │   ├── socialPosts.js
│   │   └── supabase.js
│   │
│   ├── styles/
│   │   ├── cherry-auth.css
│   │   ├── cherry-home.css
│   │   ├── cherry-layout.css
│   │   ├── cherry-map.css
│   │   ├── cherry-notes.css
│   │   ├── cherry-profile.css
│   │   ├── cherry-settings.css
│   │   ├── cherry-social.css
│   │   ├── cherry-themes.css
│   │   └── cherry.css
│   │
│   ├── App.jsx
│   ├── App.css
│   ├── index.css
│   └── main.jsx
│
├── capacitor.config.json
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── .gitignore
└── README.md
```

## 6. Privacy and Security Architecture

Security is an important part of CHERRY's design.

### Local data encryption

The application uses the Web Crypto API and AES-256-GCM to encrypt supported locally stored information.

The encryption service supports:
- AES-GCM authenticated encryption.
- 256-bit encryption keys.
- Random 12-byte initialization vectors.
- 128-bit authentication tags.
- JSON record encryption and decryption.

### Master-key management

CHERRY uses a local master-key architecture.

The key-management implementation includes:
- Master-key generation.
- Recovery-key generation.
- Encryption of the master key for recovery.
- Recovery-key-based master-key restoration.
- Local master-key access management.

PBKDF2-SHA256 with 310,000 iterations is used for PIN and recovery-key wrapping operations in the relevant key-management flows.

### Device PIN

The application supports a four-digit device PIN.

The PIN service uses:
- PBKDF2-SHA256.
- 310,000 iterations.
- A random 16-byte salt.
- A 256-bit derived verifier.
- Five incorrect attempts before temporary lockout.
- A five-minute lockout period.

The PIN verifier and lockout information are stored locally using browser storage.

### Encrypted application records

The encryption and data services support encrypted storage for:
- Memories.
- Notes.
- Collections.
- Local memory photographs.
- Profile information.
- Profile posts.
- The secure Photo Library storage.

Migration routines support the conversion of eligible legacy records into encrypted records.

The application also uses migration markers to track completed encryption operations.

### Cloud storage security

Cloud photographs use a private Supabase Storage workflow.

The photo service includes:
- Owner-specific storage paths.
- Authenticated upload operations.
- Resumable uploads through TUS.
- Signed URL generation.
- Ownership checks in application code.

Cloud storage security also depends on the Supabase database and Storage access policies configured in the deployed project.

**Security scope:** Local encryption and cloud storage access are separate parts of the architecture. The current implementation should not be described as end-to-end encrypted cloud photo storage without additional verification of client-side encryption and server-side access controls.

## 7. Authentication Workflow

CHERRY uses Supabase authentication alongside local device authentication.

The general workflow is:

1. User registers using account information.
2. Supabase sends an email verification link.
3. The application validates the authenticated session.
4. The device is associated with the account.
5. The user creates a four-digit device PIN.
6. Subsequent access requires an authenticated account session and local PIN verification.

The application also includes email-based recovery and account logout workflows.

## 8. Progressive Web App and Mobile Support

CHERRY includes PWA functionality through `vite-plugin-pwa`.

The configuration provides:
- Installable application manifest.
- Standalone display mode.
- Custom application icon.
- Automatic service-worker updates.
- Workbox asset caching.
- Navigation fallback to the application entry point.

Capacitor configuration:

```json
{
  "appId": "com.cherry.memory",
  "appName": "CHERRY",
  "webDir": "dist"
}
```

This configuration supports preparing the web application for native Android and iOS projects through Capacitor.

PWA installation and offline availability depend on the browser, device and features being accessed. Cloud-dependent operations still require network access.

## 9. Installation and Setup

### Prerequisites

Install:
- Node.js (compatible with the installed Vite version).
- npm.
- Git.
- A Supabase project.

### Step 1: Clone the repository

```bash
git clone https://github.com/archanaben21/cherry.git
cd cherry
```

### Step 2: Install dependencies

```bash
npm install
```

### Step 3: Configure environment variables

Create a `.env.local` file in the project root.

Add:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_GEOAPIFY_API_KEY=your_geoapify_api_key
```

Replace the example values with the appropriate service values. The Geoapify key
provides city and country labels for map coordinates. Restrict its allowed
website origins and usage quota in Geoapify. Geoapify attribution is shown on
the map.

Do not commit `.env.local` or expose private service-role keys.

### Step 4: Configure Supabase

Configure the Supabase project with the authentication, database tables, storage bucket, database functions and access policies required by the application services.

The application expects the `cherry-photos` Storage bucket and uses Supabase authentication and database services.

### Step 5: Start the development server

```bash
npm run dev
```

To use the configured development port:

```bash
npm run dev -- --port 5174
```

Open the local URL displayed by Vite in your browser.

### Step 6: Create a production build

```bash
npm run build
```

### Step 7: Preview the production build

```bash
npm run preview
```

## 10. Available Commands

| Command | Description |
|---|---|
| `npm install` | Install project dependencies |
| `npm run dev` | Start the development server |
| `npm run dev -- --port 5174` | Start on port 5174 |
| `npm run build` | Build the production application |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run Oxlint |

## 11. Development and Deployment

CHERRY uses Vite for development and production builds.

The production output is generated in the `dist/` directory.

The application is deployed through Vercel:

https://cherry-rose.vercel.app

For a deployment, configure the required Supabase environment variables in the hosting provider's environment settings.

## 12. Current Development Considerations

The following areas require continued testing and improvement:

- Complete verification of backup and restore workflows.
- Verify encrypted data restoration across different devices.
- Complete Photo Library migration and legacy-data verification.
- Review Supabase Storage and database Row Level Security policies.
- Verify cloud-photo access restrictions.
- Test PWA installation and behaviour across browsers and devices.
- Perform end-to-end testing of authentication, recovery and data persistence.
- Continue reviewing application security and error handling.

These considerations are part of the ongoing development process.

## 13. Future Improvements

Potential areas for future development include:

- More comprehensive cross-device backup and restoration.
- Further cloud storage security improvements.
- Expanded memory organisation and search.
- Improved social discovery and interaction.
- Additional privacy controls.
- Broader device compatibility testing.
- Accessibility and performance improvements.

## 14. Author and Project

**CHERRY — Your Personal Space**

Developed as an independent software project exploring privacy-focused application design, personal data management, local-first storage, web technologies and applied cryptography.

- GitHub: https://github.com/archanaben21
- Repository: https://github.com/archanaben21/cherry
- Live application: https://cherry-rose.vercel.app

---

*CHERRY is an evolving project. Features, security controls and deployment configurations are subject to ongoing development and verification.*
