<script>
  import { BookOpen, Layers, LayoutGrid, Zap } from '@lucide/svelte';
  import { isSamePath, projectProgress } from '../../data.js';
  import { store } from '../../store.svelte.js';
  import PanelTools from '../PanelTools.svelte';

  let { id, idx, onmove, onremove } = $props();

  const ICON_MAP = {
    layers: Layers,
    zap: Zap,
    grid: LayoutGrid,
    book: BookOpen,
  };

  const isCards = $derived(store.projectsView === 'cards');
  const repoLabel = $derived(store.projects.length === 1 ? 'repository' : 'repositories');
  const canPinWorkspace = $derived(Boolean(store.activeWorkspace && !store.isCurrentWorkspacePinned));
</script>

<div class="panel__head">
  <div>
    <h2 class="panel__title">Projects</h2>
    <p class="panel__sub">{store.projects.length} tracked {repoLabel}</p>
  </div>
  <div class="panel__head-actions" style="display:flex;align-items:center;gap:6px;">
    {#if canPinWorkspace}
      <button
        type="button"
        class="btn btn--subtle btn--sm"
        title={`Pin ${store.activeWorkspace.name}`}
        onclick={() => store.pinActiveWorkspace()}
      >Pin workspace</button>
    {/if}
    <div class="view-seg" role="group" aria-label="Projects view">
      <button
        type="button"
        class={{ 'is-active': !isCards }}
        aria-pressed={!isCards}
        onclick={() => store.setProjectsView('list')}
      >List</button>
      <button
        type="button"
        class={{ 'is-active': isCards }}
        aria-pressed={isCards}
        onclick={() => store.setProjectsView('cards')}
      >Cards</button>
    </div>
    <PanelTools {id} {idx} {onmove} {onremove} />
  </div>
</div>

<div class={['proj-list', isCards && 'is-cards']}>
  {#each store.projects as p (p.id)}
    {const sel = $derived(p.id === store.selectedProjectId)}
    {const isCurrentWs = $derived(Boolean(store.activeWorkspace && isSamePath(p.path, store.activeWorkspace.path)))}
    {const dotCls = $derived(p.status === 'Active' ? 'status-dot--active' : p.status === 'Review' ? 'status-dot--review' : 'status-dot--paused')}
    {const open = $derived((p.tasks || []).filter((t) => !t.done).length)}
    {const pct = $derived(projectProgress(p))}
    {const branchLabel = $derived(p.branch ? `${p.branch} · ` : '')}
    {const hasImgIcon = $derived(typeof p.iconDataUrl === 'string' && p.iconDataUrl.startsWith('data:image/'))}
    {const IconComp = $derived(p.icon ? ICON_MAP[p.icon] || null : null)}

    <button
      type="button"
      class={['proj-row', sel && 'is-selected', isCurrentWs && 'is-active-workspace']}
      data-proj-color={p.color || undefined}
      onclick={() => store.selectProject(p.id)}
    >
      <span class="proj-main">
        {#if store.showIcons}
          <span class={['proj-icon', isCards && 'proj-icon--lg']} aria-hidden="true">
            {#if hasImgIcon}
              <img
                src={p.iconDataUrl}
                alt=""
                style="width:16px;height:16px;object-fit:contain;border-radius:3px;"
              />
            {:else if IconComp}
              <IconComp size={isCards ? 16 : 14} strokeWidth={2} />
            {:else}
              {p.name[0]?.toUpperCase() || '?'}
            {/if}
          </span>
        {/if}
        <span style={isCards ? 'min-width:0;flex:1;' : 'min-width:0;'}>
          <span class="proj-name">
            <span class={['status-dot', dotCls]}></span>{p.name}{#if isCurrentWs}<span class="proj-ws-tag">active</span>{/if}
          </span>
          <span class="proj-branch">{branchLabel}{open} open</span>
        </span>
      </span>

      {#if isCards}
        <span class="proj-card-foot">
          <span class="bar"><span style={`width:${pct}%`}></span></span>
          <span class="proj-pct tab-num">{pct}%</span>
        </span>
      {:else}
        <span class="bar"><span style={`width:${pct}%`}></span></span>
        <span class="proj-pct tab-num">{pct}%</span>
      {/if}
    </button>
  {:else}
    <p class="panel__sub">No projects yet. Add one to get started.</p>
  {/each}
</div>
