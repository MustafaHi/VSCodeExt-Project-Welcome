import { DEFAULT_STATE, PANEL_IDS, STORAGE_KEY, THEMES, isSamePath } from "./data";
import type {
  ActiveWorkspace,
  HostMessage,
  MeridianConfig,
  PanelId,
  PanelSize,
  PersistedState,
  PickedProjectPayload,
  Project,
  ProjectsView,
  ThemeMode,
} from "./types";

export const vscode =
  typeof window !== "undefined" && typeof window.acquireVsCodeApi === "function"
    ? window.acquireVsCodeApi()
    : null;

const LEGACY_THEME_MAP: Record<string, ThemeMode> = {
  skillway: "obsidian",
  graphite: "obsidian",
  nord: "obsidian",
  daylight: "split",
};

function normalizeTheme(theme: unknown): ThemeMode {
  if (typeof theme === "string" && (THEMES as readonly string[]).includes(theme)) {
    return theme as ThemeMode;
  }
  if (typeof theme === "string" && LEGACY_THEME_MAP[theme]) {
    return LEGACY_THEME_MAP[theme];
  }
  return DEFAULT_STATE.theme;
}

function mergeState(parsed: Partial<PersistedState> | null | undefined): PersistedState {
  const panels = Array.isArray(parsed?.panels)
    ? ([...new Set(parsed.panels)].filter((id) => PANEL_IDS.has(id)) as PanelId[])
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

function loadLocalState(): PersistedState {
  if (vscode) return structuredClone(DEFAULT_STATE);
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    return mergeState(JSON.parse(raw) as Partial<PersistedState>);
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

export class WelcomeStore {
  // Persisted state fields
  theme = $state<ThemeMode>(DEFAULT_STATE.theme);
  hueBg = $state<boolean>(DEFAULT_STATE.hueBg);
  coloredCards = $state<boolean>(DEFAULT_STATE.coloredCards);
  showIcons = $state<boolean>(DEFAULT_STATE.showIcons);
  projectsView = $state<ProjectsView>(DEFAULT_STATE.projectsView);
  githubUsername = $state<string>(DEFAULT_STATE.githubUsername);
  showOnStartup = $state<boolean>(DEFAULT_STATE.showOnStartup);
  customizing = $state<boolean>(DEFAULT_STATE.customizing);
  selectedProjectId = $state<string | null>(DEFAULT_STATE.selectedProjectId);
  panels = $state<PanelId[]>([...DEFAULT_STATE.panels]);
  panelSizes = $state<Record<string, PanelSize>>({});
  notes = $state<string>(DEFAULT_STATE.notes);
  projects = $state<Project[]>(structuredClone(DEFAULT_STATE.projects));

  // UI-only state fields
  activeNav = $state<string>("overview");
  activeWorkspace = $state<ActiveWorkspace | null>(null);
  toastMessage = $state<string>("");
  toastVisible = $state<boolean>(false);
  hasReceivedInit = $state<boolean>(false);
  pendingPickedIcon = $state<string | null>(null);
  pendingPickedProject = $state<PickedProjectPayload | null>(null);
  editingProjectId = $state<string | null>(null);

  // Dialog control state
  libraryOpen = $state<boolean>(false);
  paletteOpen = $state<boolean>(false);
  projectDialogOpen = $state<boolean>(false);

  // Timers (non-reactive)
  #saveStateTimer: ReturnType<typeof setTimeout> | null = null;
  #notesSaveTimer: ReturnType<typeof setTimeout> | null = null;
  #toastTimer: ReturnType<typeof setTimeout> | null = null;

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
        this.projects.some((p) => isSamePath(p.path, this.activeWorkspace?.path))
    )
  );

  #snapshot(): PersistedState {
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

  #hydrate(next: PersistedState): void {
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

  hasPendingSave(): boolean {
    return Boolean(this.#saveStateTimer || this.#notesSaveTimer);
  }

  flushSaveState(): void {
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

  saveState(immediate = false): void {
    if (immediate) {
      this.flushSaveState();
      return;
    }
    if (this.#saveStateTimer) clearTimeout(this.#saveStateTimer);
    this.#saveStateTimer = setTimeout(() => {
      this.#saveStateTimer = null;
      this.flushSaveState();
    }, 120);
  }

  updateSetting(key: string, value: unknown): void {
    vscode?.postMessage({ type: "updateSetting", key, value });
  }

  showToast(msg: string): void {
    this.toastMessage = msg;
    this.toastVisible = true;
    if (this.#toastTimer) clearTimeout(this.#toastTimer);
    this.#toastTimer = setTimeout(() => {
      this.toastVisible = false;
    }, 2000);
  }

  setActiveNav(nav: string): void {
    this.activeNav = String(nav || "overview");
  }

  applyTheme(theme: ThemeMode, persist = true): void {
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

  applyVisualFlags(): void {
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-hue", this.hueBg ? "on" : "off");
      document.documentElement.setAttribute("data-cards", this.coloredCards ? "colored" : "neutral");
    }
  }

  toggleHue(): void {
    this.hueBg = !this.hueBg;
    this.applyVisualFlags();
    this.saveState();
    this.updateSetting("hueBackground", this.hueBg);
  }

  toggleColoredCards(): void {
    this.coloredCards = !this.coloredCards;
    this.applyVisualFlags();
    this.saveState();
    this.updateSetting("coloredCards", this.coloredCards);
  }

  toggleIcons(): void {
    this.showIcons = !this.showIcons;
    this.applyVisualFlags();
    this.saveState();
    this.updateSetting("showProjectIcons", this.showIcons);
  }

  setProjectsView(view: ProjectsView): void {
    this.projectsView = view === "list" ? "list" : "cards";
    this.saveState();
    this.updateSetting("projectsView", this.projectsView);
  }

  setShowOnStartup(val: boolean): void {
    const checked = Boolean(val);
    this.showOnStartup = checked;
    this.saveState();
    this.updateSetting("showOnStartup", checked);
    this.showToast(checked ? "Will show on startup" : "Startup disabled");
  }

  toggleCustomize(): void {
    this.customizing = !this.customizing;
    this.saveState();
  }

  applyConfig(config: MeridianConfig | null | undefined): void {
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

  resetLayout(): void {
    this.panels = [...DEFAULT_STATE.panels];
    this.panelSizes = {};
    this.customizing = false;
    this.saveState();
    this.showToast("Layout reset");
  }

  selectProject(id: string): void {
    this.selectedProjectId = id;
    this.saveState();
  }

  togglePinProject(id: string): void {
    const target = this.projects.find((p) => p.id === id);
    if (!target) return;
    target.pinned = !target.pinned;
    this.saveState();
    this.showToast(target.pinned ? `Pinned ${target.name}` : `Unpinned ${target.name}`);
  }

  openProject(project: Project | null | undefined, newWindow = false): void {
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

  pinActiveWorkspace(): void {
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

  addOrUpdateProject({
    editId,
    name,
    path,
    branch,
    color,
  }: {
    editId?: string;
    name: string;
    path?: string;
    branch?: string;
    color?: string;
  }): boolean {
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

  deleteProject(id: string): void {
    const target = this.projects.find((p) => p.id === id);
    if (!target) return;
    this.projects = this.projects.filter((p) => p.id !== id);
    if (this.selectedProjectId === id) {
      this.selectedProjectId = this.projects[0]?.id || null;
    }
    this.saveState();
    this.showToast(`Removed ${target.name}`);
  }

  addTask(title: string): boolean {
    const val = String(title || "").trim();
    if (!val) return false;
    const p = this.selectedProject;
    if (!p) return false;
    p.tasks.unshift({ id: `t-${Date.now()}`, title: val, tag: "task", done: false });
    this.saveState();
    this.showToast(`Added task to ${p.name}`);
    return true;
  }

  toggleTask(taskId: string): void {
    const p = this.selectedProject;
    const t = p?.tasks.find((item) => item.id === taskId);
    if (!t) return;
    t.done = !t.done;
    this.saveState();
  }

  deleteTask(taskId: string): void {
    const p = this.selectedProject;
    if (!p) return;
    p.tasks = p.tasks.filter((item) => item.id !== taskId);
    this.saveState();
  }

  togglePanel(id: PanelId): void {
    if (!PANEL_IDS.has(id)) return;
    this.panels = this.panels.includes(id)
      ? this.panels.filter((p) => p !== id)
      : [...this.panels, id];
    this.saveState();
  }

  removePanel(id: PanelId): void {
    if (!this.customizing) return;
    this.panels = this.panels.filter((p) => p !== id);
    this.saveState();
    this.showToast("Panel removed");
  }

  movePanel(id: PanelId, dir: number): void {
    const idx = this.panels.indexOf(id);
    const next = idx + Number(dir);
    if (idx >= 0 && next >= 0 && next < this.panels.length) {
      const updated = [...this.panels];
      [updated[idx], updated[next]] = [updated[next], updated[idx]];
      this.panels = updated;
      this.saveState();
    }
  }

  reorderPanels(fromId: PanelId, toId: PanelId): void {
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

  setPanelSize(id: string, size: PanelSize, immediate = true): void {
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

  resetPanelSize(id: string): boolean {
    if (!this.panelSizes || !this.panelSizes[id]) return false;
    const next = { ...this.panelSizes };
    delete next[id];
    this.panelSizes = next;
    this.saveState();
    this.showToast("Panel size reset");
    return true;
  }

  setNotes(val: string): void {
    this.notes = val;
    if (this.#notesSaveTimer) clearTimeout(this.#notesSaveTimer);
    this.#notesSaveTimer = setTimeout(() => {
      this.#notesSaveTimer = null;
      this.flushSaveState();
    }, 350);
  }

  openProjectDialog(project: Project | null = null): void {
    this.editingProjectId = project ? project.id : null;
    this.pendingPickedIcon = project ? project.iconDataUrl || null : null;
    this.pendingPickedProject = null;
    this.projectDialogOpen = true;
  }

  openLibrary(): void {
    this.libraryOpen = true;
  }

  openPalette(): void {
    this.paletteOpen = true;
  }

  sendAction(type: string, extra: Record<string, unknown> = {}): void {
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

  handleHostMessage(msg: HostMessage | null | undefined): void {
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

  init(): void {
    const initial = loadLocalState();
    this.#hydrate(initial);
    this.applyTheme(this.theme, false);
    this.applyVisualFlags();

    if (vscode) {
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
