# Meridian — Project Welcome for VS Code

Replaces the default VS Code Welcome tab with a flat, modular project management dashboard featuring customizable panels, local persistence, and Git-aware folder launching.

## Features
- **Modular Panel Grid (`+ Add panel` & `Customize`)**: Add, remove (in Customize mode), drag-and-drop reorder, and resize cards across the 12-column grid (mouse corner handle or keyboard `ArrowLeft`/`ArrowRight`; double-click or `Enter`/`Home` to reset) — saved in VS Code `globalState`.
- **Included Demo Panels**: Projects (`List` or `Cards` view with optional embedded project icons), Workspace Tasks (with quick-add), 26-week GitHub Contributions heatmap, Sprint Summary, Weekly Velocity bars, Pull Requests, Recent Activity, and Scratchpad.
- **Visual Toggles**:
  - **Palettes**: `Split Editorial` (default — dark shell `#121216` with crisp cool-gray split panel `#E8E9EC`, lavender & butter accents) and `Obsidian Mono` (unified dark hairline canvas `#141416` with soft lavender & white active pills)
  - **Hue bg**: Toggle the soft ambient hue background on or off
  - **Colored cards**: Toggle subtle tinted hue colors on panels and project cards
  - **Project icons**: Automatically displays a project's local `icon.svg` / `icon.png` / `favicon` when added from disk, falling back to an icon or initial badge
- **Real VS Code Actions**: Open folders, clone repositories, create new files, open recent workspaces, auto-detect `.git/HEAD` branches, and toggle `meridian.showOnStartup`.

## Architecture
- **Extension Host** (`extension.js`): Manages VS Code commands, settings, `globalState` persistence, async `.git/HEAD` branch detection, and local project icon discovery (32 KB cap).
- **Webview UI** (`webview-src/`): Built with **Svelte 5** and bundled with **Vite** into `media/dist/` (`index.html`, `app.js`, `styles.css`).

## Run Locally
1. Install dependencies and build the webview bundle:
   ```powershell
   npm install && npm run build
   ```
2. Open `C:\Users\musta\Documents\Projects\vsCodeExt\ProjectWelcome` in VS Code.
3. Press **F5** to launch the Extension Development Host.
4. Run **Meridian: Open Welcome Screen** from the Command Palette (`Ctrl+Shift+P`), or restart to see it auto-open on startup.

## Package as `.vsix`
```powershell
npm install && npm run build
npx @vscode/vsce package
code --install-extension meridian-welcome-0.1.0.vsix
```
