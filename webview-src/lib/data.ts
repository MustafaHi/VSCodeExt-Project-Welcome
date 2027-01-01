import type {
  ActivityItem,
  ContributionData,
  ContributionDay,
  PanelDef,
  PanelId,
  PanelSize,
  PersistedState,
  PrItem,
  Project,
  ThemeMode,
  VelocityPoint,
} from "./types";

export const STORAGE_KEY = "meridian-welcome-ext-v1";

export const THEMES: readonly ThemeMode[] = ["split", "obsidian"];

export const PANEL_CATALOG: readonly PanelDef[] = [
  { id: "quickOpen", title: "Quick open", desc: "Project cards for one-click opening with a dedicated pinned row.", span: "span-12", tone: "indigo" },
  { id: "projects", title: "Projects & tasks", desc: "Tracked repositories merged with each project's checkable todo list.", span: "span-12", tone: "blue" },
  { id: "github", title: "GitHub contributions", desc: "26-week contribution heatmap and streak summary (demo).", span: "span-8", tone: "emerald" },
  { id: "health", title: "Sprint summary", desc: "Clean numeric progress readout with open and completed counts.", span: "span-4", tone: "teal" },
  { id: "velocity", title: "Weekly velocity", desc: "12-week bar chart showing completed story points.", span: "span-6", tone: "cyan" },
  { id: "prs", title: "Pull requests", desc: "Open demo pull requests with review and CI status.", span: "span-6", tone: "amber" },
  { id: "activity", title: "Recent activity", desc: "Stream of recent commits, PRs, and finished tasks.", span: "span-6", tone: "slate" },
  { id: "notes", title: "Scratchpad", desc: "Local monospace notes saved inside your welcome tab.", span: "span-6", tone: "slate" },
];

export const PANEL_IDS = new Set<string>(PANEL_CATALOG.map((p) => p.id));

export const DEFAULT_STATE: PersistedState = {
  theme: "split",
  hueBg: true,
  coloredCards: false,
  showIcons: true,
  projectsView: "cards",
  githubUsername: "alex-dev",
  showOnStartup: true,
  customizing: false,
  selectedProjectId: "aurora",
  panels: ["quickOpen", "projects", "github", "health", "velocity", "prs"] as PanelId[],
  panelSizes: {},
  notes: "// release checklist\n- tighten PR retry cap\n- merge panel reorder state\n- tag v0.4.0",
  projects: [
    {
      id: "aurora",
      name: "aurora-ui",
      path: "",
      branch: "feat/tokens-v3",
      status: "Active",
      color: "blue",
      icon: "layers",
      iconDataUrl: null,
      pinned: true,
      progress: 78,
      tasks: [
        { id: "t1", title: "Audit focus ring contrast across themes", tag: "ui", done: false },
        { id: "t2", title: "Export CSS token definitions", tag: "tokens", done: true },
        { id: "t3", title: "Add keyboard navigation tests for tabs", tag: "a11y", done: false },
      ],
    },
    {
      id: "pulse",
      name: "pulse-sync",
      path: "",
      branch: "fix/webhook-retry",
      status: "Review",
      color: "amber",
      icon: "zap",
      iconDataUrl: null,
      pinned: false,
      progress: 64,
      tasks: [
        { id: "t4", title: "Cap exponential backoff jitter at 30s", tag: "core", done: false },
        { id: "t5", title: "Document retry headers in OpenAPI", tag: "docs", done: true },
      ],
    },
    {
      id: "meridian",
      name: "meridian-welcome",
      path: "",
      branch: "feat/dashboard-panels",
      status: "Active",
      color: "emerald",
      icon: "grid",
      iconDataUrl: null,
      pinned: true,
      progress: 86,
      tasks: [
        { id: "t6", title: "Add GitHub heatmap hover readout", tag: "ui", done: true },
        { id: "t7", title: "Test narrow editor split widths", tag: "layout", done: false },
      ],
    },
    {
      id: "atlas",
      name: "atlas-docs",
      path: "",
      branch: "docs/q4-rfc",
      status: "Paused",
      color: "indigo",
      icon: "book",
      iconDataUrl: null,
      pinned: false,
      progress: 45,
      tasks: [
        { id: "t8", title: "Publish caching ADR draft", tag: "rfc", done: false },
      ],
    },
  ],
};

export const DEMO_PRS: readonly PrItem[] = [
  { id: "#412", title: "feat: modular panel library dialog", repo: "meridian-welcome", state: "Approved", pill: "pill--ok", meta: "2 reviews" },
  { id: "#208", title: "fix: cap webhook retry backoff jitter", repo: "pulse-sync", state: "Review", pill: "pill--warn", meta: "3 comments" },
  { id: "#94", title: "chore: align graphite & daylight tokens", repo: "aurora-ui", state: "Checks", pill: "pill--accent", meta: "CI running" },
];

export const DEMO_ACTIVITY: readonly ActivityItem[] = [
  { text: "Merged feat/panel-grid into main", repo: "meridian-welcome", time: "18m" },
  { text: "Completed token contrast check", repo: "aurora-ui", time: "1h" },
  { text: "Opened PR #208 for webhook retry fix", repo: "pulse-sync", time: "3h" },
  { text: "Updated Q4 roadmap notes", repo: "atlas-docs", time: "1d" },
];

export const VELOCITY: readonly VelocityPoint[] = [
  { w: "W41", pts: 18 }, { w: "W42", pts: 24 }, { w: "W43", pts: 21 }, { w: "W44", pts: 29 },
  { w: "W45", pts: 26 }, { w: "W46", pts: 31 }, { w: "W47", pts: 28 }, { w: "W48", pts: 34 },
  { w: "W49", pts: 30 }, { w: "W50", pts: 35 }, { w: "W51", pts: 34 }, { w: "W52", pts: 42 },
];

function buildContributions(): ContributionData {
  const weeks: ContributionDay[][] = [];
  let total = 0;
  let seed = 2026;
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const now = new Date("2026-12-31T00:00:00Z");
  for (let w = 25; w >= 0; w--) {
    const days: ContributionDay[] = [];
    for (let d = 6; d >= 0; d--) {
      const date = new Date(now.getTime() - (w * 7 + d) * 86400000);
      const r = rand();
      const count =
        r < 0.24
          ? 0
          : r < 0.5
            ? Math.ceil(rand() * 3)
            : r < 0.8
              ? 3 + Math.ceil(rand() * 5)
              : 8 + Math.ceil(rand() * 8);
      const level: 0 | 1 | 2 | 3 | 4 =
        count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 10 ? 3 : 4;
      total += count;
      days.push({ date: date.toISOString().slice(0, 10), count, level });
    }
    weeks.push(days.reverse());
  }
  return { weeks, total };
}

export const GH: ContributionData = buildContributions();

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
