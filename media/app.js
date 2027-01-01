// Meridian — VS Code Welcome Screen Webview
// Runs natively inside VS Code via acquireVsCodeApi(), with localStorage fallback for browser preview.

const vscode = typeof window.acquireVsCodeApi === "function" ? window.acquireVsCodeApi() : null;
const STORAGE_KEY = "meridian-welcome-ext-v1";

const PANEL_CATALOG = [
  { id: "projects", title: "Projects", desc: "Tracked repositories with list or card grid and optional icons.", span: "span-5", tone: "blue" },
  { id: "tasks", title: "Workspace tasks", desc: "Checkable sprint tasks for the selected project with quick-add.", span: "span-7", tone: "indigo" },
  { id: "github", title: "GitHub contributions", desc: "26-week contribution heatmap and streak summary (demo).", span: "span-8", tone: "emerald" },
  { id: "health", title: "Sprint summary", desc: "Clean numeric progress readout with open and completed counts.", span: "span-4", tone: "teal" },
  { id: "velocity", title: "Weekly velocity", desc: "12-week bar chart showing completed story points.", span: "span-6", tone: "cyan" },
  { id: "prs", title: "Pull requests", desc: "Open demo pull requests with review and CI status.", span: "span-6", tone: "amber" },
  { id: "activity", title: "Recent activity", desc: "Stream of recent commits, PRs, and finished tasks.", span: "span-6", tone: "slate" },
  { id: "notes", title: "Scratchpad", desc: "Local monospace notes saved inside your welcome tab.", span: "span-6", tone: "slate" },
];

const PROJECT_ICONS = {
  layers: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  zap: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  grid: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>`,
  book: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
};

const DEFAULT_STATE = {
  theme: "skillway",
  hueBg: true,
  coloredCards: false,
  showIcons: true,
  projectsView: "cards",
  githubUsername: "alex-dev",
  showOnStartup: true,
  customizing: false,
  selectedProjectId: "aurora",
  panels: ["projects", "tasks", "github", "health", "velocity", "prs"],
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
      progress: 45,
      tasks: [
        { id: "t8", title: "Publish caching ADR draft", tag: "rfc", done: false },
      ],
    },
  ],
};

const DEMO_PRS = [
  { id: "#412", title: "feat: modular panel library dialog", repo: "meridian-welcome", state: "Approved", pill: "pill--ok", meta: "2 reviews" },
  { id: "#208", title: "fix: cap webhook retry backoff jitter", repo: "pulse-sync", state: "Review", pill: "pill--warn", meta: "3 comments" },
  { id: "#94", title: "chore: align graphite & daylight tokens", repo: "aurora-ui", state: "Checks", pill: "pill--accent", meta: "CI running" },
];

const DEMO_ACTIVITY = [
  { text: "Merged feat/panel-grid into main", repo: "meridian-welcome", time: "18m" },
  { text: "Completed token contrast check", repo: "aurora-ui", time: "1h" },
  { text: "Opened PR #208 for webhook retry fix", repo: "pulse-sync", time: "3h" },
  { text: "Updated Q4 roadmap notes", repo: "atlas-docs", time: "1d" },
];

const VELOCITY = [
  { w: "W41", pts: 18 }, { w: "W42", pts: 24 }, { w: "W43", pts: 21 }, { w: "W44", pts: 29 },
  { w: "W45", pts: 26 }, { w: "W46", pts: 31 }, { w: "W47", pts: 28 }, { w: "W48", pts: 34 },
  { w: "W49", pts: 30 }, { w: "W50", pts: 35 }, { w: "W51", pts: 34 }, { w: "W52", pts: 42 },
];

function buildContributions() {
  const weeks = [];
  let total = 0;
  let seed = 2026;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const now = new Date("2026-12-31T00:00:00Z");
  for (let w = 25; w >= 0; w--) {
    const days = [];
    for (let d = 6; d >= 0; d--) {
      const date = new Date(now.getTime() - (w * 7 + d) * 86400000);
      const r = rand();
      const count = r < 0.24 ? 0 : r < 0.5 ? Math.ceil(rand() * 3) : r < 0.8 ? 3 + Math.ceil(rand() * 5) : 8 + Math.ceil(rand() * 8);
      const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 10 ? 3 : 4;
      total += count;
      days.push({ date: date.toISOString().slice(0, 10), count, level });
    }
    weeks.push(days.reverse());
  }
  return { weeks, total };
}

const GH = buildContributions();
let pendingPickedIcon = null;
let activeWorkspace = null;
let state;
let toastTimer = null;

function normPath(p) {
  return String(p || "").trim().replace(/[\\/]+$/, "").toLowerCase();
}

function isSamePath(a, b) {
  const na = normPath(a);
  const nb = normPath(b);
  return Boolean(na && nb && na === nb);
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

const THEMES = ["skillway", "graphite", "daylight", "nord"];
const PANEL_IDS = new Set(PANEL_CATALOG.map((p) => p.id));
let hasReceivedInit = false;
let notesSaveTimer = null;
let paletteItems = [];

function mergeState(parsed) {
  const panels = Array.isArray(parsed?.panels)
    ? [...new Set(parsed.panels)].filter((id) => PANEL_IDS.has(id))
    : [...DEFAULT_STATE.panels];
  return {
    ...structuredClone(DEFAULT_STATE),
    ...(parsed || {}),
    theme: THEMES.includes(parsed?.theme) ? parsed.theme : DEFAULT_STATE.theme,
    customizing: false,
    panels,
    panelSizes: parsed?.panelSizes && typeof parsed.panelSizes === "object" ? { ...parsed.panelSizes } : {},
    projects: Array.isArray(parsed?.projects) ? parsed.projects : structuredClone(DEFAULT_STATE.projects),
  };
}

function projectProgress(p) {
  if (!p.tasks?.length) return 0;
  return Math.round((p.tasks.filter((t) => t.done).length / p.tasks.length) * 100);
}

// Resets only layout (panel order, sizes, customize mode). Projects, tasks, notes and appearance are kept.
function resetLayout() {
  renderGridWithFlip(() => {
    state.panels = [...DEFAULT_STATE.panels];
    state.panelSizes = {};
    state.customizing = false;
    saveState();
  });
  showToast("Layout reset");
}

state = loadLocalState();

let saveStateTimer = null;

function flushSaveState() {
  if (saveStateTimer) {
    clearTimeout(saveStateTimer);
    saveStateTimer = null;
  }
  if (!vscode) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
  }
  vscode?.postMessage({ type: "saveState", state });
}

function saveState(immediate = false) {
  if (immediate) {
    flushSaveState();
    return;
  }
  clearTimeout(saveStateTimer);
  saveStateTimer = setTimeout(flushSaveState, 120);
}

function updateSetting(key, value) {
  vscode?.postMessage({ type: "updateSetting", key, value });
}

function escHtml(s) {
  return String(s).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2000);
}

function getSelectedProject() {
  return state.projects.find((p) => p.id === state.selectedProjectId) || state.projects[0] || null;
}

function applyConfig(config) {
  if (!config) return;
  state.showOnStartup = config.showOnStartup;
  state.theme = THEMES.includes(config.theme) ? config.theme : state.theme;
  state.hueBg = config.hueBackground;
  state.coloredCards = config.coloredCards;
  state.showIcons = config.showProjectIcons;
  state.projectsView = config.projectsView || state.projectsView;
  state.githubUsername = config.githubUsername || state.githubUsername;
  applyTheme(state.theme, false);
  applyVisualFlags(false);
}

function openProjectDialog(project = null) {
  const dialog = document.getElementById("newProjectDialog");
  const form = document.getElementById("newProjectForm");
  if (!dialog || !form) return;
  form.reset();
  pendingPickedIcon = project ? project.iconDataUrl || null : null;
  document.getElementById("editProjId").value = project ? project.id : "";
  document.getElementById("newProjTitle").textContent = project ? "Edit project" : "Add project";
  document.getElementById("newProjSubmit").textContent = project ? "Save changes" : "Add project";
  if (project) {
    document.getElementById("newProjName").value = project.name || "";
    document.getElementById("newProjPath").value = project.path || "";
    document.getElementById("newProjBranch").value = project.branch || "";
    document.getElementById("newProjColor").value = project.color || "blue";
  }
  dialog.showModal();
}

function applyTheme(theme, persist = true) {
  state.theme = theme;
  document.documentElement.setAttribute("data-theme", theme);
  document.querySelectorAll("[data-set-theme]").forEach((btn) => {
    const active = btn.dataset.setTheme === theme;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  const el = document.getElementById("statusTheme");
  if (el) el.textContent = theme[0].toUpperCase() + theme.slice(1);
  if (persist) {
    saveState();
    updateSetting("theme", theme);
  }
}

function applyVisualFlags(persist = true) {
  document.documentElement.setAttribute("data-hue", state.hueBg ? "on" : "off");
  document.documentElement.setAttribute("data-cards", state.coloredCards ? "colored" : "neutral");

  const sync = (id, active) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  };
  sync("toggleHue", Boolean(state.hueBg));
  sync("toggleColoredCards", Boolean(state.coloredCards));
  sync("toggleIcons", Boolean(state.showIcons));

  const startup = document.getElementById("showOnStartup");
  if (startup) startup.checked = Boolean(state.showOnStartup);

  if (persist) saveState();
}

function renderProjectIcon(p, lg = false) {
  if (!state.showIcons) return "";
  if (typeof p.iconDataUrl === "string" && p.iconDataUrl.startsWith("data:image/")) {
    return `<span class="proj-icon ${lg ? "proj-icon--lg" : ""}" aria-hidden="true"><img src="${escHtml(p.iconDataUrl)}" alt="" style="width:16px;height:16px;object-fit:contain;border-radius:3px;" /></span>`;
  }
  const svg = p.icon && PROJECT_ICONS[p.icon] ? PROJECT_ICONS[p.icon] : escHtml(p.name[0].toUpperCase());
  return `<span class="proj-icon ${lg ? "proj-icon--lg" : ""}" aria-hidden="true">${svg}</span>`;
}

function panelTools(id, idx) {
  if (!state.customizing) return "";
  return `
    <div class="panel__tools">
      <button type="button" class="icon-ctrl icon-ctrl--drag" data-drag-handle="${id}" title="Drag to reorder" aria-label="Drag to reorder">⋮⋮</button>
      <button type="button" class="icon-ctrl" data-move="${id}" data-dir="-1" title="Move left" ${idx === 0 ? "disabled" : ""}>←</button>
      <button type="button" class="icon-ctrl" data-move="${id}" data-dir="1" title="Move right" ${idx === state.panels.length - 1 ? "disabled" : ""}>→</button>
      <button type="button" class="icon-ctrl icon-ctrl--del" data-remove="${id}" title="Remove panel" aria-label="Remove panel">×</button>
    </div>`;
}

function renderPanel(def, idx) {
  const tools = panelTools(def.id, idx);

  if (def.id === "projects") {
    const isCards = state.projectsView === "cards";
    const activeAlreadyPinned = activeWorkspace && state.projects.some((p) => isSamePath(p.path, activeWorkspace.path));
    const pinBtn = activeWorkspace && !activeAlreadyPinned
      ? `<button type="button" class="btn btn--subtle btn--sm" data-pin-workspace title="Pin ${escHtml(activeWorkspace.name)}">Pin workspace</button>`
      : "";
    const rows = state.projects.map((p) => {
      const sel = p.id === state.selectedProjectId;
      const isCurrentWs = activeWorkspace && isSamePath(p.path, activeWorkspace.path);
      const dotCls = p.status === "Active" ? "status-dot--active" : p.status === "Review" ? "status-dot--review" : "status-dot--paused";
      const open = (p.tasks || []).filter((t) => !t.done).length;
      const branchLabel = p.branch ? `${escHtml(p.branch)} · ` : "";
      const wsTag = isCurrentWs ? `<span class="proj-ws-tag">active</span>` : "";
      const colorAttr = p.color ? `data-proj-color="${escHtml(p.color)}"` : "";

      if (isCards) {
        return `
          <button type="button" class="proj-row ${sel ? "is-selected" : ""} ${isCurrentWs ? "is-active-workspace" : ""}" data-select-project="${p.id}" ${colorAttr}>
            <span class="proj-main">
              ${renderProjectIcon(p, true)}
              <span style="min-width:0;flex:1;">
                <span class="proj-name"><span class="status-dot ${dotCls}"></span>${escHtml(p.name)}${wsTag}</span>
                <span class="proj-branch">${branchLabel}${open} open</span>
              </span>
            </span>
            <span class="proj-card-foot">
              <span class="bar"><span style="width:${projectProgress(p)}%"></span></span>
              <span class="proj-pct tab-num">${projectProgress(p)}%</span>
            </span>
          </button>`;
      }

      return `
        <button type="button" class="proj-row ${sel ? "is-selected" : ""} ${isCurrentWs ? "is-active-workspace" : ""}" data-select-project="${p.id}" ${colorAttr}>
          <span class="proj-main">
            ${renderProjectIcon(p, false)}
            <span style="min-width:0;">
              <span class="proj-name"><span class="status-dot ${dotCls}"></span>${escHtml(p.name)}${wsTag}</span>
              <span class="proj-branch">${branchLabel}${open} open</span>
            </span>
          </span>
          <span class="bar"><span style="width:${projectProgress(p)}%"></span></span>
          <span class="proj-pct tab-num">${projectProgress(p)}%</span>
        </button>`;
    }).join("");
    return `
      <div class="panel__head">
        <div>
          <h2 class="panel__title">Projects</h2>
          <p class="panel__sub">${state.projects.length} tracked ${state.projects.length === 1 ? "repository" : "repositories"}</p>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          ${pinBtn}
          <div class="view-seg" role="group" aria-label="Projects view">
            <button type="button" class="${!isCards ? "is-active" : ""}" data-set-proj-view="list">List</button>
            <button type="button" class="${isCards ? "is-active" : ""}" data-set-proj-view="cards">Cards</button>
          </div>
          ${tools}
        </div>
      </div>
      <div class="proj-list ${isCards ? "is-cards" : ""}">${rows || `<p class="panel__sub">No projects yet. Add one to get started.</p>`}</div>`;
  }

  if (def.id === "tasks") {
    const p = getSelectedProject();
    if (!p) {
      return `
        <div class="panel__head">
          <div>
            <h2 class="panel__title">Workspace tasks</h2>
            <p class="panel__sub">No project selected</p>
          </div>
          ${tools}
        </div>
        <p class="panel__sub">Add a project to start tracking tasks.</p>`;
    }
    const done = p.tasks.filter((t) => t.done).length;
    const subParts = [];
    if (p.branch) subParts.push(`<span class="mono">${escHtml(p.branch)}</span>`);
    subParts.push(`${done}/${p.tasks.length} done`);
    const rows = p.tasks.map((t) => `
      <div class="task-row">
        <div class="task-row__left">
          <button type="button" class="chk ${t.done ? "is-done" : ""}" data-toggle-task="${t.id}" aria-pressed="${t.done}">${t.done ? "✓" : ""}</button>
          <span class="task-text ${t.done ? "is-done" : ""}">${escHtml(t.title)}</span>
        </div>
        <div class="task-row__right">
          <span class="pill mono">${escHtml(t.tag)}</span>
          <button type="button" class="icon-ctrl icon-ctrl--del task-del" data-delete-task="${t.id}" title="Delete task" aria-label="Delete task">×</button>
        </div>
      </div>`).join("");
    return `
      <div class="panel__head">
        <div>
          <h2 class="panel__title">${escHtml(p.name)}</h2>
          <p class="panel__sub">${subParts.join(" · ")}</p>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <button type="button" class="btn btn--subtle btn--sm" data-open-folder="${escHtml(p.path || "")}">Open</button>
          <button type="button" class="icon-ctrl" data-edit-project="${p.id}" title="Edit project" aria-label="Edit project">✎</button>
          <button type="button" class="icon-ctrl icon-ctrl--del" data-delete-project="${p.id}" title="Delete project" aria-label="Delete project">×</button>
          ${tools}
        </div>
      </div>
      <div class="task-list">${rows || `<p class="panel__sub">No tasks yet.</p>`}</div>
      <form class="composer" id="inlineTaskForm" autocomplete="off">
        <input type="text" id="inlineTaskInput" placeholder="Add a task to ${escHtml(p.name)}…" />
        <button type="submit" class="btn btn--primary btn--sm">Add</button>
      </form>`;
  }

  if (def.id === "github") {
    const cols = GH.weeks.map((wk) =>
      `<div class="gh-col">${wk.map((d) =>
        `<span class="gh-cell" data-level="${d.level}" title="${d.count} contributions · ${d.date}"></span>`
      ).join("")}</div>`
    ).join("");
    return `
      <div class="panel__head">
        <div>
          <h2 class="panel__title">GitHub contributions</h2>
          <p class="panel__sub">@${escHtml(state.githubUsername || "alex-dev")} · past 26 weeks</p>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <span class="pill pill--ok tab-num">14d streak</span>
          ${tools}
        </div>
      </div>
      <div class="gh-stats">
        <span><strong class="tab-num">${GH.total}</strong> contributions</span>
        <span><strong class="tab-num">32</strong> PRs merged</span>
        <span><strong class="tab-num">9</strong> active repos</span>
      </div>
      <div class="gh-months" aria-hidden="true"><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span></div>
      <div class="gh-grid" role="img" aria-label="GitHub contribution heatmap">${cols}</div>
      <div class="gh-foot">
        <span id="ghHoverText" class="mono">Hover a cell to inspect date</span>
        <span class="gh-legend">Less <span class="gh-cell" data-level="0"></span><span class="gh-cell" data-level="1"></span><span class="gh-cell" data-level="2"></span><span class="gh-cell" data-level="3"></span><span class="gh-cell" data-level="4"></span> More</span>
      </div>`;
  }

  if (def.id === "health") {
    const all = state.projects.flatMap((p) => p.tasks);
    const done = all.filter((t) => t.done).length;
    const open = all.length - done;
    const pct = all.length ? Math.round((done / all.length) * 100) : 0;
    return `
      <div class="panel__head">
        <div>
          <h2 class="panel__title">Sprint summary</h2>
          <p class="panel__sub">Week 52</p>
        </div>
        ${tools}
      </div>
      <div class="kpi-top-row">
        <div class="kpi-value tab-num">${Math.min(100, pct)}%</div>
        <span class="pill tab-num">${done}/${all.length} tasks</span>
      </div>
      <div class="kpi-track"><span style="width:${Math.min(100, pct)}%"></span></div>
      <div class="kpi-grid">
        <div class="kpi-box"><strong class="tab-num">${open}</strong>open tasks</div>
        <div class="kpi-box"><strong class="tab-num">${done}</strong>completed</div>
      </div>`;
  }

  if (def.id === "velocity") {
    const max = Math.max(...VELOCITY.map((v) => v.pts));
    const bars = VELOCITY.map((v, i) => {
      const h = Math.max(18, Math.round((v.pts / max) * 100));
      return `<div class="vel-col ${i === VELOCITY.length - 1 ? "is-now" : ""}" data-vel="${v.w} · ${v.pts} pts" title="${v.w}: ${v.pts} pts"><div class="vel-bar" style="height:${h}%"></div></div>`;
    }).join("");
    return `
      <div class="panel__head">
        <div>
          <h2 class="panel__title">Weekly velocity</h2>
          <p class="panel__sub mono" id="velLabel">W52 · 42 pts (+24%)</p>
        </div>
        ${tools}
      </div>
      <div class="vel-wrap">
        <div class="vel-bars">${bars}</div>
      </div>
      <div class="vel-axis"><span>W41</span><span>W45</span><span>W49</span><span>W52</span></div>`;
  }

  if (def.id === "prs") {
    const rows = DEMO_PRS.map((pr) => `
      <div class="list-item">
        <div style="min-width:0;">
          <div style="font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(pr.title)}</div>
          <div class="list-sub mono">${pr.id} · ${escHtml(pr.repo)} · ${escHtml(pr.meta)}</div>
        </div>
        <span class="pill ${pr.pill}">${escHtml(pr.state)}</span>
      </div>`).join("");
    return `
      <div class="panel__head">
        <div>
          <h2 class="panel__title">Pull requests</h2>
          <p class="panel__sub">${DEMO_PRS.length} open</p>
        </div>
        ${tools}
      </div>
      <div class="row-list">${rows}</div>`;
  }

  if (def.id === "activity") {
    const rows = DEMO_ACTIVITY.map((a) => `
      <div class="list-item">
        <div>
          <div>${escHtml(a.text)}</div>
          <div class="list-sub mono">${escHtml(a.repo)}</div>
        </div>
        <span class="list-sub mono">${a.time}</span>
      </div>`).join("");
    return `
      <div class="panel__head">
        <div>
          <h2 class="panel__title">Recent activity</h2>
          <p class="panel__sub">Latest updates</p>
        </div>
        ${tools}
      </div>
      <div class="row-list">${rows}</div>`;
  }

  if (def.id === "notes") {
    return `
      <div class="panel__head">
        <div>
          <h2 class="panel__title">Scratchpad</h2>
          <p class="panel__sub">Saved in VS Code</p>
        </div>
        ${tools}
      </div>
      <textarea class="notes" id="notesArea" aria-label="Scratchpad notes">${escHtml(state.notes)}</textarea>`;
  }

  return "";
}

function getPanelSpan(def) {
  const custom = state.panelSizes?.[def?.id]?.span;
  if (Number.isInteger(custom) && custom >= 3 && custom <= 12) return custom;
  return Number((def?.span || "span-6").replace("span-", "")) || 6;
}

let hasRenderedGridOnce = false;
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function renderGridWithFlip(mutate) {
  const grid = document.getElementById("panelGrid");
  const prevRects = new Map();
  if (grid && !prefersReducedMotion()) {
    grid.querySelectorAll(".panel[data-panel-id]").forEach((el) => {
      prevRects.set(el.dataset.panelId, el.getBoundingClientRect());
    });
  }

  mutate();
  renderGrid();

  if (grid && prevRects.size && !prefersReducedMotion()) {
    grid.querySelectorAll(".panel[data-panel-id]").forEach((el) => {
      const prev = prevRects.get(el.dataset.panelId);
      if (!prev) return;
      const next = el.getBoundingClientRect();
      const dx = prev.left - next.left;
      const dy = prev.top - next.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
      el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px)` },
          { transform: "translate(0, 0)" },
        ],
        { duration: 260, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
      );
    });
  }
}

function renderSummaryMeta() {
  const meta = document.getElementById("summaryMeta");
  if (meta) meta.textContent = `${state.projects.length} projects · 14d streak · ${DEMO_PRS.length} open PRs`;
}

function renderPanelById(id) {
  const idx = state.panels.indexOf(id);
  if (idx < 0) return;
  const def = PANEL_CATALOG.find((p) => p.id === id);
  const el = document.querySelector(`.panel[data-panel-id="${id}"]`);
  if (!def || !el) return;
  const currentSpan = getPanelSpan(def);
  const resizeHandle = state.customizing
    ? `<div class="panel__resize-handle" data-resize="${def.id}" role="slider" tabindex="0" aria-label="Resize ${escHtml(def.title)} width" aria-valuemin="3" aria-valuemax="12" aria-valuenow="${currentSpan}" title="Drag to resize · Double-click or Enter to reset"></div>`
    : "";
  el.innerHTML = `${renderPanel(def, idx)}${resizeHandle}`;
}

function renderPanels(ids) {
  renderSummaryMeta();
  for (const id of ids) renderPanelById(id);
}

function renderGrid() {
  const grid = document.getElementById("panelGrid");
  const empty = document.getElementById("emptyGrid");
  if (!grid || !empty) return;

  grid.classList.toggle("is-customizing", state.customizing);
  if (!hasRenderedGridOnce) {
    grid.classList.add("is-initial-enter");
    hasRenderedGridOnce = true;
    setTimeout(() => grid.classList.remove("is-initial-enter"), 550);
  }
  document.getElementById("btnCustomize")?.classList.toggle("is-active", state.customizing);
  const custLabel = document.getElementById("customizeLabel");
  if (custLabel) custLabel.textContent = state.customizing ? "Done" : "Customize";

  const count = document.getElementById("panelCountLabel");
  if (count) count.textContent = `${state.panels.length} panel${state.panels.length === 1 ? "" : "s"}`;

  renderSummaryMeta();

  if (!state.panels.length) {
    grid.innerHTML = "";
    empty.hidden = false;
    return;
  }
  empty.hidden = true;

  grid.innerHTML = state.panels
    .map((id, idx) => {
      const def = PANEL_CATALOG.find((p) => p.id === id);
      if (!def) return "";
      const currentSpan = getPanelSpan(def);
      const spanClass = `span-${currentSpan}`;
      const custom = state.panelSizes?.[def.id];
      const heightDecl = custom && Number.isFinite(custom.height) && custom.height >= 160 ? `min-height:${Math.round(custom.height)}px;` : "";
      const inlineStyle = `style="--i:${idx};${heightDecl}"`;
      const resizeHandle = state.customizing
        ? `<div class="panel__resize-handle" data-resize="${def.id}" role="slider" tabindex="0" aria-label="Resize ${escHtml(def.title)} width" aria-valuemin="3" aria-valuemax="12" aria-valuenow="${currentSpan}" title="Drag to resize · Double-click or Enter to reset"></div>`
        : "";
      return `<article class="panel ${spanClass}" data-panel-id="${def.id}" data-hue-tone="${def.tone || "slate"}" draggable="${state.customizing ? "true" : "false"}" ${inlineStyle}>${renderPanel(def, idx)}${resizeHandle}</article>`;
    })
    .join("");
}

function renderLibrary() {
  const lib = document.getElementById("libraryGrid");
  if (!lib) return;
  lib.innerHTML = PANEL_CATALOG.map((def) => {
    const added = state.panels.includes(def.id);
    return `
      <div class="lib-card">
        <div>
          <h3>${escHtml(def.title)}</h3>
          <p>${escHtml(def.desc)}</p>
        </div>
        <div class="lib-card__foot">
          <span class="pill ${added ? "pill--accent" : ""}">${added ? "Added" : "Available"}</span>
          <button type="button" class="btn ${added ? "btn--subtle" : "btn--primary"} btn--sm" data-toggle-panel="${def.id}">
            ${added ? "Remove" : "+ Add"}
          </button>
        </div>
      </div>`;
  }).join("");
}

function openPalette() {
  const d = document.getElementById("commandDialog");
  const input = document.getElementById("paletteInput");
  if (!d || !input || d.open) return;
  input.value = "";
  renderPalette("");
  d.showModal();
  input.focus();
}

function getCommands() {
  return [
    { label: "Add panel…", group: "layout", run: () => { renderLibrary(); document.getElementById("panelLibraryDialog")?.showModal(); } },
    { label: state.customizing ? "Finish customizing" : "Customize panel order", group: "layout", run: () => { state.customizing = !state.customizing; saveState(); renderGrid(); } },
    { label: `Toggle colored cards (${state.coloredCards ? "on" : "off"})`, group: "style", run: () => { state.coloredCards = !state.coloredCards; applyVisualFlags(); updateSetting("coloredCards", state.coloredCards); } },
    { label: `Toggle hue background (${state.hueBg ? "on" : "off"})`, group: "style", run: () => { state.hueBg = !state.hueBg; applyVisualFlags(); updateSetting("hueBackground", state.hueBg); } },
    { label: `Toggle project icons (${state.showIcons ? "on" : "off"})`, group: "style", run: () => { state.showIcons = !state.showIcons; applyVisualFlags(); updateSetting("showProjectIcons", state.showIcons); renderGrid(); } },
    { label: `Projects view: ${state.projectsView === "cards" ? "List" : "Cards"}`, group: "layout", run: () => { state.projectsView = state.projectsView === "cards" ? "list" : "cards"; saveState(); updateSetting("projectsView", state.projectsView); renderGrid(); } },
    { label: "Theme: Skillway", group: "theme", run: () => applyTheme("skillway") },
    { label: "Theme: Graphite", group: "theme", run: () => applyTheme("graphite") },
    { label: "Theme: Daylight", group: "theme", run: () => applyTheme("daylight") },
    { label: "Theme: Nord", group: "theme", run: () => applyTheme("nord") },
    { label: "Add project…", group: "projects", run: () => openProjectDialog(null) },
    { label: "VS Code Command Palette", group: "vscode", run: () => vscode?.postMessage({ type: "openCommandPalette" }) },
    { label: "Open Meridian Settings", group: "vscode", run: () => vscode?.postMessage({ type: "openSettings" }) },
    ...state.projects.map((p) => ({
      label: `Select ${p.name}`,
      group: p.branch,
      run: () => { state.selectedProjectId = p.id; saveState(); renderGrid(); },
    })),
  ];
}

function renderPalette(q) {
  const list = document.getElementById("paletteList");
  if (!list) return;
  const term = q.trim().toLowerCase();
  const items = getCommands().filter((c) => !term || c.label.toLowerCase().includes(term) || c.group.toLowerCase().includes(term));
  paletteItems = items;
  list.innerHTML = items.map((c, i) => `
    <button type="button" class="palette-item" data-cmd="${i}">
      <span>${escHtml(c.label)}</span>
      <span class="palette-group">${escHtml(c.group)}</span>
    </button>`).join("");
  list.querySelectorAll("[data-cmd]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById("commandDialog")?.close();
      items[Number(btn.dataset.cmd)]?.run();
    });
  });
}

function bindEvents() {
  document.querySelectorAll("[data-set-theme]").forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.setTheme));
  });
  document.getElementById("toggleHue")?.addEventListener("click", () => {
    state.hueBg = !state.hueBg;
    applyVisualFlags();
    updateSetting("hueBackground", state.hueBg);
  });
  document.getElementById("toggleColoredCards")?.addEventListener("click", () => {
    state.coloredCards = !state.coloredCards;
    applyVisualFlags();
    updateSetting("coloredCards", state.coloredCards);
  });
  document.getElementById("toggleIcons")?.addEventListener("click", () => {
    state.showIcons = !state.showIcons;
    applyVisualFlags();
    updateSetting("showProjectIcons", state.showIcons);
    renderGrid();
  });
  document.getElementById("btnResetLayout")?.addEventListener("click", resetLayout);
  document.getElementById("btnCustomize")?.addEventListener("click", () => {
    state.customizing = !state.customizing;
    saveState();
    renderGrid();
  });
  ["btnAddPanel", "btnAddFirstPanel"].forEach((id) => {
    document.getElementById(id)?.addEventListener("click", () => {
      renderLibrary();
      document.getElementById("panelLibraryDialog")?.showModal();
    });
  });
  document.getElementById("btnCommand")?.addEventListener("click", openPalette);
  document.getElementById("paletteInput")?.addEventListener("input", (e) => renderPalette(e.target.value));
  document.getElementById("paletteInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && paletteItems[0]) {
      e.preventDefault();
      document.getElementById("commandDialog")?.close();
      paletteItems[0].run();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      document.querySelector("#paletteList .palette-item")?.focus();
    }
  });
  document.getElementById("paletteList")?.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const items = [...document.querySelectorAll("#paletteList .palette-item")];
    const idx = items.indexOf(document.activeElement);
    if (idx < 0) return;
    e.preventDefault();
    if (e.key === "ArrowUp" && idx === 0) document.getElementById("paletteInput")?.focus();
    else items[Math.min(items.length - 1, Math.max(0, idx + (e.key === "ArrowDown" ? 1 : -1)))]?.focus();
  });

  document.getElementById("btnNewProject")?.addEventListener("click", () => {
    openProjectDialog(null);
  });
  document.getElementById("btnPickLocalFolder")?.addEventListener("click", () => {
    if (vscode) {
      vscode.postMessage({ type: "pickFolderForProject" });
    } else {
      showToast("Folder picker is active inside VS Code");
    }
  });
  document.getElementById("newProjectForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const editId = String(fd.get("editId") || "").trim();
    const name = String(fd.get("name") || "").trim();
    if (!name) return;
    const projPath = String(fd.get("path") || "").trim();
    const branch = String(fd.get("branch") || "").trim();
    const color = String(fd.get("color") || "blue");

    if (editId) {
      const target = state.projects.find((p) => p.id === editId);
      if (target) {
        target.name = name;
        target.path = projPath;
        target.branch = branch;
        target.color = color;
        target.iconDataUrl = pendingPickedIcon;
      }
      pendingPickedIcon = null;
      saveState();
      renderPanels(["projects", "tasks", "health"]);
      e.target.reset();
      document.getElementById("newProjectDialog")?.close();
      showToast(`Updated ${name}`);
      return;
    }

    const id = `p-${Date.now()}`;
    state.projects.unshift({
      id,
      name,
      path: projPath,
      branch,
      status: "Active",
      color,
      icon: null,
      iconDataUrl: pendingPickedIcon,
      tasks: [{ id: `t-${Date.now()}`, title: "Plan initial milestone", tag: "setup", done: false }],
    });
    pendingPickedIcon = null;
    state.selectedProjectId = id;
    if (!state.panels.includes("projects")) state.panels.unshift("projects");
    saveState();
    renderGrid();
    e.target.reset();
    document.getElementById("newProjectDialog")?.close();
    showToast(`Added ${name}`);
  });

  const startup = document.getElementById("showOnStartup");
  if (startup) {
    startup.checked = Boolean(state.showOnStartup);
    startup.addEventListener("change", () => {
      state.showOnStartup = startup.checked;
      saveState();
      updateSetting("showOnStartup", startup.checked);
      showToast(startup.checked ? "Will show on startup" : "Startup disabled");
    });
  }

  document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
    btn.addEventListener("click", () => btn.closest("dialog")?.close());
  });
  // Light-dismiss only when the click lands on the backdrop, not the dialog's own padding.
  document.querySelectorAll("dialog").forEach((d) => {
    d.addEventListener("click", (e) => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) d.close();
    });
  });

  document.addEventListener("click", (e) => {
    const actionBtn = e.target.closest("[data-action]");
    if (actionBtn) {
      const action = actionBtn.dataset.action;
      if (vscode) {
        vscode.postMessage({ type: action });
      } else {
        showToast(`VS Code action: ${action}`);
      }
      return;
    }

    const openFolderBtn = e.target.closest("[data-open-folder]");
    if (openFolderBtn) {
      if (vscode) {
        vscode.postMessage({ type: "openFolder", path: openFolderBtn.dataset.openFolder });
      } else {
        showToast("Opens folder when running inside VS Code");
      }
      return;
    }

    const viewBtn = e.target.closest("[data-set-proj-view]");
    if (viewBtn) {
      state.projectsView = viewBtn.dataset.setProjView;
      saveState();
      updateSetting("projectsView", state.projectsView);
      renderPanels(["projects"]);
      return;
    }

    const sel = e.target.closest("[data-select-project]");
    if (sel) {
      state.selectedProjectId = sel.dataset.selectProject;
      saveState();
      renderPanels(["projects", "tasks"]);
      return;
    }

    const pinWsBtn = e.target.closest("[data-pin-workspace]");
    if (pinWsBtn && activeWorkspace) {
      const id = `p-${Date.now()}`;
      state.projects.unshift({
        id,
        name: activeWorkspace.name,
        path: activeWorkspace.path,
        branch: activeWorkspace.branch || "",
        status: "Active",
        color: "emerald",
        icon: null,
        iconDataUrl: activeWorkspace.iconDataUrl || null,
        tasks: [],
      });
      state.selectedProjectId = id;
      saveState();
      renderPanels(["projects", "tasks", "health"]);
      showToast(`Pinned ${activeWorkspace.name}`);
      return;
    }

    const editProjBtn = e.target.closest("[data-edit-project]");
    if (editProjBtn) {
      const proj = state.projects.find((p) => p.id === editProjBtn.dataset.editProject);
      if (proj) openProjectDialog(proj);
      return;
    }

    const delProjBtn = e.target.closest("[data-delete-project]");
    if (delProjBtn) {
      const id = delProjBtn.dataset.deleteProject;
      const target = state.projects.find((p) => p.id === id);
      if (!target) return;
      state.projects = state.projects.filter((p) => p.id !== id);
      if (state.selectedProjectId === id) {
        state.selectedProjectId = state.projects[0]?.id || null;
      }
      saveState();
      renderPanels(["projects", "tasks", "health"]);
      showToast(`Removed ${target.name}`);
      return;
    }

    const delTaskBtn = e.target.closest("[data-delete-task]");
    if (delTaskBtn) {
      const p = getSelectedProject();
      if (p) {
        p.tasks = p.tasks.filter((item) => item.id !== delTaskBtn.dataset.deleteTask);
        saveState();
        renderPanels(["projects", "tasks", "health"]);
      }
      return;
    }

    const tBtn = e.target.closest("[data-toggle-task]");
    if (tBtn) {
      const p = getSelectedProject();
      const t = p?.tasks.find((item) => item.id === tBtn.dataset.toggleTask);
      if (t) {
        t.done = !t.done;
        saveState();
        renderPanels(["projects", "tasks", "health"]);
      }
      return;
    }

    const rem = e.target.closest("[data-remove]");
    if (rem) {
      if (!state.customizing) return;
      renderGridWithFlip(() => {
        state.panels = state.panels.filter((p) => p !== rem.dataset.remove);
        saveState();
      });
      showToast("Panel removed");
      return;
    }

    const mov = e.target.closest("[data-move]");
    if (mov) {
      const idx = state.panels.indexOf(mov.dataset.move);
      const next = idx + Number(mov.dataset.dir);
      if (idx >= 0 && next >= 0 && next < state.panels.length) {
        renderGridWithFlip(() => {
          [state.panels[idx], state.panels[next]] = [state.panels[next], state.panels[idx]];
          saveState();
        });
      }
      return;
    }

    const tog = e.target.closest("[data-toggle-panel]");
    if (tog) {
      const id = tog.dataset.togglePanel;
      state.panels = state.panels.includes(id)
        ? state.panels.filter((p) => p !== id)
        : [...state.panels, id];
      saveState();
      renderLibrary();
      renderGrid();
    }
  });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openPalette();
    }
  });

  window.addEventListener("pagehide", () => {
    if (saveStateTimer || notesSaveTimer) {
      clearTimeout(notesSaveTimer);
      notesSaveTimer = null;
      flushSaveState();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && (saveStateTimer || notesSaveTimer)) {
      clearTimeout(notesSaveTimer);
      notesSaveTimer = null;
      flushSaveState();
    }
  });

  bindGridInteractions();

  // Extension host messages
  window.addEventListener("message", (event) => {
    const msg = event.data;
    if (!msg || !msg.type) return;

    if (msg.type === "init") {
      const keepCustomizing = hasReceivedInit && state.customizing;
      if (msg.state) state = mergeState(msg.state);
      state.customizing = keepCustomizing;
      activeWorkspace = msg.activeWorkspace || null;
      applyConfig(msg.config);
      hasReceivedInit = true;
      renderGrid();
    } else if (msg.type === "configUpdated") {
      applyConfig(msg.config);
      renderGrid();
    } else if (msg.type === "openNewProject") {
      openProjectDialog(null);
    } else if (msg.type === "openAddPanel") {
      renderLibrary();
      document.getElementById("panelLibraryDialog")?.showModal();
    } else if (msg.type === "resetLayout") {
      resetLayout();
    } else if (msg.type === "projectPicked" && msg.project) {
      const nameEl = document.getElementById("newProjName");
      const pathEl = document.getElementById("newProjPath");
      const branchEl = document.getElementById("newProjBranch");
      if (nameEl) nameEl.value = msg.project.name || "";
      if (pathEl) pathEl.value = msg.project.path || "";
      if (branchEl) branchEl.value = msg.project.branch || "";
      pendingPickedIcon = msg.project.iconDataUrl || null;
      if (pendingPickedIcon) showToast("Detected project icon from folder");
    }
  });
}

function bindGridInteractions() {
  const grid = document.getElementById("panelGrid");
  if (!grid) return;

  let draggedId = null;
  let pointerTarget = null;
  let activeResize = null;
  let resizeRafId = null;
  let lastResizePoint = null;

  // Delegated dynamic panel interactions (allocated once, not per render)
  grid.addEventListener("submit", (e) => {
    if (e.target.id !== "inlineTaskForm") return;
    e.preventDefault();
    const input = document.getElementById("inlineTaskInput");
    const val = input?.value.trim();
    if (!val) return;
    const p = getSelectedProject();
    if (!p) return;
    p.tasks.unshift({ id: `t-${Date.now()}`, title: val, tag: "task", done: false });
    saveState();
    renderPanels(["projects", "tasks", "health"]);
    document.getElementById("inlineTaskInput")?.focus();
    showToast(`Added task to ${p.name}`);
  });

  grid.addEventListener("input", (e) => {
    if (e.target.id !== "notesArea") return;
    state.notes = e.target.value;
    clearTimeout(notesSaveTimer);
    notesSaveTimer = setTimeout(() => {
      notesSaveTimer = null;
      flushSaveState();
    }, 350);
  });

  grid.addEventListener("pointerover", (e) => {
    const cell = e.target.closest(".gh-cell[title]");
    if (cell) {
      const el = document.getElementById("ghHoverText");
      if (el) el.textContent = cell.title;
      return;
    }
    const col = e.target.closest(".vel-col[data-vel]");
    if (col) {
      const el = document.getElementById("velLabel");
      if (el) el.textContent = col.dataset.vel;
    }
  });

  grid.addEventListener("pointerout", (e) => {
    const cell = e.target.closest(".gh-cell[title]");
    if (cell && (!e.relatedTarget || !e.relatedTarget.closest?.(".gh-cell[title]"))) {
      const el = document.getElementById("ghHoverText");
      if (el) el.textContent = "Hover a cell to inspect date";
      return;
    }
    const col = e.target.closest(".vel-col[data-vel]");
    if (col && (!e.relatedTarget || !e.relatedTarget.closest?.(".vel-col[data-vel]"))) {
      const el = document.getElementById("velLabel");
      if (el) el.textContent = "W52 · 42 pts (+24%)";
    }
  });

  grid.addEventListener("pointerdown", (e) => {
    pointerTarget = e.target;

    const handle = e.target.closest("[data-resize]");
    if (!handle || !state.customizing) return;

    const panel = handle.closest(".panel[data-panel-id]");
    if (!panel) return;

    e.preventDefault();
    e.stopPropagation();

    const id = panel.dataset.panelId;
    const def = PANEL_CATALOG.find((p) => p.id === id);
    const gridRect = grid.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(grid).columnGap) || 13;
    const colWidth = Math.max(1, (gridRect.width - gap * 11) / 12);
    const currentSpan = getPanelSpan(def);

    const badge = document.createElement("span");
    badge.className = "panel__resize-badge mono";
    badge.textContent = `${currentSpan}/12`;
    panel.appendChild(badge);
    panel.classList.add("is-resizing");
    grid.classList.add("is-resizing-grid");

    activeResize = {
      id,
      panel,
      handle,
      badge,
      startX: e.clientX,
      startY: e.clientY,
      startWidth: panelRect.width,
      startHeight: panelRect.height,
      colWidth,
      gap,
      span: currentSpan,
      height: state.panelSizes?.[id]?.height || null,
      movedHeight: false,
      pointerId: e.pointerId,
    };

    try { handle.setPointerCapture(e.pointerId); } catch {}
  });

  const applyResizeFrame = () => {
    resizeRafId = null;
    if (!activeResize || !lastResizePoint) return;
    const dx = lastResizePoint.x - activeResize.startX;
    const dy = lastResizePoint.y - activeResize.startY;

    const rawSpan = Math.round((activeResize.startWidth + dx + activeResize.gap) / (activeResize.colWidth + activeResize.gap));
    const nextSpan = Math.max(3, Math.min(12, rawSpan));
    let changed = false;
    if (nextSpan !== activeResize.span) {
      activeResize.panel.classList.remove(`span-${activeResize.span}`);
      activeResize.panel.classList.add(`span-${nextSpan}`);
      activeResize.span = nextSpan;
      changed = true;
    }

    if (Math.abs(dy) > 12 || activeResize.movedHeight) {
      activeResize.movedHeight = true;
      const nextHeight = Math.max(160, Math.min(900, Math.round(activeResize.startHeight + dy)));
      if (nextHeight !== activeResize.height) {
        activeResize.panel.style.minHeight = `${nextHeight}px`;
        activeResize.height = nextHeight;
        changed = true;
      }
    }

    if (changed) {
      activeResize.badge.textContent = activeResize.movedHeight && activeResize.height
        ? `${activeResize.span}/12 · ${activeResize.height}px`
        : `${activeResize.span}/12`;
    }
  };

  window.addEventListener("pointermove", (e) => {
    if (!activeResize) return;
    lastResizePoint = { x: e.clientX, y: e.clientY };
    if (resizeRafId === null) {
      resizeRafId = requestAnimationFrame(applyResizeFrame);
    }
  });

  const finishResize = () => {
    if (resizeRafId !== null) {
      cancelAnimationFrame(resizeRafId);
      resizeRafId = null;
      applyResizeFrame();
    }
    if (!activeResize) return;
    const { id, panel, handle, badge, span, height, movedHeight, pointerId } = activeResize;
    panel.classList.remove("is-resizing");
    grid.classList.remove("is-resizing-grid");
    badge.remove();
    try { handle.releasePointerCapture(pointerId); } catch {}

    if (!state.panelSizes || typeof state.panelSizes !== "object") state.panelSizes = {};
    const prev = state.panelSizes[id] || {};
    state.panelSizes[id] = {
      ...prev,
      span,
      ...(movedHeight && height ? { height } : {}),
    };
    activeResize = null;
    lastResizePoint = null;
    pointerTarget = null;
    saveState(true);
  };

  window.addEventListener("pointerup", finishResize);
  window.addEventListener("pointercancel", finishResize);

  grid.addEventListener("dblclick", (e) => {
    const handle = e.target.closest("[data-resize]");
    if (!handle || !state.customizing) return;
    const id = handle.dataset.resize;
    if (state.panelSizes && state.panelSizes[id]) {
      delete state.panelSizes[id];
      saveState();
      renderGridWithFlip(() => {});
      showToast("Panel size reset");
    }
  });

  grid.addEventListener("keydown", (e) => {
    const handle = e.target.closest("[data-resize]");
    if (!handle || !state.customizing) return;
    const id = handle.dataset.resize;
    const def = PANEL_CATALOG.find((p) => p.id === id);
    const currentSpan = getPanelSpan(def);

    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const nextSpan = Math.max(3, Math.min(12, currentSpan + (e.key === "ArrowRight" ? 1 : -1)));
      if (nextSpan !== currentSpan) {
        if (!state.panelSizes || typeof state.panelSizes !== "object") state.panelSizes = {};
        state.panelSizes[id] = { ...(state.panelSizes[id] || {}), span: nextSpan };
        saveState();
        renderGridWithFlip(() => {});
        grid.querySelector(`[data-resize="${id}"]`)?.focus();
      }
    } else if (e.key === "Enter" || e.key === "Home") {
      e.preventDefault();
      if (state.panelSizes && state.panelSizes[id]) {
        delete state.panelSizes[id];
        saveState();
        renderGridWithFlip(() => {});
        grid.querySelector(`[data-resize="${id}"]`)?.focus();
        showToast("Panel size reset");
      }
    }
  });

  // Drag-and-drop card reordering
  grid.addEventListener("dragstart", (e) => {
    const panel = e.target.closest(".panel[data-panel-id]");
    if (!state.customizing || !panel || activeResize) {
      e.preventDefault();
      return;
    }

    const origin = pointerTarget || e.target;
    const isInteractive = origin.closest("input, textarea, select, button:not([data-drag-handle]), a, [data-resize], .gh-cell, .vel-col");
    if (isInteractive) {
      e.preventDefault();
      return;
    }

    draggedId = panel.dataset.panelId;
    panel.classList.add("is-dragging");
    grid.classList.add("is-dragging-grid");
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", draggedId);
    }
  });

  grid.addEventListener("dragover", (e) => {
    if (!draggedId) return;
    const target = e.target.closest(".panel[data-panel-id]");
    if (!target) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";

    grid.querySelectorAll(".panel.is-drag-over").forEach((el) => {
      if (el !== target) el.classList.remove("is-drag-over");
    });
    if (target.dataset.panelId !== draggedId) {
      target.classList.add("is-drag-over");
    }
  });

  grid.addEventListener("dragleave", (e) => {
    const target = e.target.closest(".panel[data-panel-id]");
    if (!target) return;
    if (!target.contains(e.relatedTarget)) {
      target.classList.remove("is-drag-over");
    }
  });

  grid.addEventListener("drop", (e) => {
    if (!draggedId) return;
    const target = e.target.closest(".panel[data-panel-id]");
    e.preventDefault();
    const targetId = target?.dataset.panelId;
    if (targetId && targetId !== draggedId) {
      const fromIdx = state.panels.indexOf(draggedId);
      const toIdx = state.panels.indexOf(targetId);
      if (fromIdx >= 0 && toIdx >= 0) {
        renderGridWithFlip(() => {
          const [moved] = state.panels.splice(fromIdx, 1);
          state.panels.splice(toIdx, 0, moved);
          saveState();
        });
      }
    }
    draggedId = null;
  });

  grid.addEventListener("dragend", () => {
    draggedId = null;
    pointerTarget = null;
    grid.classList.remove("is-dragging-grid");
    grid.querySelectorAll(".panel.is-dragging, .panel.is-drag-over").forEach((el) => {
      el.classList.remove("is-dragging", "is-drag-over");
    });
  });
}

applyTheme(state.theme, false);
applyVisualFlags(false);
bindEvents();
if (vscode) {
  // Wait for saved state from the extension to avoid flashing default panels; fall back if it never arrives.
  vscode.postMessage({ type: "ready" });
  setTimeout(() => { if (!hasReceivedInit) renderGrid(); }, 1000);
} else {
  renderGrid();
}
