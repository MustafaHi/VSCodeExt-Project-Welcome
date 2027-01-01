<script>
  import { onMount, tick } from 'svelte';
  import { DEMO_PRS, PANEL_CATALOG, getPanelSpan } from './lib/data.js';
  import { store } from './lib/store.svelte.js';

  import ProjectsPanel from './lib/components/panels/ProjectsPanel.svelte';
  import TasksPanel from './lib/components/panels/TasksPanel.svelte';
  import GithubPanel from './lib/components/panels/GithubPanel.svelte';
  import HealthPanel from './lib/components/panels/HealthPanel.svelte';
  import VelocityPanel from './lib/components/panels/VelocityPanel.svelte';
  import PrsPanel from './lib/components/panels/PrsPanel.svelte';
  import ActivityPanel from './lib/components/panels/ActivityPanel.svelte';
  import NotesPanel from './lib/components/panels/NotesPanel.svelte';

  import PanelLibraryDialog from './lib/components/dialogs/PanelLibraryDialog.svelte';
  import CommandPaletteDialog from './lib/components/dialogs/CommandPaletteDialog.svelte';
  import ProjectDialog from './lib/components/dialogs/ProjectDialog.svelte';

  const PANEL_MAP = new Map(PANEL_CATALOG.map((p) => [p.id, p]));
  const PANEL_COMPONENTS = {
    projects: ProjectsPanel,
    tasks: TasksPanel,
    github: GithubPanel,
    health: HealthPanel,
    velocity: VelocityPanel,
    prs: PrsPanel,
    activity: ActivityPanel,
    notes: NotesPanel,
  };

  const THEME_OPTIONS = [
    { id: 'skillway', label: 'Skillway' },
    { id: 'graphite', label: 'Graphite' },
    { id: 'daylight', label: 'Daylight' },
    { id: 'nord', label: 'Nord' },
  ];

  const QUICK_ACTIONS = [
    {
      action: 'openFolder',
      label: 'Open folder',
      svg: '<path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z" />',
    },
    {
      action: 'cloneRepo',
      label: 'Clone repo',
      svg: '<circle cx="6" cy="6" r="2.2" /><circle cx="18" cy="6" r="2.2" /><circle cx="6" cy="18" r="2.2" /><path d="M6 8.2v7.6M18 8.2c0 3.4-6 2.8-12 6.8" />',
    },
    {
      action: 'newFile',
      label: 'New file',
      svg: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M12 12v6M9 15h6" />',
    },
    {
      action: 'openRecent',
      label: 'Open recent',
      svg: '<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />',
    },
    {
      action: 'openSettings',
      label: 'Settings',
      svg: '<circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3" />',
    },
  ];

  let gridEl = $state(null);
  let initialEnter = $state(true);
  let draggedId = $state(null);
  let dragOverId = $state(null);
  let resizingId = $state(null);
  let resizeBadgeText = $state('');

  // Non-reactive transient drag/resize state
  let pointerTarget = null;
  let activeResize = null;
  let resizeRafId = null;
  let lastResizePoint = null;

  const statusTheme = $derived(
    store.theme ? store.theme[0].toUpperCase() + store.theme.slice(1) : 'Skillway'
  );
  const panelCountLabel = $derived(
    `${store.panelCount} panel${store.panelCount === 1 ? '' : 's'}`
  );
  const summaryMeta = $derived(
    `${store.projects.length} projects · 14d streak · ${DEMO_PRS.length} open PRs`
  );

  function prefersReducedMotion() {
    return (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  async function mutateWithFlip(mutate) {
    const prevRects = new Map();
    if (gridEl && !prefersReducedMotion()) {
      gridEl.querySelectorAll('.panel[data-panel-id]').forEach((el) => {
        prevRects.set(el.dataset.panelId, el.getBoundingClientRect());
      });
    }

    mutate();
    await tick();

    if (gridEl && prevRects.size && !prefersReducedMotion()) {
      gridEl.querySelectorAll('.panel[data-panel-id]').forEach((el) => {
        const prev = prevRects.get(el.dataset.panelId);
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
          { duration: 260, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }
        );
      });
    }
  }

  function handleMovePanel(id, dir) {
    mutateWithFlip(() => store.movePanel(id, dir));
  }

  function handleRemovePanel(id) {
    mutateWithFlip(() => store.removePanel(id));
  }

  function handleResetLayout() {
    mutateWithFlip(() => store.resetLayout());
  }

  // Drag-and-drop card reordering
  function handleGridPointerDown(e) {
    pointerTarget = e.target;
  }

  function handleDragStart(e, id) {
    if (!store.customizing || activeResize) {
      e.preventDefault();
      return;
    }

    const origin = pointerTarget || e.target;
    const isInteractive = origin.closest?.(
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

  function handleDragOver(e, id) {
    if (!draggedId) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
    dragOverId = id !== draggedId ? id : null;
  }

  function handleDragLeave(e, id) {
    if (dragOverId !== id) return;
    const panelEl = e.currentTarget;
    if (!panelEl.contains(e.relatedTarget)) {
      dragOverId = null;
    }
  }

  function handleDrop(e, targetId) {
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
  function startResize(e, def) {
    if (!store.customizing || !gridEl) return;
    const handle = e.currentTarget;
    const panel = handle.closest('.panel[data-panel-id]');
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

  function handleWindowPointerMove(e) {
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
        Number.isFinite(prevHeight) && prevHeight >= 160 ? `${Math.round(prevHeight)}px` : '';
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

  function handleResizeDblClick(id) {
    if (!store.customizing) return;
    if (store.panelSizes?.[id]) {
      mutateWithFlip(() => store.resetPanelSize(id));
    }
  }

  async function handleResizeKeydown(e, def) {
    if (!store.customizing) return;
    const id = def.id;
    const currentSpan = getPanelSpan(store.panelSizes, def);

    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const nextSpan = Math.max(3, Math.min(12, currentSpan + (e.key === 'ArrowRight' ? 1 : -1)));
      if (nextSpan !== currentSpan) {
        await mutateWithFlip(() => store.setPanelSize(id, { span: nextSpan }, false));
        gridEl?.querySelector(`[data-resize="${id}"]`)?.focus();
      }
    } else if (e.key === 'Enter' || e.key === 'Home') {
      e.preventDefault();
      if (store.panelSizes?.[id]) {
        await mutateWithFlip(() => store.resetPanelSize(id));
        gridEl?.querySelector(`[data-resize="${id}"]`)?.focus();
      }
    }
  }

  // Global keyboard, lifecycle, and host message listeners
  function handleDocumentKeydown(e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      store.openPalette();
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

  function handleWindowMessage(e) {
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
  onvisibilitychange={handleVisibilityChange}
/>

<svelte:window
  onpointermove={handleWindowPointerMove}
  onpointerup={finishResize}
  onpointercancel={finishResize}
  onpagehide={handlePageHide}
  onmessage={handleWindowMessage}
/>

<!-- Compact Controls Strip -->
<div class="preview-bar" aria-label="Appearance controls">
  <div class="preview-bar__group">
    <div class="seg" role="group" aria-label="Color palette">
      {#each THEME_OPTIONS as t (t.id)}
        {const active = $derived(store.theme === t.id)}
        <button
          type="button"
          class={['seg__btn', active && 'is-active']}
          aria-pressed={active}
          onclick={() => store.applyTheme(t.id)}
        >
          <span class={['dot-swatch', `dot-swatch--${t.id}`]}></span>{t.label}
        </button>
      {/each}
    </div>
  </div>
  <div class="preview-bar__group">
    <button
      type="button"
      class={['bar-btn', store.hueBg && 'is-active']}
      aria-pressed={store.hueBg}
      onclick={() => store.toggleHue()}
    >Hue bg</button>
    <button
      type="button"
      class={['bar-btn', store.coloredCards && 'is-active']}
      aria-pressed={store.coloredCards}
      onclick={() => store.toggleColoredCards()}
    >Colored cards</button>
    <button
      type="button"
      class={['bar-btn', store.showIcons && 'is-active']}
      aria-pressed={store.showIcons}
      onclick={() => store.toggleIcons()}
    >Project icons</button>
    <button
      type="button"
      class="bar-btn"
      onclick={handleResetLayout}
    >Reset layout</button>
  </div>
</div>

<!-- Ambient Hue Background Layer -->
<div class="hue-bg" aria-hidden="true">
  <div class="hue-bg__a"></div>
  <div class="hue-bg__b"></div>
  <div class="hue-bg__c"></div>
</div>

<!-- Full-bleed Welcome Dashboard -->
<main class="workspace">
  <div class="workspace__inner">
    <header class="app-head">
      <div class="app-head__left">
        <div class="app-title-row">
          <span class="app-logo" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <rect x="14" y="14" width="7" height="7" rx="1.5" />
            </svg>
          </span>
          <h1 class="app-title">Welcome</h1>
          <span class="meta-divider" aria-hidden="true"></span>
          <span class="meta-inline" id="summaryMeta">{summaryMeta}</span>
          <span class="tag-demo">demo data</span>
        </div>
      </div>

      <div class="app-head__right">
        <button type="button" class="btn btn--subtle" id="btnCommand" onclick={() => store.openPalette()}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><line x1="20" y1="20" x2="16.2" y2="16.2" />
          </svg>
          <span>Search</span>
          <kbd>Ctrl+K</kbd>
        </button>
        <button
          type="button"
          class={['btn btn--subtle', store.customizing && 'is-active']}
          id="btnCustomize"
          onclick={() => store.toggleCustomize()}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
            <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4" />
          </svg>
          <span>{store.customizing ? 'Done' : 'Customize'}</span>
        </button>
        <button type="button" class="btn btn--primary" id="btnAddPanel" onclick={() => store.openLibrary()}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
          </svg>
          Add panel
        </button>
      </div>
    </header>

    <nav class="quick-bar" aria-label="Start actions">
      {#each QUICK_ACTIONS as item (item.action)}
        <button
          type="button"
          class="quick-btn"
          onclick={() => store.sendAction(item.action)}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true">
            {@html item.svg}
          </svg>
          {item.label}
        </button>
      {/each}
      <button
        type="button"
        class="quick-btn quick-btn--end"
        id="btnNewProject"
        onclick={() => store.openProjectDialog(null)}
      >
        + Add project
      </button>
    </nav>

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
            {const heightDecl = $derived(custom && Number.isFinite(custom.height) && custom.height >= 160 ? `min-height:${Math.round(custom.height)}px;` : '')}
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
          >Add panel</button>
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
  </div>
</main>

<PanelLibraryDialog />
<CommandPaletteDialog />
<ProjectDialog />

{#if store.toastVisible}
  <div class="toast" id="toast" role="status" aria-live="polite">{store.toastMessage}</div>
{/if}
