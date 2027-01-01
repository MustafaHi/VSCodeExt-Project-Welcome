<script lang="ts">
  import {
    BookOpen,
    Check,
    ExternalLink,
    Layers,
    LayoutGrid,
    Pencil,
    Pin,
    Plus,
    Trash2,
    X,
    Zap,
  } from '@lucide/svelte';
  import type { Component } from 'svelte';
  import { isSamePath, projectProgress } from '../../data';
  import { store } from '../../store.svelte';
  import type { PanelId, ProjectIcon } from '../../types';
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

  let newTaskTitle = $state('');
  let inputEl = $state<HTMLInputElement | null>(null);

  const isCards = $derived(store.projectsView === 'cards');
  const repoLabel = $derived(store.projects.length === 1 ? 'repository' : 'repositories');
  const canPinWorkspace = $derived(Boolean(store.activeWorkspace && !store.isCurrentWorkspacePinned));
  const project = $derived(store.selectedProject);
  const doneCount = $derived(project ? project.tasks.filter((t) => t.done).length : 0);
  const canSubmit = $derived(Boolean(newTaskTitle.trim() && project));

  function handleTaskSubmit(e: SubmitEvent) {
    e.preventDefault();
    const val = newTaskTitle.trim();
    if (!val || !project) return;
    store.addTask(val);
    newTaskTitle = '';
    inputEl?.focus();
  }
</script>

<div class="panel__head">
  <div>
    <h2 class="panel__title">Projects &amp; tasks</h2>
    <p class="panel__sub">{store.projects.length} tracked {repoLabel} · select one to manage todos</p>
  </div>
  <div class="panel__head-actions" style="display:flex;align-items:center;gap:6px;">
    {#if canPinWorkspace}
      <button
        type="button"
        class="btn btn--subtle btn--sm"
        title={`Pin ${store.activeWorkspace?.name ?? 'workspace'}`}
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

<div class="proj-merged-layout">
  <!-- Left: Projects selector -->
  <div class={['proj-list', isCards && 'is-cards']}>
    {#each store.sortedProjects as p (p.id)}
      {const sel = $derived(p.id === store.selectedProjectId)}
      {const isCurrentWs = $derived(Boolean(store.activeWorkspace && isSamePath(p.path, store.activeWorkspace.path)))}
      {const dotCls = $derived(p.status === 'Active' ? 'status-dot--active' : p.status === 'Review' ? 'status-dot--review' : 'status-dot--paused')}
      {const open = $derived((p.tasks || []).filter((t) => !t.done).length)}
      {const pct = $derived(projectProgress(p))}
      {const branchLabel = $derived(p.branch ? `${p.branch} · ` : '')}
      {const hasImgIcon = $derived(typeof p.iconDataUrl === 'string' && p.iconDataUrl.startsWith('data:image/'))}
      {const IconComp = $derived(p.icon ? ICON_MAP[p.icon] || null : null)}

      <div
        class={['proj-row', sel && 'is-selected', isCurrentWs && 'is-active-workspace', p.pinned && 'is-pinned']}
        data-proj-color={p.color || undefined}
      >
        <button
          type="button"
          class="proj-select"
          aria-pressed={sel}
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

        <button
          type="button"
          class={['icon-ctrl', 'proj-pin-btn', p.pinned && 'is-pinned']}
          title={p.pinned ? `Unpin ${p.name}` : `Pin ${p.name}`}
          aria-label={p.pinned ? `Unpin ${p.name}` : `Pin ${p.name}`}
          aria-pressed={Boolean(p.pinned)}
          onclick={() => store.togglePinProject(p.id)}
        >
          <Pin size={12} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
    {:else}
      <p class="panel__sub">No projects yet. Add one to get started.</p>
    {/each}
  </div>

  <!-- Right: Merged Tasks / Todo pane for selected project -->
  <div class="proj-tasks-pane">
    {#if !project}
      <div class="proj-tasks-head">
        <div>
          <h3 class="proj-tasks-title">Tasks</h3>
          <p class="proj-tasks-sub">No project selected</p>
        </div>
      </div>
      <p class="proj-tasks-empty">Add a project to start tracking tasks.</p>
    {:else}
      <div class="proj-tasks-head">
        <div>
          <h3 class="proj-tasks-title">{project.name}</h3>
          <p class="proj-tasks-sub">
            {#if project.branch}
              <span class="mono">{project.branch}</span> ·
            {/if}
            <span class="tab-num">{doneCount}/{project.tasks.length}</span> done
          </p>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <button
            type="button"
            class="btn btn--subtle btn--sm"
            onclick={() => store.openProject(project, false)}
          >
            <ExternalLink size={12} strokeWidth={2} aria-hidden="true" />
            <span>Open</span>
          </button>
          <button
            type="button"
            class="icon-ctrl"
            title="Edit project"
            aria-label="Edit project"
            onclick={() => store.openProjectDialog(project)}
          >
            <Pencil size={12} strokeWidth={2} aria-hidden="true" />
          </button>
          <button
            type="button"
            class="icon-ctrl icon-ctrl--del"
            title="Delete project"
            aria-label="Delete project"
            onclick={() => store.deleteProject(project.id)}
          >
            <Trash2 size={12} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div class="task-list">
        {#each project.tasks as t (t.id)}
          <div class="task-row">
            <div class="task-row__left">
              <button
                type="button"
                class={['chk', t.done && 'is-done']}
                aria-pressed={t.done}
                aria-label={t.done ? `Mark "${t.title}" incomplete` : `Mark "${t.title}" complete`}
                onclick={() => store.toggleTask(t.id)}
              >
                {#if t.done}
                  <Check size={11} strokeWidth={2.6} aria-hidden="true" />
                {/if}
              </button>
              <span class={['task-text', t.done && 'is-done']}>{t.title}</span>
            </div>
            <div class="task-row__right">
              <span class="pill mono">{t.tag}</span>
              <button
                type="button"
                class="icon-ctrl icon-ctrl--del task-del"
                title="Delete task"
                aria-label="Delete task"
                onclick={() => store.deleteTask(t.id)}
              >
                <X size={12} strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          </div>
        {:else}
          <p class="proj-tasks-empty">No tasks yet.</p>
        {/each}
      </div>

      <form class="composer" autocomplete="off" onsubmit={handleTaskSubmit}>
        <input
          type="text"
          bind:this={inputEl}
          bind:value={newTaskTitle}
          placeholder={`Add a task to ${project.name}…`}
        />
        <button type="submit" class="btn btn--primary btn--sm" disabled={!canSubmit}>
          <Plus size={13} strokeWidth={2.2} aria-hidden="true" />
          <span>Add</span>
        </button>
      </form>
    {/if}
  </div>
</div>
