# GOAT Vault

**GOAT Vault** is an offline-first desktop application for software engineers and competitive programmers to store, organize, deeply understand, and revise Data Structures & Algorithms (DSA) problems across platforms like LeetCode, TakeUForward, Codeforces, CSES, CodeChef, and AtCoder.

Everything is saved locally on your disk (`vault-data/`) with no external database required—and you can transfer all your problems, approaches, revision history, tricks, and tags to another device simply by shifting the `vault-data/` folder or exporting a portable `.json` backup.

---

## Download

Download the latest installers from [GitHub Releases](https://github.com/anshcodes22/goat-vault/releases/latest):

### Windows (x64)
- **Installer (`.exe`)**: [goat-vault-1.0.0-win-x64-setup.exe](https://github.com/anshcodes22/goat-vault/releases/latest/download/goat-vault-1.0.0-win-x64-setup.exe) — standard Windows setup wizard (adds Start Menu & Desktop shortcuts).
- **Portable (`.exe`)**: [goat-vault-1.0.0-win-x64-portable.exe](https://github.com/anshcodes22/goat-vault/releases/latest/download/goat-vault-1.0.0-win-x64-portable.exe) — single-file executable, no installation required.

### Linux (x64)
- **Ubuntu / Debian (`.deb`) — Recommended for Installation**: [goat-vault-1.0.0-linux-amd64.deb](https://github.com/anshcodes22/goat-vault/releases/latest/download/goat-vault-1.0.0-linux-amd64.deb)
  ```bash
  sudo apt install ./goat-vault-1.0.0-linux-amd64.deb
  ```
- **Any Linux Distro (`.AppImage`) — Portable / No Install**: [goat-vault-1.0.0-linux-x86_64.AppImage](https://github.com/anshcodes22/goat-vault/releases/latest/download/goat-vault-1.0.0-linux-x86_64.AppImage)
  ```bash
  chmod +x goat-vault-1.0.0-linux-x86_64.AppImage
  ./goat-vault-1.0.0-linux-x86_64.AppImage
  ```

---

## Key Features

- **Synchronized Approach & Code Tabs:** View and edit multiple solution variants (*Brute Force*, *Better*, *Optimal*, or custom approaches) with synchronized state and an offline Monaco code editor.
- **Confusion & Mistakes Journal:** Capture why initial attempts failed, edge cases, and key takeaways for future revision.
- **Spaced-Repetition Revision Queue:** Track `firstSolvedAt`, log chronological revisits with notes, and filter problems due for review (7, 14, 30, or custom days).
- **Known Tricks & Reusable Snippets:** Save and search common DSA patterns and templates by language and tag.
- **Fast Search, Filtering & Analytics:** Filter by platform, topic, custom tag, difficulty, language, revisit status, and confusion notes with live dashboard metrics.
- **Portable Local Disk Storage & Transfer:** All data is stored locally in `vault-data/`. Transfer to another device by shifting the folder or using **Data & Transfer** in the sidebar to load a shifted folder or export/import a `.json` backup.
