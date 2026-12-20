# GOAT Vault

GOAT Vault is an offline-first desktop application for students, software engineers, and competitive programmers to store, organize, and review Data Structures and Algorithms (DSA) problems across LeetCode, TakeUForward, Codeforces, CSES, CodeChef, and AtCoder.

All data is stored locally as portable JSON files inside `vault-data/` with no external database required.

## Features

- **Desktop Workspace & Landing Swirl:** Split editorial entry screen with animated concentric DSA topic rings leading into a minimalist dark OS desktop with 3D folder navigation.
- **IDE-Style Add Problem Flow:** Sticky file-tab layout (`info.md`, `tags.json`, `code.tsx`, `notes.md`) with automatic scroll-spy switching, custom tag creation via `Other`, and an embedded dark-grey Monaco editor.
- **Synchronized Approach Variants:** Store separate explanations, time/space complexities, and implementations for Brute Force, Better, Optimal, or custom approaches.
- **Patterns & Descriptions:** Problems grouped into cards by pattern and tag. Open a scrollable list of all problems in a pattern or save persistent pattern descriptions to disk.
- **Known Tricks Library:** Compact two-column dark snippet cards for storing reusable algorithms, bitwise hacks, and copyable templates.
- **Submission Streak Heatmap:** Scrollable 9-week activity grid tracking real problem submissions (not visits) with arrow-key navigation, week browsing, and hover counts.
- **Stats Dashboard:** Total solved across platforms, difficulty distribution, platform breakdown, top topics and tags, and recently added problems.
- **Portable Local Storage & Transfer:** Shift the `vault-data/` folder or export/import `.json` backups to move data across devices.
- **GitHub Update Checker:** Settings folder surfaces an orange notification dot when a newer commit or release is pushed to GitHub.

## Tech Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS, React Router, Monaco Editor, Lucide Icons, Axios
- **Backend:** Node.js, Express
- **Desktop:** Electron, electron-builder
- **Storage:** Local JSON disk storage (`vault-data/`)
- **CI/CD:** GitHub Actions

## Download (Latest: v1.1.0)

Download the latest installers from [GitHub Releases (v1.1.0)](https://github.com/anshcodes22/goat-vault/releases/tag/v1.1.0):

### Windows (x64)
- **Installer (`.exe`):** [goat-vault-1.1.0-win-x64-setup.exe](https://github.com/anshcodes22/goat-vault/releases/download/v1.1.0/goat-vault-1.1.0-win-x64-setup.exe)
- **Portable (`.exe`):** [goat-vault-1.1.0-win-x64-portable.exe](https://github.com/anshcodes22/goat-vault/releases/download/v1.1.0/goat-vault-1.1.0-win-x64-portable.exe)

### Debian / Ubuntu (x64)
- **Debian Package (`.deb`):** [goat-vault-1.1.0-linux-amd64.deb](https://github.com/anshcodes22/goat-vault/releases/download/v1.1.0/goat-vault-1.1.0-linux-amd64.deb)
  ```bash
  sudo apt install ./goat-vault-1.1.0-linux-amd64.deb
  ```

### Linux (x64)
- **AppImage (`.AppImage`):** [goat-vault-1.1.0-linux-x86_64.AppImage](https://github.com/anshcodes22/goat-vault/releases/download/v1.1.0/goat-vault-1.1.0-linux-x86_64.AppImage)
  ```bash
  chmod +x goat-vault-1.1.0-linux-x86_64.AppImage
  ./goat-vault-1.1.0-linux-x86_64.AppImage
  ```

## Local Development

```bash
npm install
npm install --prefix client
npm install --prefix server
npm run dev
```

To launch the Electron desktop app in development:

```bash
npm run electron:dev
```
