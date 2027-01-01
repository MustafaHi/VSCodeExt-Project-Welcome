# Meridian — Project Welcome for VS Code

Replaces the default VS Code Welcome tab with a zero-setup local project launcher and customizable bento dashboard built on real local data.

![Meridian — Project Welcome dashboard preview](media/preview.webp)

## Features
- **Zero-Setup Local Discovery**: Automatically scans common project directories (`~/Projects`, `~/Documents/Projects`, `~/Code`, `~/dev`, `~/repos`)—or custom paths in `meridian.scanFolders`—up to 2 levels deep for Git repositories, detects `.git/HEAD` branches and local icons (32 KB cap), and remembers every opened workspace.
- **Quick Open Cards**: Dedicated **Pinned** row and **Projects** row with live filtering, one-click open (current or new window), and pin/unpin toggles.
- **Merged Projects & Tasks**: Select any local repo to manage its checkable todo list, add tasks, edit metadata, or link a folder—all in one panel.
- **Local Git Activity**: Displays recent commits and merges parsed directly from local `.git/logs/HEAD` reflogs (fast, offline, no child processes).
- **Modular Panel Grid (`+ Add panel` & `Customize`)**: Add, remove, drag-and-drop reorder, and resize panels across a 12-column grid (mouse corner handle or keyboard `ArrowLeft`/`ArrowRight`; double-click or `Enter`/`Home` to reset)—saved in VS Code `globalState`.
- **Visual Toggles**:
  - **Palettes**: `Split Editorial` (default — dark shell `#121216` with `#E8E9EC` split panel, lavender & butter accents) and `Obsidian Mono` (unified dark hairline canvas `#141416` with lavender & white active pills)
  - **Hue bg**: Toggle the soft ambient hue background
  - **Colored cards**: Toggle subtle tinted hue colors on panels and project cards
  - **Project icons**: Show detected local `icon.svg` / `icon.png` / `favicon` or fallback icon/initial

## Architecture
- **Extension Host** (`src/extension.ts` → `out/extension.js`): Strict TypeScript managing VS Code commands, settings, `globalState` persistence, local repo discovery, `.git/HEAD` branch & `.git/logs/HEAD` commit parsing, and local icon discovery.
- **Webview UI** (`webview-src/` → `media/dist/`): Strict TypeScript + **Svelte 5** runes, bundled with **Vite+** (`vp`).

## Scripts
```powershell
npm run check   # Type-check extension host (tsc) and webview (svelte-check)
npm run lint    # Lint via Vite+ (vp lint)
npm run format  # Format via Vite+ (vp fmt)
npm run build   # Compile extension host and build webview bundle
npm run dev     # Watch-build webview bundle
```

## Run Locally
1. Install dependencies and build:
   ```powershell
   npm install && npm run build
   ```
2. Open this folder in VS Code and press **F5** to launch the Extension Development Host.
3. Run **Meridian: Open Welcome Screen** from the Command Palette (`Ctrl+Shift+P`), or restart to see it auto-open on startup.

## Package as `.vsix`
```powershell
npm install && npm run build
npx @vscode/vsce package
code --install-extension meridian-welcome-1.0.1.vsix
```
