import * as vscode from "vscode";
import * as path from "path";
import * as fs from "fs";
import * as os from "os";
import * as crypto from "crypto";

const STATE_KEY = "meridian.welcome.state.v1";
const MAX_DISCOVERED_REPOS = 40;
const MAX_LOCAL_COMMITS = 15;
const MAX_SCAN_DEPTH = 2;

const SKIP_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "out",
  "build",
  ".next",
  ".cache",
  "target",
  ".turbo",
  ".svelte-kit",
  "vendor",
]);

const DEFAULT_SCAN_ROOTS = [
  "Projects",
  path.join("Documents", "Projects"),
  "Code",
  "dev",
  "repos",
];

type ThemeMode = "split" | "obsidian" | "paper" | "forest" | "sunset";
type ProjectsView = "list" | "cards";

interface MeridianConfig {
  showOnStartup: boolean;
  theme: ThemeMode;
  hueBackground: boolean;
  coloredCards: boolean;
  showProjectIcons: boolean;
  projectsView: ProjectsView;
  scanFolders: string[];
}

interface ActiveWorkspace {
  name: string;
  path: string;
  branch: string;
  iconDataUrl: string | null;
}

interface DiscoveredProject {
  name: string;
  path: string;
  branch: string;
  iconDataUrl: string | null;
  lastOpened: number;
}

interface LocalCommit {
  repo: string;
  hash: string;
  message: string;
  timestamp: number;
  timeAgo: string;
}

interface WebviewMessage {
  type?: string;
  state?: unknown;
  key?: string;
  value?: unknown;
  path?: string;
  newWindow?: boolean;
  message?: unknown;
}

let activePanel: vscode.WebviewPanel | undefined;
let webviewReady = false;
let pendingAction: string | null = null;

const THEME_MODES = new Set<string>(["split", "obsidian", "paper", "forest", "sunset"]);

const ALLOWED_SETTINGS: Record<string, (v: unknown) => boolean> = {
  showOnStartup: (v) => typeof v === "boolean",
  theme: (v) => typeof v === "string" && THEME_MODES.has(v),
  hueBackground: (v) => typeof v === "boolean",
  coloredCards: (v) => typeof v === "boolean",
  showProjectIcons: (v) => typeof v === "boolean",
  projectsView: (v) => v === "list" || v === "cards",
};

function getMeridianConfig(): MeridianConfig {
  const config = vscode.workspace.getConfiguration("meridian");
  return {
    showOnStartup: config.get<boolean>("showOnStartup", true),
    theme: config.get<ThemeMode>("theme", "split"),
    hueBackground: config.get<boolean>("hueBackground", true),
    coloredCards: config.get<boolean>("coloredCards", false),
    showProjectIcons: config.get<boolean>("showProjectIcons", true),
    projectsView: config.get<ProjectsView>("projectsView", "cards"),
    scanFolders: config.get<string[]>("scanFolders", []),
  };
}

function openPanelWithAction(context: vscode.ExtensionContext, action: string): void {
  if (activePanel && webviewReady) {
    activePanel.reveal(vscode.ViewColumn.One);
    activePanel.webview.postMessage({ type: action });
    return;
  }
  pendingAction = action;
  showWelcomePanel(context);
}

export function activate(context: vscode.ExtensionContext): void {
  context.subscriptions.push(
    vscode.commands.registerCommand("meridian.openWelcome", () => {
      showWelcomePanel(context);
    }),
    vscode.commands.registerCommand("meridian.newProject", () => {
      openPanelWithAction(context, "openNewProject");
    }),
    vscode.commands.registerCommand("meridian.addPanel", () => {
      openPanelWithAction(context, "openAddPanel");
    }),
    vscode.commands.registerCommand("meridian.resetLayout", async () => {
      // Only reset layout keys; keep the user's projects, tasks, notes and appearance.
      if (activePanel && webviewReady) {
        activePanel.webview.postMessage({ type: "resetLayout" });
      } else {
        const saved = context.globalState.get<Record<string, unknown>>(STATE_KEY);
        if (saved && typeof saved === "object") {
          const { panels: _p, panelSizes: _ps, customizing: _c, ...rest } = saved;
          await context.globalState.update(STATE_KEY, rest);
        }
        vscode.window.showInformationMessage("Meridian welcome layout reset.");
      }
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("meridian") && activePanel && webviewReady) {
        activePanel.webview.postMessage({
          type: "configUpdated",
          config: getMeridianConfig(),
        });
        if (e.affectsConfiguration("meridian.scanFolders")) {
          void sendDiscoveryUpdate(context, activePanel.webview);
        }
      }
    }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => {
      if (activePanel && webviewReady) {
        void sendDiscoveryUpdate(context, activePanel.webview);
      }
    })
  );

  const config = vscode.workspace.getConfiguration("meridian");
  const showOnStartup = config.get<boolean>("showOnStartup", true);
  const onlyWhenEmpty = config.get<boolean>("onlyWhenEmpty", false);
  const hasWorkspace = (vscode.workspace.workspaceFolders || []).length > 0;

  if (showOnStartup && (!onlyWhenEmpty || !hasWorkspace)) {
    if (!activePanel) {
      showWelcomePanel(context);
    }
  }
}

function showWelcomePanel(context: vscode.ExtensionContext): void {
  if (activePanel) {
    activePanel.reveal(vscode.ViewColumn.One);
    if (webviewReady) {
      activePanel.webview.postMessage({
        type: "configUpdated",
        config: getMeridianConfig(),
      });
    }
    return;
  }

  webviewReady = false;
  const distRoot = vscode.Uri.file(path.join(context.extensionPath, "media", "dist"));

  activePanel = vscode.window.createWebviewPanel(
    "meridianWelcome",
    "Welcome",
    vscode.ViewColumn.One,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [distRoot],
    }
  );

  activePanel.webview.html = getWebviewHtml(context, activePanel.webview);

  activePanel.webview.onDidReceiveMessage(
    async (msg: WebviewMessage) => {
      try {
        await handleMessage(context, msg);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        vscode.window.showErrorMessage(`Meridian error: ${message}`);
      }
    },
    undefined,
    context.subscriptions
  );

  activePanel.onDidDispose(() => {
    activePanel = undefined;
    webviewReady = false;
    pendingAction = null;
  });
}

async function handleMessage(
  context: vscode.ExtensionContext,
  msg: WebviewMessage
): Promise<void> {
  if (!msg || !msg.type) return;
  const config = vscode.workspace.getConfiguration("meridian");

  switch (msg.type) {
    case "ready": {
      webviewReady = true;
      if (activePanel) {
        await sendInitState(context, activePanel.webview);
      }
      if (pendingAction) {
        const action = pendingAction;
        pendingAction = null;
        activePanel?.webview.postMessage({ type: action });
      }
      break;
    }
    case "refreshDiscovery": {
      if (activePanel && webviewReady) {
        await sendDiscoveryUpdate(context, activePanel.webview);
      }
      break;
    }
    case "saveState": {
      if (msg.state && typeof msg.state === "object" && !Array.isArray(msg.state)) {
        const serialized = JSON.stringify(msg.state);
        if (Buffer.byteLength(serialized, "utf8") > 2 * 1024 * 1024) {
          vscode.window.showWarningMessage(
            "Meridian state was not saved because it exceeds the 2 MB limit."
          );
          break;
        }
        await context.globalState.update(STATE_KEY, msg.state);
      }
      break;
    }
    case "updateSetting": {
      const key = msg.key;
      const validate = key ? ALLOWED_SETTINGS[key] : undefined;
      if (key && validate && validate(msg.value)) {
        await config.update(key, msg.value, vscode.ConfigurationTarget.Global);
      }
      break;
    }
    case "openFolder": {
      const target = resolveUserPath(msg.path);
      if (target && fs.existsSync(target)) {
        await vscode.commands.executeCommand("vscode.openFolder", vscode.Uri.file(target), {
          forceNewWindow: Boolean(msg.newWindow),
        });
      } else {
        await vscode.commands.executeCommand("workbench.action.files.openFolder");
      }
      break;
    }
    case "pickFolderForProject": {
      const picked = await vscode.window.showOpenDialog({
        canSelectFolders: true,
        canSelectFiles: false,
        canSelectMany: false,
        openLabel: "Select Project Folder",
      });
      if (!picked || !picked[0]) return;
      const folderPath = picked[0].fsPath;
      const name = path.basename(folderPath);
      const [branch, iconDataUrl] = await Promise.all([
        detectGitBranch(folderPath),
        detectProjectIconDataUrl(folderPath),
      ]);
      activePanel?.webview.postMessage({
        type: "projectPicked",
        project: { name, path: folderPath, branch, iconDataUrl },
      });
      break;
    }
    case "cloneRepo": {
      await vscode.commands.executeCommand("git.clone");
      break;
    }
    case "newFile": {
      await vscode.commands.executeCommand("workbench.action.files.newUntitledFile");
      break;
    }
    case "openRecent": {
      await vscode.commands.executeCommand("workbench.action.openRecent");
      break;
    }
    case "openSettings": {
      await vscode.commands.executeCommand("workbench.action.openSettings", "meridian");
      break;
    }
    case "openCommandPalette": {
      await vscode.commands.executeCommand("workbench.action.showCommands");
      break;
    }
    case "notify": {
      if (msg.message) {
        vscode.window.showInformationMessage(String(msg.message));
      }
      break;
    }
  }
}

async function gatherDiscoveryPayload(
  savedState: Record<string, unknown> | null,
  config: MeridianConfig
): Promise<{
  activeWorkspace: ActiveWorkspace | null;
  discoveredProjects: DiscoveredProject[];
  recentCommits: LocalCommit[];
}> {
  const activeFolder = vscode.workspace.workspaceFolders?.[0];
  let activeWorkspace: ActiveWorkspace | null = null;

  if (activeFolder) {
    const folderPath = activeFolder.uri.fsPath;
    const [branch, iconDataUrl] = await Promise.all([
      detectGitBranch(folderPath),
      detectProjectIconDataUrl(folderPath),
    ]);
    activeWorkspace = {
      name: activeFolder.name,
      path: folderPath,
      branch,
      iconDataUrl,
    };
  }

  const discoveredProjects = await discoverLocalRepos(config.scanFolders);

  // Include active workspace folders so currently open repos are always tracked
  const workspaceFolders = vscode.workspace.workspaceFolders || [];
  for (const wf of workspaceFolders) {
    const wsPath = wf.uri.fsPath;
    const norm = normPath(wsPath);
    const existing = discoveredProjects.find((p) => normPath(p.path) === norm);
    if (existing) {
      existing.lastOpened = Date.now();
    } else {
      const [branch, iconDataUrl] = await Promise.all([
        detectGitBranch(wsPath),
        detectProjectIconDataUrl(wsPath),
      ]);
      discoveredProjects.unshift({
        name: wf.name,
        path: wsPath,
        branch,
        iconDataUrl,
        lastOpened: Date.now(),
      });
    }
  }

  // Gather local commits from saved projects + discovered projects (up to 12 most recent)
  const commitCandidateMap = new Map<string, { name: string; path: string; lastOpened: number }>();
  const savedProjects = Array.isArray(savedState?.projects) ? savedState.projects : [];
  for (const p of savedProjects) {
    if (p && typeof p === "object" && typeof p.path === "string" && p.path.trim()) {
      const key = normPath(p.path);
      commitCandidateMap.set(key, {
        name: String(p.name || path.basename(p.path)),
        path: p.path,
        lastOpened: typeof p.lastOpened === "number" ? p.lastOpened : 0,
      });
    }
  }
  for (const p of discoveredProjects) {
    const key = normPath(p.path);
    if (!commitCandidateMap.has(key)) {
      commitCandidateMap.set(key, {
        name: p.name,
        path: p.path,
        lastOpened: p.lastOpened,
      });
    }
  }

  const commitTargets = [...commitCandidateMap.values()]
    .sort((a, b) => b.lastOpened - a.lastOpened)
    .slice(0, 12);
  const recentCommits = await detectLocalCommits(commitTargets);

  return { activeWorkspace, discoveredProjects, recentCommits };
}

async function sendInitState(
  context: vscode.ExtensionContext,
  webview: vscode.Webview
): Promise<void> {
  const savedState = context.globalState.get<Record<string, unknown>>(STATE_KEY) || null;
  const config = getMeridianConfig();

  // Resolve only the active workspace metadata fast, then paint immediately.
  const activeFolder = vscode.workspace.workspaceFolders?.[0];
  let activeWorkspace: ActiveWorkspace | null = null;
  if (activeFolder) {
    const folderPath = activeFolder.uri.fsPath;
    const [branch, iconDataUrl] = await Promise.all([
      detectGitBranch(folderPath),
      detectProjectIconDataUrl(folderPath),
    ]);
    activeWorkspace = {
      name: activeFolder.name,
      path: folderPath,
      branch,
      iconDataUrl,
    };
  }

  webview.postMessage({
    type: "init",
    state: savedState,
    config,
    activeWorkspace,
    discoveredProjects: [],
    recentCommits: [],
  });

  // Run full disk repo scan and local git reflog parsing in the background.
  void sendDiscoveryUpdate(context, webview);
}

async function sendDiscoveryUpdate(
  context: vscode.ExtensionContext,
  webview: vscode.Webview
): Promise<void> {
  const savedState = context.globalState.get<Record<string, unknown>>(STATE_KEY) || null;
  const config = getMeridianConfig();
  const { activeWorkspace, discoveredProjects, recentCommits } = await gatherDiscoveryPayload(
    savedState,
    config
  );

  webview.postMessage({
    type: "discoveryUpdated",
    activeWorkspace,
    discoveredProjects,
    recentCommits,
  });
}

function normPath(p: string): string {
  return path.resolve(p).replace(/[\\/]+$/, "").toLowerCase();
}

function resolveUserPath(p: unknown): string {
  if (!p || typeof p !== "string") return "";
  if (p.startsWith("~/") || p.startsWith("~\\")) {
    return path.join(os.homedir(), p.slice(2));
  }
  return p;
}

function getScanRoots(customFolders: string[]): string[] {
  const home = os.homedir();
  const rawRoots =
    Array.isArray(customFolders) && customFolders.length > 0
      ? customFolders.map((f) => resolveUserPath(f))
      : DEFAULT_SCAN_ROOTS.map((rel) => path.join(home, rel));

  const seen = new Set<string>();
  const validRoots: string[] = [];
  for (const r of rawRoots) {
    if (!r) continue;
    try {
      if (!fs.existsSync(r)) continue;
      const stat = fs.statSync(r);
      if (!stat.isDirectory()) continue;
      const key = normPath(r);
      if (seen.has(key)) continue;
      seen.add(key);
      validRoots.push(r);
    } catch {
      // skip unreadable roots
    }
  }
  return validRoots;
}

async function discoverLocalRepos(customFolders: string[]): Promise<DiscoveredProject[]> {
  const roots = getScanRoots(customFolders);
  const found = new Map<string, { path: string; name: string; mtime: number }>();

  async function scanDir(dir: string, depth: number): Promise<void> {
    if (depth > MAX_SCAN_DEPTH) return;
    let entries: fs.Dirent[];
    try {
      entries = await fs.promises.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }

    // Check if this directory itself is a Git repo (don't recurse into sub-folders once matched)
    if (depth > 0 && entries.some((e) => e.name === ".git")) {
      try {
        const stat = await fs.promises.stat(dir);
        const key = normPath(dir);
        if (!found.has(key)) {
          found.set(key, { path: dir, name: path.basename(dir), mtime: stat.mtimeMs });
        }
      } catch {
        // ignore unreadable stat
      }
      return;
    }

    if (depth === MAX_SCAN_DEPTH) return;

    await Promise.all(
      entries
        .filter((e) => e.isDirectory() && !e.name.startsWith(".") && !SKIP_DIRS.has(e.name))
        .map((e) => scanDir(path.join(dir, e.name), depth + 1))
    );
  }

  await Promise.all(roots.map((root) => scanDir(root, 0)));

  const sorted = [...found.values()]
    .sort((a, b) => b.mtime - a.mtime)
    .slice(0, MAX_DISCOVERED_REPOS);

  return Promise.all(
    sorted.map(async (item) => {
      const [branch, iconDataUrl] = await Promise.all([
        detectGitBranch(item.path),
        detectProjectIconDataUrl(item.path),
      ]);
      return {
        name: item.name,
        path: item.path,
        branch,
        iconDataUrl,
        lastOpened: Math.round(item.mtime),
      };
    })
  );
}

async function resolveGitDir(folderPath: string): Promise<string | null> {
  try {
    const dotGit = path.join(folderPath, ".git");
    const stat = await fs.promises.stat(dotGit);
    if (stat.isDirectory()) return dotGit;
    if (stat.isFile()) {
      const content = (await fs.promises.readFile(dotGit, "utf8")).trim();
      const m = content.match(/^gitdir:\s*(.+)$/);
      if (!m) return null;
      return path.resolve(folderPath, m[1].trim());
    }
    return null;
  } catch {
    return null;
  }
}

async function detectGitBranch(folderPath: string): Promise<string> {
  try {
    const gitDir = await resolveGitDir(folderPath);
    if (!gitDir) return "";
    const headFile = path.join(gitDir, "HEAD");
    const head = (await fs.promises.readFile(headFile, "utf8")).trim();
    const match = head.match(/^ref:\s+refs\/heads\/(.+)$/);
    return match ? match[1] : head.slice(0, 7) || "";
  } catch {
    return "";
  }
}

function formatTimeAgo(timestampMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return "now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  const diffWk = Math.floor(diffDay / 7);
  if (diffWk < 5) return `${diffWk}w`;
  const diffMo = Math.floor(diffDay / 30);
  return `${diffMo}mo`;
}

async function detectLocalCommits(
  repos: { name: string; path: string }[]
): Promise<LocalCommit[]> {
  const all: LocalCommit[] = [];

  await Promise.all(
    repos.map(async (repo) => {
      try {
        const gitDir = await resolveGitDir(repo.path);
        if (!gitDir) return;
        const reflogPath = path.join(gitDir, "logs", "HEAD");
        const content = await fs.promises.readFile(reflogPath, "utf8");
        const lines = content.trim().split(/\r?\n/).slice(-40);

        for (const line of lines) {
          const tabIdx = line.indexOf("\t");
          if (tabIdx < 0) continue;
          const meta = line.slice(0, tabIdx);
          const rawMsg = line.slice(tabIdx + 1).trim();

          const isCommitOrMerge =
            rawMsg.startsWith("commit:") ||
            rawMsg.startsWith("commit (initial):") ||
            rawMsg.startsWith("commit (amend):") ||
            rawMsg.startsWith("merge ");
          if (!isCommitOrMerge) continue;

          const parts = meta.split(" ");
          if (parts.length < 4) continue;
          const hash = parts[1].slice(0, 7);
          const unixSec = Number(parts[parts.length - 2]);
          if (!Number.isFinite(unixSec) || unixSec <= 0) continue;

          const cleanMsg = rawMsg
            .replace(/^commit(?:\s+\([^)]+\))?:\s*/, "")
            .trim();
          if (!cleanMsg) continue;

          const timestamp = unixSec * 1000;
          all.push({
            repo: repo.name,
            hash,
            message: cleanMsg,
            timestamp,
            timeAgo: formatTimeAgo(timestamp),
          });
        }
      } catch {
        // ignore repos without reflog
      }
    })
  );

  return all.sort((a, b) => b.timestamp - a.timestamp).slice(0, MAX_LOCAL_COMMITS);
}

async function detectProjectIconDataUrl(folderPath: string): Promise<string | null> {
  const candidates = [
    "icon.png",
    "logo.png",
    "icon.svg",
    "logo.svg",
    "public/favicon.svg",
    "public/favicon.png",
    "assets/icon.png",
    "assets/icon.svg",
    "assets/logo.svg",
  ];
  for (const rel of candidates) {
    const full = path.join(folderPath, rel);
    try {
      const stat = await fs.promises.stat(full);
      if (!stat.isFile() || stat.size > 32 * 1024) continue;
      const ext = path.extname(full).toLowerCase();
      const mime = ext === ".svg" ? "image/svg+xml" : "image/png";
      const data = (await fs.promises.readFile(full)).toString("base64");
      return `data:${mime};base64,${data}`;
    } catch {
      // ignore unreadable files
    }
  }
  return null;
}

function getBuildMissingHtml(csp: string, detail: string): string {
  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${csp}" />
    <title>Welcome</title>
  </head>
  <body style="font-family: var(--vscode-font-family, sans-serif); padding: 2rem; color: var(--vscode-editor-foreground, #e5e7eb); background: var(--vscode-editor-background, #18181b);">
    <h2>Meridian Welcome build missing</h2>
    <p>${detail}</p>
    <p>Run <code>npm install &amp;&amp; npm run build</code> in the extension directory, then reload the window.</p>
  </body>
</html>`;
}

function getWebviewHtml(context: vscode.ExtensionContext, webview: vscode.Webview): string {
  const distDir = path.join(context.extensionPath, "media", "dist");
  const htmlPath = path.join(distDir, "index.html");
  const stylesPath = path.join(distDir, "styles.css");
  const scriptPath = path.join(distDir, "app.js");
  const nonce = crypto.randomBytes(16).toString("hex");
  const csp = [
    `default-src 'none'`,
    `img-src ${webview.cspSource} data:`,
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `font-src ${webview.cspSource}`,
    `script-src 'nonce-${nonce}'`,
  ].join("; ");

  const missingFiles = (
    [
      ["index.html", htmlPath],
      ["styles.css", stylesPath],
      ["app.js", scriptPath],
    ] as const
  )
    .filter(([, filePath]) => !fs.existsSync(filePath))
    .map(([name]) => `media/dist/${name}`);

  if (missingFiles.length > 0) {
    const list = missingFiles.join(", ");
    vscode.window.showErrorMessage(
      `Meridian webview build missing (${list}). Run \`npm run build\` first.`
    );
    return getBuildMissingHtml(csp, `Could not find <code>${list}</code>.`);
  }

  let html = fs.readFileSync(htmlPath, "utf8");

  const stylesUri = webview.asWebviewUri(vscode.Uri.file(stylesPath));
  const scriptUri = webview.asWebviewUri(vscode.Uri.file(scriptPath));

  const stylesRegex = /\bhref=(["'])(?:\.\/)?styles\.css\1/;
  const scriptRegex = /\bsrc=(["'])(?:\.\/)?app\.js\1/;

  if (!stylesRegex.test(html) || !scriptRegex.test(html)) {
    vscode.window.showErrorMessage(
      "Meridian webview build (media/dist/index.html) is missing expected styles.css or app.js references. Run `npm run build` again."
    );
    return getBuildMissingHtml(
      csp,
      "<code>media/dist/index.html</code> is missing expected <code>styles.css</code> or <code>app.js</code> references."
    );
  }

  html = html
    .replace(
      /<head(\s[^>]*)?>/i,
      (match) => `${match}\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`
    )
    .replace(/\s+crossorigin(?:="[^"]*")?/gi, "")
    .replace(stylesRegex, `href="${stylesUri}"`)
    .replace(scriptRegex, `nonce="${nonce}" src="${scriptUri}"`);

  return html;
}

export function deactivate(): void {
  activePanel = undefined;
  webviewReady = false;
  pendingAction = null;
}
