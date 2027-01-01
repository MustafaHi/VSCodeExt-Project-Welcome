<script lang="ts">
  import {
    AppWindow,
    BookOpen,
    FolderOpen,
    Layers,
    LayoutGrid,
    Pin,
    Plus,
    RefreshCw,
    Search,
    X,
    Zap,
  } from '@lucide/svelte';
  import type { Component } from 'svelte';
  import { isSamePath } from '../../data';
  import { store } from '../../store.svelte';
  import type { PanelId, Project, ProjectIcon } from '../../types';
  import PanelTools from '../PanelTools.svelte';

  interface Props {
    id: PanelId;
    idx: number;
    onmove: (id: PanelId, dir: number) => void;
    onremove: (id: PanelId) => void;
  }

  let { id, idx, onmove, onremove }: Props = $props();

  const ICON_MAP: Record<ProjectIcon, Component<{ size?: number; strokeWidth?: number }>> = {
    layers: Layers,
    zap: Zap,
    grid: LayoutGrid,
    book: BookOpen,
  };

  let query = $state('');

  const trimmedQuery = $derived(query.trim().toLowerCase());

  const filteredProjects = $derived.by(() => {
    const list = store.sortedProjects;
    if (!trimmedQuery) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(trimmedQuery) ||
        (p.branch || '').toLowerCase().includes(trimmedQuery) ||
        (p.path || '').toLowerCase().includes(trimmedQuery)
    );
  });

  const pinnedList = $derived(filteredProjects.filter((p) => Boolean(p.pinned)));
  const otherList = $derived(filteredProjects.filter((p) => !p.pinned));
  const pinnedTotal = $derived(store.pinnedProjects.length);

  function shortPath(p: Project): string {
    if (!p.path) return p.branch || 'No folder linked';
    const parts = p.path.split(/[\\/]/).filter(Boolean);
    if (parts.length <= 2) return p.path;
    return `…/${parts.slice(-2).join('/')}`;
  }

  function handleSearchKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && filteredProjects[0]) {
      e.preventDefault();
      store.openProject(filteredProjects[0]);
    } else if (e.key === 'Escape' && query) {
      e.preventDefault();
      query = '';
    }
  }
</script>

<div class="panel__head qo-head">
  <div>
    <h2 class="panel__title">Quick open</h2>
    <p class="panel__sub tabular">
      {pinnedTotal} pinned · {store.projects.length} {store.projects.length === 1 ? 'repo' : 'repos'}
    </p>
  </div>
  <div class="qo-head__actions">
    <div class="qo-search">
      <Search size={13} strokeWidth={2} aria-hidden="true" />
      <input
        type="text"
        bind:value={query}
        placeholder="Filter projects…"
        aria-label="Filter quick open projects"
        autocomplete="off"
        onkeydown={handleSearchKeydown}
      />
      {#if query}
        <button
          type="button"
          class="qo-search__clear"
          aria-label="Clear project filter"
          title="Clear"
          onclick={() => { query = ''; }}
        >
          <X size={12} strokeWidth={2} aria-hidden="true" />
        </button>
      {/if}
    </div>
    <button
      type="button"
      class="icon-ctrl"
      title="Rescan local repos"
      aria-label="Rescan local repos"
      onclick={() => store.refreshDiscovery()}
    >
      <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
    </button>
    <button
      type="button"
      class="btn btn--primary btn--sm"
      onclick={() => store.openProjectDialog(null)}
    >
      <Plus size={13} strokeWidth={2.2} aria-hidden="true" />
      <span>Add</span>
    </button>
    <PanelTools {id} {idx} {onmove} {onremove} />
  </div>
</div>

{#snippet projectCard(p: Project)}
  {const isCurrentWs = $derived(Boolean(store.activeWorkspace && isSamePath(p.path, store.activeWorkspace.path)))}
  {const openCount = $derived((p.tasks || []).filter((t) => !t.done).length)}
  {const dotCls = $derived(p.status === 'Active' ? 'status-dot--active' : p.status === 'Review' ? 'status-dot--review' : 'status-dot--paused')}
  {const hasImgIcon = $derived(typeof p.iconDataUrl === 'string' && p.iconDataUrl.startsWith('data:image/'))}
  {const IconComp = $derived(p.icon ? ICON_MAP[p.icon] || null : null)}
  <div class={['qo-card', p.pinned && 'is-pinned', isCurrentWs && 'is-active-workspace']}>
    <div class="qo-card__top">
      <button
        type="button"
        class="qo-card__main"
        title={p.path ? `Open ${p.path}` : `Open ${p.name}`}
        onclick={() => store.openProject(p)}
      >
        {#if store.showIcons}
          <span class="qo-icon" data-proj-color={p.color || undefined} aria-hidden="true">
            {#if hasImgIcon}
              <img src={p.iconDataUrl} alt="" />
            {:else if IconComp}
              <IconComp size={15} strokeWidth={2} />
            {:else}
              {p.name[0]?.toUpperCase() || '?'}
            {/if}
          </span>
        {/if}
        <span class="qo-card__meta">
          <span class="qo-card__name">
            <span class={['status-dot', dotCls]}></span>{p.name}{#if isCurrentWs}<span class="proj-ws-tag">active</span>{/if}
          </span>
          <span class="qo-card__sub">
            {p.branch ? `${p.branch} · ` : ''}{openCount > 0 ? `${openCount} open` : shortPath(p)}
          </span>
        </span>
      </button>

      <button
        type="button"
        class={['icon-ctrl', 'qo-pin-btn', p.pinned && 'is-pinned']}
        title={p.pinned ? `Unpin ${p.name}` : `Pin ${p.name}`}
        aria-label={p.pinned ? `Unpin ${p.name}` : `Pin ${p.name}`}
        aria-pressed={Boolean(p.pinned)}
        onclick={() => store.togglePinProject(p.id)}
      >
        <Pin size={12} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>

    <div class="qo-card__foot">
      <button
        type="button"
        class="qo-open-btn"
        title="Open in current window"
        onclick={() => store.openProject(p, false)}
      >
        <FolderOpen size={12} strokeWidth={2} aria-hidden="true" />
        <span>Open</span>
      </button>
      <button
        type="button"
        class="icon-ctrl"
        title="Open in new window"
        aria-label={`Open ${p.name} in new window`}
        onclick={() => store.openProject(p, true)}
      >
        <AppWindow size={12} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  </div>
{/snippet}

<div class="qo-body">
  {#if store.projects.length === 0}
    <div class="qo-empty">
      <p>No local repositories found yet. Add a folder or configure <code>meridian.scanFolders</code> in Settings.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
        <button type="button" class="btn btn--subtle btn--sm" onclick={() => store.refreshDiscovery()}>
          <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
          <span>Scan folders</span>
        </button>
        <button type="button" class="btn btn--primary btn--sm" onclick={() => store.openProjectDialog(null)}>
          <Plus size={12} strokeWidth={2.2} aria-hidden="true" />
          <span>Add project</span>
        </button>
      </div>
    </div>
  {:else if filteredProjects.length === 0}
    <p class="qo-empty-text">No projects match “{query.trim()}”.</p>
  {:else}
    {#if pinnedList.length > 0}
      <div class="qo-row-section">
        <div class="qo-label">
          <Pin size={10} strokeWidth={2.2} aria-hidden="true" />
          <span>Pinned</span>
          <span class="qo-label__count tabular">{pinnedList.length}</span>
        </div>
        <div class="qo-card-row">
          {#each pinnedList as p (p.id)}
            {@render projectCard(p)}
          {/each}
        </div>
      </div>
    {/if}

    {#if otherList.length > 0}
      <div class="qo-row-section">
        <div class="qo-label">
          <span>Projects</span>
          <span class="qo-label__count tabular">{otherList.length}</span>
        </div>
        <div class="qo-card-row">
          {#each otherList as p (p.id)}
            {@render projectCard(p)}
          {/each}
        </div>
      </div>
    {/if}
  {/if}
</div>
