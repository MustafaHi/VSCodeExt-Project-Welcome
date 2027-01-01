# Changelog

All notable changes to **Meridian — Project Welcome** are documented in this file.

## [1.0.1] - 2027-01-01

### Changed
- **Instant startup priority**: Switched `activationEvents` to `["*"]` and removed the `300ms` startup delay so Meridian opens immediately when VS Code launches.
- **Non-blocking first paint**: `sendInitState()` renders cached state and active workspace immediately, then runs repo scanning and `.git/logs/HEAD` commit parsing asynchronously in the background.
- **Instant tab switching**: Enabled `retainContextWhenHidden: true` on the Welcome webview panel.
- **Focused Quick Open & Projects lists**: Both lists now display recently opened workspaces and manually added projects (sorted most recent first); Quick Open still searches all discovered repos on disk when filtering.
- **UI polish**: Refined selected project highlight on **Split Editorial**, hid pin buttons until hover/focus, and updated `README.md` with the WebP preview banner (`media/preview.webp`).

## [0.1.0] - 2027-01-01

### Added
- **Zero-setup local project discovery**: Scans common development folders (`~/Projects`, `~/Documents/Projects`, `~/Code`, `~/dev`, `~/repos`) or custom `meridian.scanFolders` paths up to 2 levels deep for Git repositories, detects `.git/HEAD` branches and local icons (32 KB cap), and remembers opened workspaces.
- **Quick Open project cards**: Dedicated **Pinned** row and recent/manual **Projects** row with live search across all discovered repos, one-click open (current or new window), and hover-only pin toggles.
- **Merged Projects & Tasks panel**: Side-by-side workspace selector (sorted by most recently opened & manual projects) and per-project todo list with scrollable overflow matching the card height.
- **Local Git activity panel**: Parses recent commits and merges directly from local `.git/logs/HEAD` reflogs (no child processes) with an on-demand **Sync** action.
- **Scratchpad & Tasks summary panels**: Persistent local notes and real task/pinned counts across tracked repositories.
- **5 built-in themes & appearance popup**: **Split Editorial**, **Obsidian Mono**, **Paper Light**, **Forest Slate**, and **Warm Ember** alongside **Hue background**, **Colored cards**, **Project icons**, and **Reset layout** inside one top-bar popup menu.
- **Modular 12-column bento grid**: Add, remove, drag-and-drop reorder, and resize panels (mouse corner handle or keyboard `ArrowLeft`/`ArrowRight`).
- **Command Palette (`Ctrl+K`)**: Quickly run actions, switch themes, rescan repos, and open pinned/tracked projects.
- **TypeScript + Vite+ toolchain**: Strict TypeScript extension host (`src/extension.ts` → `out/extension.js`) and Svelte 5 runes webview bundled with Vite+.
