<script>
  import { PANEL_CATALOG } from '../../data.js';
  import { store } from '../../store.svelte.js';

  let dialogEl = $state(null);

  $effect(() => {
    if (!dialogEl) return;
    if (store.libraryOpen && !dialogEl.open) {
      dialogEl.showModal();
    } else if (!store.libraryOpen && dialogEl.open) {
      dialogEl.close();
    }
  });

  function closeDialog() {
    store.libraryOpen = false;
  }

  function handleBackdropClick(e) {
    if (e.target !== dialogEl) return;
    const r = dialogEl.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) closeDialog();
  }
</script>

<dialog
  bind:this={dialogEl}
  class="dialog dialog--wide"
  id="panelLibraryDialog"
  aria-labelledby="libTitle"
  onclose={() => { store.libraryOpen = false; }}
  onclick={handleBackdropClick}
>
  <div class="dialog__head">
    <div>
      <h2 id="libTitle">Add panels</h2>
      <p class="dialog__sub">Choose which widgets appear on your welcome screen.</p>
    </div>
    <button type="button" class="esc" onclick={closeDialog}>Esc</button>
  </div>

  <div class="lib-grid" id="libraryGrid">
    {#each PANEL_CATALOG as def (def.id)}
      {const added = $derived(store.panels.includes(def.id))}
      <div class="lib-card">
        <div>
          <h3>{def.title}</h3>
          <p>{def.desc}</p>
        </div>
        <div class="lib-card__foot">
          <span class={['pill', added && 'pill--accent']}>{added ? 'Added' : 'Available'}</span>
          <button
            type="button"
            class={['btn', added ? 'btn--subtle' : 'btn--primary', 'btn--sm']}
            onclick={() => store.togglePanel(def.id)}
          >
            {added ? 'Remove' : '+ Add'}
          </button>
        </div>
      </div>
    {/each}
  </div>
</dialog>
