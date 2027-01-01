import { DEFAULT_STATE, PANEL_IDS, STORAGE_KEY, THEMES, isSamePath } from "./data.js";

export const vscode =
  typeof window !== "undefined" && typeof window.acquireVsCodeApi === "function"
    ? window.acquireVsCodeApi()
    : null;

const LEGACY_THEME_MAP = {
  skillway: "obsidian",
  graphite: "obsidian",
  nord: "obsidian",
  daylight: "split",
};

function normalizeTheme(theme) {
  if (THEMES.includes(theme)) return theme;
  if (theme && LEGACY_THEME_MAP[theme]) return LEGACY_THEME_MAP[theme];
  return DEFAULT_STATE.theme;
}

function mergeState(parsed) {
  const panels = Array.isArray(parsed?.panels)
    ? [...new Set(parsed.panels)].filter((id) => PANEL_IDS.has(id))
    : [...DEFAULT_STATE.panels];

  return {
    ...structuredClone(DEFAULT_STATE),
    ...(parsed || {}),
    theme: normalizeTheme(parsed?.theme),
    customizing: false,
    panels,
    panelSizes:
      parsed?.panelSizes && typeof parsed.panelSizes === "object" ? { ...parsed.panelSizes } : {},
    projects: Array.isArray(parsed?.projects)
      ? parsed.projects.map((p) => ({ ...p, pinned: Boolean(p?.pinned) }))
      : structuredClone(DEFAULT_STATE.projects),
  };
}

function loadLocalState() {
  if (vscode) return structuredClone(DEFAULT_STATE);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    return mergeState(JSON.parse(raw));
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export class WelcomeStore {
  // Persisted state fields
  theme = $state(DEFAULT_STATE.theme);
  hueBg = $state(DEFAULT_STATE.hueBg);
  coloredCards = $state(DEFAULT_STATE.coloredCards);
  showIcons = $state(DEFAULT_STATE.showIcons);
  projectsView = $state(DEFAULT_STATE.projectsView);
  githubUsername = $state(DEFAULT_STATE.githubUsername);
  showOnStartup = $state(DEFAULT_STATE.showOnStartup);
  customizing = $state(DEFAULT_STATE.customizing);
  selectedProjectId = $state(DEFAULT_STATE.selectedProjectId);
  panels = $state([...DEFAULT_STATE.panels]);
  panelSizes = $state({});
  notes = $state(DEFAULT_STATE.notes);
  projects = $state(structuredClone(DEFAULT_STATE.projects));

  // UI-only state fields
  activeNav = $state("overview");
  activeWorkspace = $state(null);
  toastMessage = $state("");
  toastVisible = $state(false);
  hasReceivedInit = $state(false);
  pendingPickedIcon = $state(null);
  pendingPickedProject = $state(null);
  editingProjectId = $state(null);

  // Dialog control state
  libraryOpen = $state(false);
  paletteOpen = $state(false);
  projectDialogOpen = $state(false);

  // Timers (non-reactive)
  #saveStateTimer = null;
  #notesSaveTimer = null;
  #toastTimer = null;

  // Derived getters
  selectedProject = $derived(
    this.projects.find((p) => p.id === this.selectedProjectId) || this.projects[0] || null
  );

  pinnedProjects = $derived(this.projects.filter((p) => Boolean(p.pinned)));

  sortedProjects = $derived(
    [...this.projects].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
  );

  panelCount = $derived(this.panels.length);

  allTasks = $derived(this.projects.flatMap((p) => p.tasks || []));

  completedTasksCount = $derived(this.allTasks.filter((t) => t.done).length);

  openTasksCount = $derived(this.allTasks.length - this.completedTasksCount);

  sprintPct = $derived(
    this.allTasks.length
      ? Math.min(100, Math.round((this.completedTasksCount / this.allTasks.length) * 100))
      : 0
  );

  isCurrentWorkspacePinned = $derived(
    Boolean(
      this.activeWorkspace &&
        this.projects.some((p) => isSamePath(p.path, this.activeWorkspace.path))
    )
  );

  #snapshot() {
    return $state.snapshot({
      theme: this.theme,
      hueBg: this.hueBg,
      coloredCards: this.coloredCards,
      showIcons: this.showIcons,
      projectsView: this.projectsView,
      githubUsername: this.githubUsername,
      showOnStartup: this.showOnStartup,
      customizing: this.customizing,
      selectedProjectId: this.selectedProjectId,
      panels: this.panels,
      panelSizes: this.panelSizes,
      notes: this.notes,
      projects: this.projects,
    });
  }

  #hydrate(next) {
    this.theme = next.theme;
    this.hueBg = Boolean(next.hueBg);
    this.coloredCards = Boolean(next.coloredCards);
    this.showIcons = Boolean(next.showIcons);
    this.projectsView = next.projectsView;
    this.githubUsername = next.githubUsername;
    this.showOnStartup = Boolean(next.showOnStartup);
    this.customizing = Boolean(next.customizing);
    this.selectedProjectId = next.selectedProjectId;
    this.panels = next.panels;
    this.panelSizes = next.panelSizes;
    this.notes = next.notes;
    this.projects = next.projects;
  }

  hasPendingSave() {
    return Boolean(this.#saveStateTimer || this.#notesSaveTimer);
  }

  flushSaveState() {
    if (this.#saveStateTimer) {
      clearTimeout(this.#saveStateTimer);
      this.#saveStateTimer = null;
    }
    if (this.#notesSaveTimer) {
      clearTimeout(this.#notesSaveTimer);
      this.#notesSaveTimer = null;
    }
    const plain = this.#snapshot();
    if (!vscode) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(plain));
      } catch {
        // Ignore storage quota or private browsing errors
      }
      return;
    }
    vscode.postMessage({ type: "saveState", state: plain });
  }

  saveState(immediate = false) {
    if (immediate) {
      this.flushSaveState();
      return;
    }
    clearTimeout(this.#saveStateTimer);
    this.#saveStateTimer = setTimeout(() => {
      this.#saveStateTimer = null;
      this.flushSaveState();
    }, 120);
  }

  updateSetting(key, value) {
    vscode?.postMessage({ type: "updateSetting", key, value });
  }

  showToast(msg) {
    this.toastMessage = msg;
    this.toastVisible = true;
    clearTimeout(this.#toastTimer);
    this.#toastTimer = setTimeout(() => {
      this.toastVisible = false;
    }, 2000);
  }

  setActiveNav(nav) {
    this.activeNav = String(nav || "overview");
  }

  applyTheme(theme, persist = true) {
    const nextTheme = normalizeTheme(theme);
    this.theme = nextTheme;
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-theme", nextTheme);
    }
    if (persist) {
      this.saveState();
      this.updateSetting("theme", nextTheme);
    }
  }

  applyVisualFlags() {
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-hue", this.hueBg ? "on" : "off");
      document.documentElement.setAttribute("data-cards", this.coloredCards ? "colored" : "neutral");
    }
  }

  toggleHue() {
    this.hueBg = !this.hueBg;
    this.applyVisualFlags();
    this.saveState();
    this.updateSetting("hueBackground", this.hueBg);
  }

  toggleColoredCards() {
    this.coloredCards = !this.coloredCards;
    this.applyVisualFlags();
    this.saveState();
    this.updateSetting("coloredCards", this.coloredCards);
  }

  toggleIcons() {
    this.showIcons = !this.showIcons;
    this.applyVisualFlags();
    this.saveState();
    this.updateSetting("showProjectIcons", this.showIcons);
  }

  setProjectsView(view) {
    this.projectsView = view === "list" ? "list" : "cards";
    this.saveState();
    this.updateSetting("projectsView", this.projectsView);
  }

  setShowOnStartup(val) {
    const checked = Boolean(val);
    this.showOnStartup = checked;
    this.saveState();
    this.updateSetting("showOnStartup", checked);
    this.showToast(checked ? "Will show on startup" : "Startup disabled");
  }

  toggleCustomize() {
    this.customizing = !this.customizing;
    this.saveState();
  }

  applyConfig(config) {
    if (!config) return;
    if (typeof config.showOnStartup === "boolean") this.showOnStartup = config.showOnStartup;
    if (config.theme) this.theme = normalizeTheme(config.theme);
    if (typeof config.hueBackground === "boolean") this.hueBg = config.hueBackground;
    if (typeof config.coloredCards === "boolean") this.coloredCards = config.coloredCards;
    if (typeof config.showProjectIcons === "boolean") this.showIcons = config.showProjectIcons;
    if (config.projectsView) this.projectsView = config.projectsView;
    if (config.githubUsername) this.githubUsername = config.githubUsername;
    this.applyTheme(this.theme, false);
    this.applyVisualFlags();
  }

  resetLayout() {
    this.panels = [...DEFAULT_STATE.panels];
    this.panelSizes = {};
    this.customizing = false;
    this.saveState();
    this.showToast("Layout reset");
  }

  selectProject(id) {
    this.selectedProjectId = id;
    this.saveState();
  }

  togglePinProject(id) {
    const target = this.projects.find((p) => p.id === id);
    if (!target) return;
    target.pinned = !target.pinned;
    this.saveState();
    this.showToast(target.pinned ? `Pinned ${target.name}` : `Unpinned ${target.name}`);
  }

  openProject(project, newWindow = false) {
    if (!project) return;
    this.selectedProjectId = project.id;
    this.saveState();
    const targetPath = String(project.path || "").trim();
    if (!targetPath) {
      this.showToast(`No folder linked for ${project.name} — edit to link one`);
      return;
    }
    this.sendAction("openFolder", { path: targetPath, newWindow: Boolean(newWindow) });
  }

  pinActiveWorkspace() {
    if (!this.activeWorkspace || this.isCurrentWorkspacePinned) return;
    const id = `p-${Date.now()}`;
    this.projects.unshift({
      id,
      name: this.activeWorkspace.name,
      path: this.activeWorkspace.path,
      branch: this.activeWorkspace.branch || "",
      status: "Active",
      color: "emerald",
      icon: null,
      iconDataUrl: this.activeWorkspace.iconDataUrl || null,
      pinned: true,
      tasks: [],
    });
    this.selectedProjectId = id;
    this.saveState();
    this.showToast(`Pinned ${this.activeWorkspace.name}`);
  }

  addOrUpdateProject({ editId, name, path, branch, color }) {
    const trimmedName = String(name || "").trim();
    if (!trimmedName) return false;
    const projPath = String(path || "").trim();
    const projBranch = String(branch || "").trim();
    const projColor = String(color || "blue");
    const trimmedEditId = String(editId || "").trim();

    if (trimmedEditId) {
      const target = this.projects.find((p) => p.id === trimmedEditId);
      if (target) {
        target.name = trimmedName;
        target.path = projPath;
        target.branch = projBranch;
        target.color = projColor;
        target.iconDataUrl = this.pendingPickedIcon;
      }
      this.pendingPickedIcon = null;
      this.pendingPickedProject = null;
      this.editingProjectId = null;
      this.projectDialogOpen = false;
      this.saveState();
      this.showToast(`Updated ${trimmedName}`);
      return true;
    }

    const id = `p-${Date.now()}`;
    this.projects.unshift({
      id,
      name: trimmedName,
      path: projPath,
      branch: projBranch,
      status: "Active",
      color: projColor,
      icon: null,
      iconDataUrl: this.pendingPickedIcon,
      pinned: false,
      tasks: [{ id: `t-${Date.now()}`, title: "Plan initial milestone", tag: "setup", done: false }],
    });
    this.pendingPickedIcon = null;
    this.pendingPickedProject = null;
    this.editingProjectId = null;
    this.selectedProjectId = id;
    if (!this.panels.includes("projects")) {
      this.panels.unshift("projects");
    }
    this.projectDialogOpen = false;
    this.saveState();
    this.showToast(`Added ${trimmedName}`);
    return true;
  }

  deleteProject(id) {
    const target = this.projects.find((p) => p.id === id);
    if (!target) return;
    this.projects = this.projects.filter((p) => p.id !== id);
    if (this.selectedProjectId === id) {
      this.selectedProjectId = this.projects[0]?.id || null;
    }
    this.saveState();
    this.showToast(`Removed ${target.name}`);
  }

  addTask(title) {
    const val = String(title || "").trim();
    if (!val) return false;
    const p = this.selectedProject;
    if (!p) return false;
    p.tasks.unshift({ id: `t-${Date.now()}`, title: val, tag: "task", done: false });
    this.saveState();
    this.showToast(`Added task to ${p.name}`);
    return true;
  }

  toggleTask(taskId) {
    const p = this.selectedProject;
    const t = p?.tasks.find((item) => item.id === taskId);
    if (!t) return;
    t.done = !t.done;
    this.saveState();
  }

  deleteTask(taskId) {
    const p = this.selectedProject;
    if (!p) return;
    p.tasks = p.tasks.filter((item) => item.id !== taskId);
    this.saveState();
  }

  togglePanel(id) {
    if (!PANEL_IDS.has(id)) return;
    this.panels = this.panels.includes(id)
      ? this.panels.filter((p) => p !== id)
      : [...this.panels, id];
    this.saveState();
  }

  removePanel(id) {
    if (!this.customizing) return;
    this.panels = this.panels.filter((p) => p !== id);
    this.saveState();
    this.showToast("Panel removed");
  }

  movePanel(id, dir) {
    const idx = this.panels.indexOf(id);
    const next = idx + Number(dir);
    if (idx >= 0 && next >= 0 && next < this.panels.length) {
      const updated = [...this.panels];
      [updated[idx], updated[next]] = [updated[next], updated[idx]];
      this.panels = updated;
      this.saveState();
    }
  }

  reorderPanels(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return;
    const fromIdx = this.panels.indexOf(fromId);
    const toIdx = this.panels.indexOf(toId);
    if (fromIdx < 0 || toIdx < 0) return;
    const updated = [...this.panels];
    const [moved] = updated.splice(fromIdx, 1);
    updated.splice(toIdx, 0, moved);
    this.panels = updated;
    this.saveState();
  }

  setPanelSize(id, size, immediate = true) {
    if (!id || !size || typeof size !== "object") return;
    const prev = this.panelSizes?.[id] || {};
    this.panelSizes = {
      ...this.panelSizes,
      [id]: {
        ...prev,
        ...size,
      },
    };
    this.saveState(immediate);
  }

  resetPanelSize(id) {
    if (!this.panelSizes || !this.panelSizes[id]) return false;
    const next = { ...this.panelSizes };
    delete next[id];
    this.panelSizes = next;
    this.saveState();
    this.showToast("Panel size reset");
    return true;
  }

  setNotes(val) {
    this.notes = val;
    clearTimeout(this.#notesSaveTimer);
    this.#notesSaveTimer = setTimeout(() => {
      this.#notesSaveTimer = null;
      this.flushSaveState();
    }, 350);
  }

  openProjectDialog(project = null) {
    this.editingProjectId = project ? project.id : null;
    this.pendingPickedIcon = project ? project.iconDataUrl || null : null;
    this.pendingPickedProject = null;
    this.projectDialogOpen = true;
  }

  openLibrary() {
    this.libraryOpen = true;
  }

  openPalette() {
    this.paletteOpen = true;
  }

  sendAction(type, extra = {}) {
    if (vscode) {
      vscode.postMessage({ type, ...extra });
      return;
    }
    if (type === "pickFolderForProject") {
      this.showToast("Folder picker is active inside VS Code");
    } else if (type === "openFolder") {
      this.showToast("Opens folder when running inside VS Code");
    } else {
      this.showToast(`VS Code action: ${type}`);
    }
  }

  handleHostMessage(msg) {
    if (!msg || !msg.type) return;

    if (msg.type === "init") {
      const keepCustomizing = this.hasReceivedInit && this.customizing;
      if (msg.state) {
        const merged = mergeState(msg.state);
        this.#hydrate({ ...merged, customizing: keepCustomizing });
      } else {
        this.customizing = keepCustomizing;
      }
      this.activeWorkspace = msg.activeWorkspace || null;
      this.applyConfig(msg.config);
      this.hasReceivedInit = true;
    } else if (msg.type === "configUpdated") {
      this.applyConfig(msg.config);
    } else if (msg.type === "openNewProject") {
      this.openProjectDialog(null);
    } else if (msg.type === "openAddPanel") {
      this.openLibrary();
    } else if (msg.type === "resetLayout") {
      this.resetLayout();
    } else if (msg.type === "projectPicked" && msg.project) {
      this.pendingPickedProject = {
        name: msg.project.name || "",
        path: msg.project.path || "",
        branch: msg.project.branch || "",
        iconDataUrl: msg.project.iconDataUrl || null,
      };
      this.pendingPickedIcon = msg.project.iconDataUrl || null;
      if (this.pendingPickedIcon) {
        this.showToast("Detected project icon from folder");
      }
    }
  }

  init() {
    const initial = loadLocalState();
    this.#hydrate(initial);
    this.applyTheme(this.theme, false);
    this.applyVisualFlags();

    if (vscode) {
      // Wait for saved state from extension host; fall back after 1s if init never arrives
      vscode.postMessage({ type: "ready" });
      setTimeout(() => {
        if (!this.hasReceivedInit) {
          this.hasReceivedInit = true;
        }
      }, 1000);
    } else {
      this.hasReceivedInit = true;
    }
  }
}

export const store = new WelcomeStore();
