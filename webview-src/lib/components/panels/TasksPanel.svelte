<script>
  import { store } from '../../store.svelte.js';
  import PanelTools from '../PanelTools.svelte';

  let { id, idx, onmove, onremove } = $props();

  let newTaskTitle = $state('');
  let inputEl = $state(null);

  const project = $derived(store.selectedProject);
  const doneCount = $derived(project ? project.tasks.filter((t) => t.done).length : 0);

  function handleSubmit(e) {
    e.preventDefault();
    const val = newTaskTitle.trim();
    if (!val || !project) return;
    store.addTask(val);
    newTaskTitle = '';
    inputEl?.focus();
  }
</script>

{#if !project}
  <div class="panel__head">
    <div>
      <h2 class="panel__title">Workspace tasks</h2>
      <p class="panel__sub">No project selected</p>
    </div>
    <PanelTools {id} {idx} {onmove} {onremove} />
  </div>
  <p class="panel__sub">Add a project to start tracking tasks.</p>
{:else}
  <div class="panel__head">
    <div>
      <h2 class="panel__title">{project.name}</h2>
      <p class="panel__sub">
        {#if project.branch}
          <span class="mono">{project.branch}</span> ·
        {/if}
        {doneCount}/{project.tasks.length} done
      </p>
    </div>
    <div style="display:flex;align-items:center;gap:6px;">
      <button
        type="button"
        class="btn btn--subtle btn--sm"
        onclick={() => store.sendAction('openFolder', { path: project.path || '' })}
      >Open</button>
      <button
        type="button"
        class="icon-ctrl"
        title="Edit project"
        aria-label="Edit project"
        onclick={() => store.openProjectDialog(project)}
      >✎</button>
      <button
        type="button"
        class="icon-ctrl icon-ctrl--del"
        title="Delete project"
        aria-label="Delete project"
        onclick={() => store.deleteProject(project.id)}
      >×</button>
      <PanelTools {id} {idx} {onmove} {onremove} />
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
          >{t.done ? '✓' : ''}</button>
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
          >×</button>
        </div>
      </div>
    {:else}
      <p class="panel__sub">No tasks yet.</p>
    {/each}
  </div>

  <form class="composer" autocomplete="off" onsubmit={handleSubmit}>
    <input
      type="text"
      bind:this={inputEl}
      bind:value={newTaskTitle}
      placeholder={`Add a task to ${project.name}…`}
    />
    <button type="submit" class="btn btn--primary btn--sm">Add</button>
  </form>
{/if}
