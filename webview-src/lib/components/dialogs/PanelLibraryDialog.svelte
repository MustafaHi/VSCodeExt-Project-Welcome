<script lang="ts">
  import { Plus, X } from '@lucide/svelte';
  import { PANEL_CATALOG } from '../../data';
  import { store } from '../../store.svelte';

  let dialogEl = $state<HTMLDialogElement | null>(null);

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

  function handleBackdropClick(e: MouseEvent) {
    if (!dialogEl || e.target !== dialogEl) return;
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
    <button type="button" class="esc" onclick={closeDialog} aria-label="Close panel library">
      <X size={12} strokeWidth={2} aria-hidden="true" />
      <span>Esc</span>
    </button>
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
            {#if added}
              <X size={12} strokeWidth={2} aria-hidden="true" />
              <span>Remove</span>
            {:else}
              <Plus size={12} strokeWidth={2.2} aria-hidden="true" />
              <span>Add</span>
            {/if}
          </button>
        </div>
      </div>
    {/each}
  </div>
</dialog>
