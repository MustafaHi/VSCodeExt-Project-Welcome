<script>
  import { store } from '../../store.svelte.js';

  let dialogEl = $state(null);
  let name = $state('');
  let path = $state('');
  let branch = $state('');
  let color = $state('blue');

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

  function handleBackdropClick(e) {
    if (e.target !== dialogEl) return;
    const r = dialogEl.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) closeDialog();
  }

  function handleSubmit(e) {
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
      <button type="button" class="esc" onclick={closeDialog}>Esc</button>
    </div>

    <div style="margin-bottom: 12px;">
      <button
        type="button"
        class="btn btn--subtle btn--sm"
        onclick={() => store.sendAction('pickFolderForProject')}
      >Browse local folder…</button>
    </div>

    <label class="field">
      <span>Project name</span>
      <input
        type="text"
        name="name"
        bind:value={name}
        required
        placeholder="e.g. helix-cli"
      />
    </label>

    <label class="field">
      <span>Folder path (optional)</span>
      <input
        type="text"
        name="path"
        bind:value={path}
        placeholder="e.g. C:\Users\you\Projects\helix-cli"
      />
    </label>

    <div class="field-row">
      <label class="field">
        <span>Branch</span>
        <input
          type="text"
          name="branch"
          bind:value={branch}
          placeholder="main"
        />
      </label>

      <label class="field">
        <span>Color</span>
        <select name="color" bind:value={color}>
          <option value="blue">Blue</option>
          <option value="emerald">Emerald</option>
          <option value="indigo">Indigo</option>
          <option value="amber">Amber</option>
        </select>
      </label>
    </div>

    <div class="dialog__actions">
      <button type="button" class="btn btn--subtle" onclick={closeDialog}>Cancel</button>
      <button type="submit" class="btn btn--primary">{isEditing ? 'Save changes' : 'Add project'}</button>
    </div>
  </form>
</dialog>
