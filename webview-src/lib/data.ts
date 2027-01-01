import type {
  PanelDef,
  PanelId,
  PanelSize,
  PersistedState,
  Project,
  ProjectColor,
  ThemeMode,
} from "./types";

export const STORAGE_KEY = "meridian-welcome-ext-v1";

export const THEMES: readonly ThemeMode[] = ["split", "obsidian", "paper", "forest", "sunset"];

export const LEGACY_DEMO_IDS = new Set(["aurora", "pulse", "meridian", "atlas"]);

export const PROJECT_COLORS: readonly ProjectColor[] = ["blue", "emerald", "indigo", "amber"];

export const PANEL_CATALOG: readonly PanelDef[] = [
  {
    id: "quickOpen",
    title: "Quick open",
    desc: "Project cards for one-click opening with a dedicated pinned row.",
    span: "span-12",
    tone: "indigo",
  },
  {
    id: "projects",
    title: "Projects & tasks",
    desc: "Tracked local repositories merged with each project's todo list.",
    span: "span-12",
    tone: "blue",
  },
  {
    id: "activity",
    title: "Local git activity",
    desc: "Recent commits read directly from your local .git reflogs.",
    span: "span-6",
    tone: "emerald",
  },
  {
    id: "notes",
    title: "Scratchpad",
    desc: "Local monospace notes saved inside your welcome tab.",
    span: "span-6",
    tone: "slate",
  },
  {
    id: "health",
    title: "Tasks summary",
    desc: "Real open, completed, and pinned counts across your tracked repos.",
    span: "span-6",
    tone: "teal",
  },
];

export const PANEL_IDS = new Set<string>(PANEL_CATALOG.map((p) => p.id));

export const DEFAULT_STATE: PersistedState = {
  theme: "split",
  hueBg: true,
  coloredCards: false,
  showIcons: true,
  projectsView: "cards",
  showOnStartup: true,
  customizing: false,
  selectedProjectId: null,
  panels: ["quickOpen", "projects", "activity", "notes"] as PanelId[],
  panelSizes: {},
  notes: "",
  projects: [],
};

export function pickColorForName(name: string): ProjectColor {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  return PROJECT_COLORS[Math.abs(hash) % PROJECT_COLORS.length];
}

export function getPanelSpan(
  panelSizes: Record<string, PanelSize> | undefined,
  def: PanelDef
): number {
  const custom = panelSizes?.[def.id]?.span;
  if (typeof custom === "number" && Number.isFinite(custom)) {
    return Math.max(3, Math.min(12, Math.round(custom)));
  }
  const match = /^span-(\d+)$/.exec(def.span);
  return match ? Number(match[1]) : 6;
}

export function projectProgress(p: Project | null | undefined): number {
  if (!p?.tasks?.length) return 0;
  return Math.round((p.tasks.filter((t) => t.done).length / p.tasks.length) * 100);
}

export function normPath(p: string | null | undefined): string {
  return String(p || "").trim().replace(/[\\/]+$/, "").toLowerCase();
}

export function isSamePath(a: string | null | undefined, b: string | null | undefined): boolean {
  const na = normPath(a);
  const nb = normPath(b);
  return Boolean(na && nb && na === nb);
}
