const vscode = require("vscode");
const path = require("path");
const fs = require("fs");
const os = require("os");
const crypto = require("crypto");

const STATE_KEY = "meridian.welcome.state.v1";

/** @type {vscode.WebviewPanel | undefined} */
let activePanel;

/**
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand("meridian.openWelcome", () => {
      showWelcomePanel(context);
    }),
    vscode.commands.registerCommand("meridian.newProject", () => {
      showWelcomePanel(context);
      activePanel?.webview.postMessage({ type: "openNewProject" });
    }),
    vscode.commands.registerCommand("meridian.addPanel", () => {
      showWelcomePanel(context);
      activePanel?.webview.postMessage({ type: "openAddPanel" });
    }),
    vscode.commands.registerCommand("meridian.resetLayout", async () => {
      // Only reset layout keys; keep the user's projects, tasks, notes and appearance.
      if (activePanel) {
        activePanel.webview.postMessage({ type: "resetLayout" });
      } else {
        const saved = context.globalState.get(STATE_KEY);
        if (saved && typeof saved === "object") {
          const { panels, panelSizes, customizing, ...rest } = saved;
          await context.globalState.update(STATE_KEY, rest);
        }
      }
      vscode.window.showInformationMessage("Meridian welcome layout reset.");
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
    sendInitState(context, activePanel.webview);
    return;
  }

  const mediaRoot = vscode.Uri.file(path.join(context.extensionPath, "media"));

  activePanel = vscode.window.createWebviewPanel(
    "meridianWelcome",
    "Welcome",
    vscode.ViewColumn.One,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      localResourceRoots: [mediaRoot],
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
      sendInitState(context, activePanel.webview);
      break;
    }
    case "saveState": {
      await context.globalState.update(STATE_KEY, msg.state);
      break;
    }
    case "updateSetting": {
      const allowed = new Set([
        "showOnStartup",
        "theme",
        "hueBackground",
        "coloredCards",
        "showProjectIcons",
        "projectsView",
      ]);
      if (allowed.has(msg.key)) {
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
      const branch = detectGitBranch(folderPath);
      const iconDataUrl = detectProjectIconDataUrl(folderPath);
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
function sendInitState(context, webview) {
  const config = vscode.workspace.getConfiguration("meridian");
  const savedState = context.globalState.get(STATE_KEY) || null;
  const activeFolder = vscode.workspace.workspaceFolders?.[0];

  webview.postMessage({
    type: "init",
    state: savedState,
    config: {
      showOnStartup: config.get("showOnStartup", true),
      theme: config.get("theme", "skillway"),
      hueBackground: config.get("hueBackground", true),
      coloredCards: config.get("coloredCards", false),
      showProjectIcons: config.get("showProjectIcons", true),
      projectsView: config.get("projectsView", "cards"),
      githubUsername: config.get("githubUsername", "alex-dev"),
    },
    activeWorkspace: activeFolder
      ? {
          name: activeFolder.name,
          path: activeFolder.uri.fsPath,
          branch: detectGitBranch(activeFolder.uri.fsPath),
        }
      : null,
  });
}

function resolveUserPath(p) {
  if (!p || typeof p !== "string") return "";
  if (p.startsWith("~/") || p.startsWith("~\\")) {
    return path.join(os.homedir(), p.slice(2));
  }
  return p;
}

function detectGitBranch(folderPath) {
  try {
    const headFile = path.join(folderPath, ".git", "HEAD");
    if (!fs.existsSync(headFile)) return "main";
    const head = fs.readFileSync(headFile, "utf8").trim();
    const match = head.match(/^ref:\s+refs\/heads\/(.+)$/);
    return match ? match[1] : head.slice(0, 7) || "main";
  } catch {
    return "main";
  }
}

function detectProjectIconDataUrl(folderPath) {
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
      if (!fs.existsSync(full)) continue;
      const stat = fs.statSync(full);
      if (stat.size > 200 * 1024) continue; // skip oversized images
      const ext = path.extname(full).toLowerCase();
      const mime = ext === ".svg" ? "image/svg+xml" : "image/png";
      const data = fs.readFileSync(full).toString("base64");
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
function getWebviewHtml(context, webview) {
  const htmlPath = path.join(context.extensionPath, "media", "index.html");
  let html = fs.readFileSync(htmlPath, "utf8");

  const stylesUri = webview.asWebviewUri(
    vscode.Uri.file(path.join(context.extensionPath, "media", "styles.css"))
  );
  const scriptUri = webview.asWebviewUri(
    vscode.Uri.file(path.join(context.extensionPath, "media", "app.js"))
  );
  const nonce = crypto.randomBytes(16).toString("hex");
  const csp = [
    `default-src 'none'`,
    `img-src ${webview.cspSource} data:`,
    `style-src ${webview.cspSource} 'unsafe-inline'`,
    `font-src ${webview.cspSource} https://fonts.gstatic.com`,
    `script-src 'nonce-${nonce}'`,
  ].join("; ");

  html = html
    .replace(
      "<head>",
      `<head>\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`
    )
    .replace('href="styles.css"', `href="${stylesUri}"`)
    .replace('src="app.js"', `nonce="${nonce}" src="${scriptUri}"`);

  return html;
}

function deactivate() {
  activePanel = undefined;
}

module.exports = { activate, deactivate };
