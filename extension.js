const vscode = require("vscode");
const path = require("path");
const fs = require("fs");
const os = require("os");
const crypto = require("crypto");

const STATE_KEY = "meridian.welcome.state.v1";

/** @type {vscode.WebviewPanel | undefined} */
let activePanel;
let webviewReady = false;
/** @type {string | null} */
let pendingAction = null;

const ALLOWED_SETTINGS = {
  showOnStartup: (v) => typeof v === "boolean",
  theme: (v) => v === "skillway" || v === "graphite" || v === "daylight" || v === "nord",
  hueBackground: (v) => typeof v === "boolean",
  coloredCards: (v) => typeof v === "boolean",
  showProjectIcons: (v) => typeof v === "boolean",
  projectsView: (v) => v === "list" || v === "cards",
};

function getMeridianConfig() {
  const config = vscode.workspace.getConfiguration("meridian");
  return {
    showOnStartup: config.get("showOnStartup", true),
    theme: config.get("theme", "skillway"),
    hueBackground: config.get("hueBackground", true),
    coloredCards: config.get("coloredCards", false),
    showProjectIcons: config.get("showProjectIcons", true),
    projectsView: config.get("projectsView", "cards"),
    githubUsername: config.get("githubUsername", "alex-dev"),
  };
}

/**
 * @param {vscode.ExtensionContext} context
 * @param {string} action
 */
function openPanelWithAction(context, action) {
  if (activePanel && webviewReady) {
    activePanel.reveal(vscode.ViewColumn.One);
    activePanel.webview.postMessage({ type: action });
    return;
  }
  pendingAction = action;
  showWelcomePanel(context);
}

/**
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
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
        const saved = context.globalState.get(STATE_KEY);
        if (saved && typeof saved === "object") {
          const { panels, panelSizes, customizing, ...rest } = saved;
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
      }
    })
  );

  const config = vscode.workspace.getConfiguration("meridian");
  const showOnStartup = config.get("showOnStartup", true);
  const onlyWhenEmpty = config.get("onlyWhenEmpty", false);
  const hasWorkspace = (vscode.workspace.workspaceFolders || []).length > 0;

  if (showOnStartup && (!onlyWhenEmpty || !hasWorkspace)) {
    setTimeout(() => {
      if (!activePanel) {
        showWelcomePanel(context);
      }
    }, 300);
  }
}

/**
 * @param {vscode.ExtensionContext} context
 */
function showWelcomePanel(context) {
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
  const distRoot = vscode.Uri.file(
    path.join(context.extensionPath, "media", "dist")
  );

  activePanel = vscode.window.createWebviewPanel(
    "meridianWelcome",
    "Welcome",
    vscode.ViewColumn.One,
    {
      enableScripts: true,
      localResourceRoots: [distRoot],
    }
  );

  activePanel.webview.html = getWebviewHtml(context, activePanel.webview);

  activePanel.webview.onDidReceiveMessage(
    async (msg) => {
      try {
        await handleMessage(context, msg);
      } catch (err) {
        vscode.window.showErrorMessage(`Meridian error: ${err?.message || err}`);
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

/**
 * @param {vscode.ExtensionContext} context
 * @param {any} msg
 */
async function handleMessage(context, msg) {
  if (!msg || !msg.type) return;
  const config = vscode.workspace.getConfiguration("meridian");

  switch (msg.type) {
    case "ready": {
      webviewReady = true;
      await sendInitState(context, activePanel.webview);
      if (pendingAction) {
        const action = pendingAction;
        pendingAction = null;
        activePanel?.webview.postMessage({ type: action });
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
      const validate = ALLOWED_SETTINGS[msg.key];
      if (validate && validate(msg.value)) {
        await config.update(msg.key, msg.value, vscode.ConfigurationTarget.Global);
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

/**
 * @param {vscode.ExtensionContext} context
 * @param {vscode.Webview} webview
 */
async function sendInitState(context, webview) {
  const savedState = context.globalState.get(STATE_KEY) || null;
  const activeFolder = vscode.workspace.workspaceFolders?.[0];
  let activeWorkspace = null;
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
    config: getMeridianConfig(),
    activeWorkspace,
  });
}

function resolveUserPath(p) {
  if (!p || typeof p !== "string") return "";
  if (p.startsWith("~/") || p.startsWith("~\\")) {
    return path.join(os.homedir(), p.slice(2));
  }
  return p;
}

async function detectGitBranch(folderPath) {
  try {
    const dotGit = path.join(folderPath, ".git");
    const stat = await fs.promises.stat(dotGit);
    let gitDir = dotGit;
    if (stat.isFile()) {
      const content = (await fs.promises.readFile(dotGit, "utf8")).trim();
      const m = content.match(/^gitdir:\s*(.+)$/);
      if (!m) return "";
      gitDir = path.resolve(folderPath, m[1].trim());
    }
    const headFile = path.join(gitDir, "HEAD");
    const head = (await fs.promises.readFile(headFile, "utf8")).trim();
    const match = head.match(/^ref:\s+refs\/heads\/(.+)$/);
    return match ? match[1] : head.slice(0, 7) || "";
  } catch {
    return "";
  }
}

async function detectProjectIconDataUrl(folderPath) {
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
      if (!stat.isFile() || stat.size > 32 * 1024) continue; // cap at 32KB (renders at 16x16px)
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

/**
 * @param {vscode.ExtensionContext} context
 * @param {vscode.Webview} webview
 */
function getBuildMissingHtml(csp, detail) {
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

/**
 * @param {vscode.ExtensionContext} context
 * @param {vscode.Webview} webview
 */
function getWebviewHtml(context, webview) {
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

  const missingFiles = [
    ["index.html", htmlPath],
    ["styles.css", stylesPath],
    ["app.js", scriptPath],
  ]
    .filter(([, filePath]) => !fs.existsSync(filePath))
    .map(([name]) => `media/dist/${name}`);

  if (missingFiles.length > 0) {
    const list = missingFiles.join(", ");
    vscode.window.showErrorMessage(
      `Meridian webview build missing (${list}). Run \`npm run build\` first.`
    );
    return getBuildMissingHtml(
      csp,
      `Could not find <code>${list}</code>.`
    );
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

function deactivate() {
  activePanel = undefined;
  webviewReady = false;
  pendingAction = null;
}

module.exports = { activate, deactivate };
