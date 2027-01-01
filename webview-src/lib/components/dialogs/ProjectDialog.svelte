<script lang="ts">
  import { FolderOpen, X } from '@lucide/svelte';
  import { store } from '../../store.svelte';
  import type { ProjectColor } from '../../types';

  const COLOR_OPTIONS: readonly { id: ProjectColor; label: string }[] = [
    { id: 'blue', label: 'Blue' },
    { id: 'emerald', label: 'Emerald' },
    { id: 'indigo', label: 'Indigo' },
    { id: 'amber', label: 'Amber' },
  ];

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let name = $state('');
  let path = $state('');
  let branch = $state('');
  let color = $state<string>('blue');

  const isEditing = $derived(Boolean(store.editingProjectId));

  $effect(() => {
    if (!dialogEl) return;
    if (store.projectDialogOpen && !dialogEl.open) {
      const project = store.editingProjectId
        ? store.projects.find((p) => p.id === store.editingProjectId) || null
        : null;
      name = project?.name || '';
      path = project?.path || '';
      branch = project?.branch || '';
      color = project?.color || 'blue';
      dialogEl.showModal();
    } else if (!store.projectDialogOpen && dialogEl.open) {
      dialogEl.close();
    }
  });

  $effect(() => {
    const picked = store.pendingPickedProject;
    if (!picked || !store.projectDialogOpen) return;
    name = picked.name || '';
    path = picked.path || '';
    branch = picked.branch || '';
  });

  function closeDialog() {
    store.projectDialogOpen = false;
  }

  function handleBackdropClick(e: MouseEvent) {
    if (!dialogEl || e.target !== dialogEl) return;
    const r = dialogEl.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) closeDialog();
  }

  function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    store.addOrUpdateProject({
      editId: store.editingProjectId || '',
      name,
      path,
      branch,
      color,
    });
  }
</script>

<dialog
  bind:this={dialogEl}
  class="dialog dialog--form"
  id="newProjectDialog"
  aria-labelledby="newProjTitle"
  onclose={() => { store.projectDialogOpen = false; }}
  onclick={handleBackdropClick}
>
  <form id="newProjectForm" onsubmit={handleSubmit}>
    <div class="dialog__head dialog__head--plain">
      <h2 id="newProjTitle">{isEditing ? 'Edit project' : 'Add project'}</h2>
      <button type="button" class="esc" onclick={closeDialog} aria-label="Close project dialog">
        <X size={12} strokeWidth={2} aria-hidden="true" />
        <span>Esc</span>
      </button>
    </div>

    <div style="margin-bottom: 14px;">
      <button
        type="button"
        class="btn btn--subtle btn--sm"
        onclick={() => store.sendAction('pickFolderForProject')}
      >
        <FolderOpen size={13} strokeWidth={2} aria-hidden="true" />
        <span>Browse local folder…</span>
      </button>
    </div>

    <label class="field">
      <span class="field__label">Project name</span>
      <input
        type="text"
        name="name"
        bind:value={name}
        required
        placeholder="e.g. helix-cli"
      />
    </label>

    <label class="field">
      <span class="field__label">Folder path (optional)</span>
      <input
        type="text"
        name="path"
        bind:value={path}
        placeholder="e.g. C:\Users\you\Projects\helix-cli"
      />
    </label>

    <label class="field">
      <span class="field__label">Branch</span>
      <input
        type="text"
        name="branch"
        bind:value={branch}
        placeholder="main"
      />
    </label>

    <div class="field">
      <span class="field__label" id="projColorLabel">Accent color</span>
      <div class="color-chips" role="group" aria-labelledby="projColorLabel">
        {#each COLOR_OPTIONS as opt (opt.id)}
          {const active = $derived(color === opt.id)}
          <button
            type="button"
            class={['color-chip', active && 'is-active']}
            aria-pressed={active}
            onclick={() => { color = opt.id; }}
          >
            <span class={['color-chip__dot', `color-chip__dot--${opt.id}`]} aria-hidden="true"></span>
            <span>{opt.label}</span>
          </button>
        {/each}
      </div>
    </div>

    <div class="dialog__actions">
      <button type="button" class="btn btn--subtle" onclick={closeDialog}>Cancel</button>
      <button type="submit" class="btn btn--primary">{isEditing ? 'Save changes' : 'Add project'}</button>
    </div>
  </form>
</dialog>
