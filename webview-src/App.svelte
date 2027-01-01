<script lang="ts">
  import { onMount, tick } from 'svelte';
  import type { Component } from 'svelte';
  import {
    ArrowUpRight,
    Check,
    CheckSquare,
    ChevronDown,
    Clock,
    FilePlus2,
    FileText,
    Folder,
    FolderOpen,
    GitBranch,
    GitCommitHorizontal,
    Image,
    LayoutGrid,
    Palette,
    Plus,
    RefreshCw,
    RotateCcw,
    Search,
    Settings,
    SlidersHorizontal,
    Sparkles,
  } from '@lucide/svelte';
  import { PANEL_CATALOG, getPanelSpan } from './lib/data';
  import { store } from './lib/store.svelte';
  import type { HostMessage, PanelDef, PanelId, ThemeMode } from './lib/types';

  import ProjectsPanel from './lib/components/panels/ProjectsPanel.svelte';
  import QuickOpenPanel from './lib/components/panels/QuickOpenPanel.svelte';
  import HealthPanel from './lib/components/panels/HealthPanel.svelte';
  import ActivityPanel from './lib/components/panels/ActivityPanel.svelte';
  import NotesPanel from './lib/components/panels/NotesPanel.svelte';

  import PanelLibraryDialog from './lib/components/dialogs/PanelLibraryDialog.svelte';
  import CommandPaletteDialog from './lib/components/dialogs/CommandPaletteDialog.svelte';
  import ProjectDialog from './lib/components/dialogs/ProjectDialog.svelte';

  interface PanelComponentProps {
    id: PanelId;
    idx: number;
    onmove: (id: PanelId, dir: number) => void;
    onremove: (id: PanelId) => void;
  }

  interface NavItem {
    id: string;
    label: string;
    panel: PanelId | null;
    Icon: Component<{ size?: number; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  }

  interface ActiveResizeState {
    id: PanelId;
    panel: HTMLElement;
    handle: HTMLElement;
    startX: number;
    startY: number;
    startWidth: number;
    startHeight: number;
    colWidth: number;
    gap: number;
    initialSpan: number;
    span: number;
    height: number | null;
    movedHeight: boolean;
    pointerId: number;
  }

  const PANEL_MAP = new Map<PanelId, PanelDef>(PANEL_CATALOG.map((p) => [p.id, p]));
  const PANEL_COMPONENTS: Record<PanelId, Component<PanelComponentProps>> = {
    quickOpen: QuickOpenPanel,
    projects: ProjectsPanel,
    activity: ActivityPanel,
    notes: NotesPanel,
    health: HealthPanel,
  };

  const THEME_OPTIONS: readonly { id: ThemeMode; label: string }[] = [
    { id: 'split', label: 'Split' },
    { id: 'obsidian', label: 'Obsidian' },
    { id: 'paper', label: 'Paper' },
    { id: 'forest', label: 'Forest' },
    { id: 'sunset', label: 'Ember' },
  ];

  const THEME_LABELS: Record<ThemeMode, string> = {
    split: 'Split Editorial',
    obsidian: 'Obsidian Mono',
    paper: 'Paper Light',
    forest: 'Forest Slate',
    sunset: 'Warm Ember',
  };

  const NAV_ITEMS: readonly NavItem[] = [
    { id: 'overview', label: 'Overview', panel: null, Icon: LayoutGrid },
    { id: 'projects', label: 'Projects', panel: 'quickOpen', Icon: Folder },
    { id: 'tasks', label: 'Tasks', panel: 'projects', Icon: CheckSquare },
    { id: 'activity', label: 'Activity', panel: 'activity', Icon: GitCommitHorizontal },
    { id: 'notes', label: 'Scratchpad', panel: 'notes', Icon: FileText },
  ];

  const QUICK_ACTIONS = [
    { action: 'openFolder', label: 'Open folder', Icon: FolderOpen },
    { action: 'cloneRepo', label: 'Clone repo', Icon: GitBranch },
    { action: 'newFile', label: 'New file', Icon: FilePlus2 },
    { action: 'openRecent', label: 'Open recent', Icon: Clock },
    { action: 'openSettings', label: 'Settings', Icon: Settings },
  ];

  let gridEl = $state<HTMLElement | null>(null);
  let themeMenuEl = $state<HTMLElement | null>(null);
  let themeMenuOpen = $state(false);
  let initialEnter = $state(true);
  let draggedId = $state<PanelId | null>(null);
  let dragOverId = $state<PanelId | null>(null);
  let resizingId = $state<PanelId | null>(null);
  let resizeBadgeText = $state('');

  // Non-reactive transient drag/resize state
  let pointerTarget: EventTarget | null = null;
  let activeResize: ActiveResizeState | null = null;
  let resizeRafId: number | null = null;
  let lastResizePoint: { x: number; y: number } | null = null;

  const statusTheme = $derived(THEME_LABELS[store.theme] ?? 'Split Editorial');
  const activeThemeShort = $derived(
    THEME_OPTIONS.find((t) => t.id === store.theme)?.label ?? 'Split'
  );

  function selectTheme(id: ThemeMode) {
    store.applyTheme(id);
  }
  const panelCountLabel = $derived(
    `${store.panelCount} panel${store.panelCount === 1 ? '' : 's'}`
  );
  const summaryMeta = $derived(
    `${store.pinnedProjects.length} pinned · ${store.projects.length} ${store.projects.length === 1 ? 'repo' : 'repos'} · ${store.openTasksCount} open ${store.openTasksCount === 1 ? 'task' : 'tasks'}`
  );

  function prefersReducedMotion() {
    return (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  async function handleRailClick(item: NavItem) {
    store.setActiveNav(item.id);
    const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';

    if (!item.panel) {
      window.scrollTo({ top: 0, behavior });
      return;
    }

    if (!store.panels.includes(item.panel)) {
      store.togglePanel(item.panel);
      await tick();
    }

    const target = gridEl?.querySelector<HTMLElement>(`.panel[data-panel-id="${item.panel}"]`);
    if (target) {
      target.scrollIntoView({ behavior, block: 'center' });
      if (item.panel === 'notes') {
        target.querySelector<HTMLTextAreaElement>('textarea')?.focus({ preventScroll: true });
      } else if (item.id === 'tasks') {
        target.querySelector<HTMLInputElement>('.composer input')?.focus({ preventScroll: true });
      }
    }
  }

  function focusPanel(panelId: PanelId) {
    const item = NAV_ITEMS.find((n) => n.panel === panelId);
    if (item) {
      handleRailClick(item);
      return;
    }
    const target = gridEl?.querySelector<HTMLElement>(`.panel[data-panel-id="${panelId}"]`);
    if (target) {
      target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    }
  }

  async function mutateWithFlip(mutate: () => void) {
    const prevRects = new Map<string, DOMRect>();
    if (gridEl && !prefersReducedMotion()) {
      gridEl.querySelectorAll<HTMLElement>('.panel[data-panel-id]').forEach((el) => {
        if (el.dataset.panelId) {
          prevRects.set(el.dataset.panelId, el.getBoundingClientRect());
        }
      });
    }

    mutate();
    await tick();

    if (gridEl && prevRects.size && !prefersReducedMotion()) {
      gridEl.querySelectorAll<HTMLElement>('.panel[data-panel-id]').forEach((el) => {
        const panelId = el.dataset.panelId;
        const prev = panelId ? prevRects.get(panelId) : undefined;
        if (!prev) return;
        const next = el.getBoundingClientRect();
        const dx = prev.left - next.left;
        const dy = prev.top - next.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        el.animate(
          [
            { transform: `translate(${dx}px, ${dy}px)` },
            { transform: 'translate(0, 0)' },
          ],
          { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      });
    }
  }

  function handleMovePanel(id: PanelId, dir: number) {
    mutateWithFlip(() => store.movePanel(id, dir));
  }

  function handleRemovePanel(id: PanelId) {
    mutateWithFlip(() => store.removePanel(id));
  }

  function handleResetLayout() {
    mutateWithFlip(() => store.resetLayout());
  }

  // Drag-and-drop card reordering
  function handleGridPointerDown(e: PointerEvent) {
    pointerTarget = e.target;
  }

  function handleDragStart(e: DragEvent, id: PanelId) {
    if (!store.customizing || activeResize) {
      e.preventDefault();
      return;
    }

    const origin = (pointerTarget || e.target) as HTMLElement | null;
    const isInteractive = origin?.closest(
      'input, textarea, select, button:not([data-drag-handle]), a, [data-resize], .gh-cell, .vel-col'
    );
    if (isInteractive) {
      e.preventDefault();
      return;
    }

    draggedId = id;
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
    }
  }

  function handleDragOver(e: DragEvent, id: PanelId) {
    if (!draggedId) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    dragOverId = id !== draggedId ? id : null;
  }

  function handleDragLeave(e: DragEvent, id: PanelId) {
    if (dragOverId !== id) return;
    const panelEl = e.currentTarget as HTMLElement;
    if (!panelEl.contains(e.relatedTarget as Node | null)) {
      dragOverId = null;
    }
  }

  function handleDrop(e: DragEvent, targetId: PanelId) {
    if (!draggedId) return;
    e.preventDefault();
    const fromId = draggedId;
    draggedId = null;
    dragOverId = null;
    if (targetId && targetId !== fromId) {
      mutateWithFlip(() => store.reorderPanels(fromId, targetId));
    }
  }

  function handleDragEnd() {
    draggedId = null;
    dragOverId = null;
    pointerTarget = null;
  }

  // rAF-throttled corner resize
  function startResize(e: PointerEvent, def: PanelDef) {
    if (!store.customizing || !gridEl) return;
    const handle = e.currentTarget as HTMLElement;
    const panel = handle.closest<HTMLElement>('.panel[data-panel-id]');
    if (!panel) return;

    e.preventDefault();
    e.stopPropagation();

    const id = def.id;
    const gridRect = gridEl.getBoundingClientRect();
    const panelRect = panel.getBoundingClientRect();
    const gap = parseFloat(getComputedStyle(gridEl).columnGap) || 13;
    const colWidth = Math.max(1, (gridRect.width - gap * 11) / 12);
    const currentSpan = getPanelSpan(store.panelSizes, def);

    resizingId = id;
    resizeBadgeText = `${currentSpan}/12`;

    activeResize = {
      id,
      panel,
      handle,
      startX: e.clientX,
      startY: e.clientY,
      startWidth: panelRect.width,
      startHeight: panelRect.height,
      colWidth,
      gap,
      initialSpan: currentSpan,
      span: currentSpan,
      height: store.panelSizes?.[id]?.height || null,
      movedHeight: false,
      pointerId: e.pointerId,
    };

    try {
      handle.setPointerCapture(e.pointerId);
    } catch {}
  }

  function applyResizeFrame() {
    resizeRafId = null;
    if (!activeResize || !lastResizePoint) return;

    const dx = lastResizePoint.x - activeResize.startX;
    const dy = lastResizePoint.y - activeResize.startY;

    const rawSpan = Math.round(
      (activeResize.startWidth + dx + activeResize.gap) /
        (activeResize.colWidth + activeResize.gap)
    );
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
      resizeBadgeText =
        activeResize.movedHeight && activeResize.height
          ? `${activeResize.span}/12 · ${activeResize.height}px`
          : `${activeResize.span}/12`;
    }
  }

  function handleWindowPointerMove(e: PointerEvent) {
    if (!activeResize) return;
    lastResizePoint = { x: e.clientX, y: e.clientY };
    if (resizeRafId === null) {
      resizeRafId = requestAnimationFrame(applyResizeFrame);
    }
  }

  function finishResize() {
    if (resizeRafId !== null) {
      cancelAnimationFrame(resizeRafId);
      resizeRafId = null;
      applyResizeFrame();
    }
    if (!activeResize) return;

    const { id, panel, handle, initialSpan, span, height, movedHeight, pointerId } = activeResize;
    // Restore temporary DOM mutations so Svelte stays the single source of truth
    if (span !== initialSpan) {
      panel.classList.remove(`span-${span}`);
      panel.classList.add(`span-${initialSpan}`);
    }
    if (movedHeight) {
      const prevHeight = store.panelSizes?.[id]?.height;
      panel.style.minHeight =
        typeof prevHeight === 'number' && Number.isFinite(prevHeight) && prevHeight >= 160
          ? `${Math.round(prevHeight)}px`
          : '';
    }
    try {
      handle.releasePointerCapture(pointerId);
    } catch {}

    activeResize = null;
    lastResizePoint = null;
    pointerTarget = null;
    resizingId = null;
    resizeBadgeText = '';

    store.setPanelSize(
      id,
      {
        span,
        ...(movedHeight && height ? { height } : {}),
      },
      true
    );
  }

  function handleResizeDblClick(id: PanelId) {
    if (!store.customizing) return;
    if (store.panelSizes?.[id]) {
      mutateWithFlip(() => store.resetPanelSize(id));
    }
  }

  async function handleResizeKeydown(e: KeyboardEvent, def: PanelDef) {
    if (!store.customizing) return;
    const id = def.id;
    const currentSpan = getPanelSpan(store.panelSizes, def);

    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const nextSpan = Math.max(3, Math.min(12, currentSpan + (e.key === 'ArrowRight' ? 1 : -1)));
      if (nextSpan !== currentSpan) {
        await mutateWithFlip(() => store.setPanelSize(id, { span: nextSpan }, false));
        gridEl?.querySelector<HTMLElement>(`[data-resize="${id}"]`)?.focus();
      }
    } else if (e.key === 'Enter' || e.key === 'Home') {
      e.preventDefault();
      if (store.panelSizes?.[id]) {
        await mutateWithFlip(() => store.resetPanelSize(id));
        gridEl?.querySelector<HTMLElement>(`[data-resize="${id}"]`)?.focus();
      }
    }
  }

  // Global keyboard, lifecycle, and host message listeners
  function handleDocumentKeydown(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      themeMenuOpen = false;
      store.openPalette();
    } else if (e.key === 'Escape' && themeMenuOpen) {
      themeMenuOpen = false;
    }
  }

  function handleDocumentPointerDown(e: PointerEvent) {
    if (!themeMenuOpen || !themeMenuEl) return;
    if (!themeMenuEl.contains(e.target as Node | null)) {
      themeMenuOpen = false;
    }
  }

  function handlePageHide() {
    if (store.hasPendingSave()) {
      store.flushSaveState();
    }
  }

  function handleVisibilityChange() {
    if (document.visibilityState === 'hidden' && store.hasPendingSave()) {
      store.flushSaveState();
    }
  }

  function handleWindowMessage(e: MessageEvent<HostMessage>) {
    store.handleHostMessage(e.data);
  }

  onMount(() => {
    store.init();
    const enterTimer = setTimeout(() => {
      initialEnter = false;
    }, 550);
    return () => {
      clearTimeout(enterTimer);
      if (resizeRafId !== null) cancelAnimationFrame(resizeRafId);
    };
  });
</script>

<svelte:document
  onkeydown={handleDocumentKeydown}
  onpointerdown={handleDocumentPointerDown}
  onvisibilitychange={handleVisibilityChange}
/>

<svelte:window
  onpointermove={handleWindowPointerMove}
  onpointerup={finishResize}
  onpointercancel={finishResize}
  onpagehide={handlePageHide}
  onmessage={handleWindowMessage}
/>

<!-- Ambient Hue Background Layer (pure radial gradients) -->
<div class="hue-bg" aria-hidden="true">
  <div class="hue-bg__a"></div>
  <div class="hue-bg__b"></div>
  <div class="hue-bg__c"></div>
</div>

<!-- Skillway × NextSkill App Frame -->
<div class="sw-app-shell">
  <!-- 72px Vertical Icon Rail -->
  <aside class="sw-rail" aria-label="Workspace navigation">
    <div class="sw-rail-wordmark" aria-hidden="true">
      <LayoutGrid size={18} strokeWidth={2.1} />
    </div>

    <div class="sw-rail-sep" aria-hidden="true"></div>

    {#each NAV_ITEMS as item (item.id)}
      {const active = $derived(store.activeNav === item.id)}
      {const badgeCount = $derived(item.id === 'tasks' ? store.openTasksCount : 0)}
      {const NavIcon = $derived(item.Icon)}
      <button
        type="button"
        class={['sw-rail-btn', active && 'is-active']}
        title={item.label}
        aria-label={item.label}
        aria-current={active ? 'page' : undefined}
        onclick={() => handleRailClick(item)}
      >
        <NavIcon size={18} strokeWidth={1.85} aria-hidden="true" />
        {#if badgeCount > 0}
          <span class="sw-rail-badge tabular">{badgeCount}</span>
        {/if}
      </button>
    {/each}

    <div class="sw-rail-spacer"></div>

    <button
      type="button"
      class="sw-rail-btn"
      title="Search (Ctrl+K)"
      aria-label="Search commands"
      onclick={() => store.openPalette()}
    >
      <Search size={18} strokeWidth={1.85} aria-hidden="true" />
    </button>

    <button
      type="button"
      class="sw-rail-btn"
      title="Settings"
      aria-label="Open Meridian settings"
      onclick={() => store.sendAction('openSettings')}
    >
      <Settings size={18} strokeWidth={1.85} aria-hidden="true" />
    </button>
  </aside>

  <!-- Main Content Column -->
  <main class="sw-main-col">
    <!-- Sticky Top Bar -->
    <header class="sw-topbar">
      <div class="sw-topbar-group">
        <div class="sw-brand">
          <h1 class="sw-brand-name">Welcome</h1>
          <span class="meta-divider" aria-hidden="true"></span>
          <span class="meta-inline tabular" id="summaryMeta">{summaryMeta}</span>
        </div>
      </div>

      <div class="sw-topbar-group">
        <div class="sw-theme-menu" bind:this={themeMenuEl}>
          <button
            type="button"
            class={['bar-btn', 'sw-theme-trigger', themeMenuOpen && 'is-open']}
            aria-haspopup="menu"
            aria-expanded={themeMenuOpen}
            aria-label={`Appearance settings (${statusTheme})`}
            onclick={() => { themeMenuOpen = !themeMenuOpen; }}
          >
            <span class={['dot-swatch', `dot-swatch--${store.theme}`]}></span>
            <span>{activeThemeShort}</span>
            <ChevronDown size={12} strokeWidth={2.2} aria-hidden="true" />
          </button>

          {#if themeMenuOpen}
            <div class="sw-theme-popover" role="menu" aria-label="Appearance settings">
              <div class="sw-menu-label">Theme</div>
              {#each THEME_OPTIONS as t (t.id)}
                {const active = $derived(store.theme === t.id)}
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  class={['sw-theme-option', active && 'is-active']}
                  onclick={() => selectTheme(t.id)}
                >
                  <span class={['dot-swatch', `dot-swatch--${t.id}`]}></span>
                  <span class="sw-theme-option__label">{THEME_LABELS[t.id]}</span>
                  {#if active}
                    <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                  {/if}
                </button>
              {/each}

              <div class="sw-menu-sep" role="separator"></div>
              <div class="sw-menu-label">Display</div>

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={store.hueBg}
                class={['sw-theme-option', store.hueBg && 'is-on']}
                onclick={() => store.toggleHue()}
              >
                <Sparkles size={13} strokeWidth={2} aria-hidden="true" />
                <span class="sw-theme-option__label">Hue background</span>
                {#if store.hueBg}
                  <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                {/if}
              </button>

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={store.coloredCards}
                class={['sw-theme-option', store.coloredCards && 'is-on']}
                onclick={() => store.toggleColoredCards()}
              >
                <Palette size={13} strokeWidth={2} aria-hidden="true" />
                <span class="sw-theme-option__label">Colored cards</span>
                {#if store.coloredCards}
                  <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                {/if}
              </button>

              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={store.showIcons}
                class={['sw-theme-option', store.showIcons && 'is-on']}
                onclick={() => store.toggleIcons()}
              >
                <Image size={13} strokeWidth={2} aria-hidden="true" />
                <span class="sw-theme-option__label">Project icons</span>
                {#if store.showIcons}
                  <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                {/if}
              </button>

              <div class="sw-menu-sep" role="separator"></div>

              <button
                type="button"
                role="menuitem"
                class="sw-theme-option"
                onclick={() => { themeMenuOpen = false; handleResetLayout(); }}
              >
                <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
                <span class="sw-theme-option__label">Reset layout</span>
              </button>
            </div>
          {/if}
        </div>

        <button
          type="button"
          class="bar-btn"
          onclick={() => store.refreshDiscovery()}
          title="Rescan local repos and commits"
          style="display:inline-flex;align-items:center;gap:5px;"
        >
          <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
          <span>Sync</span>
        </button>

        <button type="button" class="btn btn--subtle btn--sm" id="btnCommand" onclick={() => store.openPalette()}>
          <Search size={13} strokeWidth={2} aria-hidden="true" />
          <span>Search</span>
          <kbd>Ctrl+K</kbd>
        </button>
        <button
          type="button"
          class={['btn btn--subtle btn--sm', store.customizing && 'is-active']}
          id="btnCustomize"
          onclick={() => store.toggleCustomize()}
        >
          <SlidersHorizontal size={13} strokeWidth={2} aria-hidden="true" />
          <span>{store.customizing ? 'Done' : 'Customize'}</span>
        </button>
        <button type="button" class="btn btn--primary btn--sm" id="btnAddPanel" onclick={() => store.openLibrary()}>
          <Plus size={13} strokeWidth={2.2} aria-hidden="true" />
          <span>Add panel</span>
        </button>
      </div>
    </header>

    <!-- Quick Start Pill Bar -->
    <nav class="quick-bar" aria-label="Start actions">
      {#each QUICK_ACTIONS as item (item.action)}
        {const ActionIcon = $derived(item.Icon)}
        <button
          type="button"
          class="quick-btn"
          onclick={() => store.sendAction(item.action)}
        >
          <ActionIcon size={13} strokeWidth={1.9} aria-hidden="true" />
          <span>{item.label}</span>
        </button>
      {/each}
      <button
        type="button"
        class="quick-btn quick-btn--end"
        id="btnNewProject"
        onclick={() => store.openProjectDialog(null)}
      >
        <Plus size={13} strokeWidth={2.2} aria-hidden="true" />
        <span>Add project</span>
      </button>
    </nav>

    <!-- Hero KPI Strip -->
    <section class="sw-hero-kpis" aria-label="Workspace highlights">
      <div class="sw-kpi sw-kpi--lavender">
        <div class="sw-kpi-head">
          <span class="sw-kpi-label">Pinned projects</span>
          <button
            type="button"
            class="sw-kpi-arrow"
            aria-label="Jump to quick open"
            onclick={() => focusPanel('quickOpen')}
          >
            <ArrowUpRight size={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
        <div class="sw-kpi-value">{store.pinnedProjects.length}</div>
        <div class="sw-kpi-meta tabular">ready for one-click launch</div>
      </div>

      <div class="sw-kpi sw-kpi--butter">
        <div class="sw-kpi-head">
          <span class="sw-kpi-label">Tracked repos</span>
          <button
            type="button"
            class="sw-kpi-arrow"
            aria-label="Jump to quick open"
            onclick={() => focusPanel('quickOpen')}
          >
            <ArrowUpRight size={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
        <div class="sw-kpi-value">{store.projects.length}</div>
        <div class="sw-kpi-meta tabular">
          {store.recentCommits.length} recent {store.recentCommits.length === 1 ? 'commit' : 'commits'}
        </div>
      </div>

      <div class="sw-kpi sw-kpi--bordered">
        <div class="sw-kpi-head">
          <span class="sw-kpi-label">Open tasks</span>
          <button
            type="button"
            class="sw-kpi-arrow"
            aria-label="Jump to tasks"
            onclick={() => focusPanel('projects')}
          >
            <ArrowUpRight size={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
        <div class="sw-kpi-value">{store.openTasksCount}</div>
        <div class="sw-kpi-meta tabular">across {store.projects.length} local {store.projects.length === 1 ? 'repo' : 'repos'}</div>
      </div>

      <div class="sw-kpi sw-kpi--elevated">
        <div class="sw-kpi-head">
          <span class="sw-kpi-label">Task completion</span>
          <button
            type="button"
            class="sw-kpi-arrow"
            aria-label="Jump to tasks summary"
            onclick={() => focusPanel('health')}
          >
            <ArrowUpRight size={14} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>
        <div class="sw-kpi-value">{store.taskCompletionPct}%</div>
        <div class="sw-kpi-meta tabular">{store.completedTasksCount}/{store.allTasks.length} tasks done</div>
      </div>
    </section>

    <!-- 12-Column Modular Bento Grid -->
    {#if store.hasReceivedInit}
      <section
        bind:this={gridEl}
        class={[
          'grid',
          store.customizing && 'is-customizing',
          initialEnter && 'is-initial-enter',
          draggedId && 'is-dragging-grid',
          resizingId && 'is-resizing-grid',
        ]}
        id="panelGrid"
        aria-label="Workspace panels"
        onpointerdown={handleGridPointerDown}
      >
        {#each store.panels as panelId, idx (panelId)}
          {const def = $derived(PANEL_MAP.get(panelId))}
          {const PanelComponent = $derived(PANEL_COMPONENTS[panelId])}
          {#if def && PanelComponent}
            {const currentSpan = $derived(getPanelSpan(store.panelSizes, def))}
            {const custom = $derived(store.panelSizes?.[def.id])}
            {const heightDecl = $derived(typeof custom?.height === 'number' && Number.isFinite(custom.height) && custom.height >= 160 ? `min-height:${Math.round(custom.height)}px;` : '')}
            <article
              class={[
                'panel',
                `span-${currentSpan}`,
                draggedId === def.id && 'is-dragging',
                dragOverId === def.id && 'is-drag-over',
                resizingId === def.id && 'is-resizing',
              ]}
              data-panel-id={def.id}
              data-hue-tone={def.tone || 'slate'}
              draggable={store.customizing}
              style={`--i:${idx};${heightDecl}`}
              ondragstart={(e) => handleDragStart(e, def.id)}
              ondragover={(e) => handleDragOver(e, def.id)}
              ondragleave={(e) => handleDragLeave(e, def.id)}
              ondrop={(e) => handleDrop(e, def.id)}
              ondragend={handleDragEnd}
            >
              <PanelComponent
                id={def.id}
                {idx}
                onmove={handleMovePanel}
                onremove={handleRemovePanel}
              />

              {#if store.customizing}
                <div
                  class="panel__resize-handle"
                  data-resize={def.id}
                  role="slider"
                  tabindex="0"
                  aria-label={`Resize ${def.title} width`}
                  aria-valuemin="3"
                  aria-valuemax="12"
                  aria-valuenow={currentSpan}
                  title="Drag to resize · Double-click or Enter to reset"
                  onpointerdown={(e) => startResize(e, def)}
                  ondblclick={() => handleResizeDblClick(def.id)}
                  onkeydown={(e) => handleResizeKeydown(e, def)}
                ></div>
              {/if}

              {#if resizingId === def.id && resizeBadgeText}
                <span class="panel__resize-badge mono">{resizeBadgeText}</span>
              {/if}
            </article>
          {/if}
        {/each}
      </section>

      {#if store.panels.length === 0}
        <div class="empty-grid" id="emptyGrid">
          <p>No panels pinned to your welcome screen.</p>
          <button
            type="button"
            class="btn btn--primary"
            id="btnAddFirstPanel"
            onclick={() => store.openLibrary()}
          >
            <Plus size={14} strokeWidth={2.2} aria-hidden="true" />
            <span>Add panel</span>
          </button>
        </div>
      {/if}
    {:else}
      <section class="grid" id="panelGrid" aria-label="Workspace panels"></section>
    {/if}

    <footer class="foot">
      <label class="startup-opt">
        <input
          type="checkbox"
          id="showOnStartup"
          checked={store.showOnStartup}
          onchange={(e) => store.setShowOnStartup(e.currentTarget.checked)}
        />
        <span>Show welcome page on startup</span>
      </label>
      <div class="foot__meta">
        <span><kbd>Ctrl+K</kbd> Commands</span>
        <span id="statusTheme">{statusTheme}</span>
        <span id="panelCountLabel">{panelCountLabel}</span>
      </div>
    </footer>
  </main>
</div>

<PanelLibraryDialog />
<CommandPaletteDialog />
<ProjectDialog />

{#if store.toastVisible}
  <div class="toast" id="toast" role="status" aria-live="polite">{store.toastMessage}</div>
{/if}
