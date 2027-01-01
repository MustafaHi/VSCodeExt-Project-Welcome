<script>
  import { store } from '../store.svelte.js';

  let { id, idx, onmove, onremove } = $props();
</script>

{#if store.customizing}
  <div class="panel__tools">
    <button
      type="button"
      class="icon-ctrl icon-ctrl--drag"
      data-drag-handle={id}
      title="Drag to reorder"
      aria-label="Drag to reorder"
    >⋮⋮</button>
    <button
      type="button"
      class="icon-ctrl"
      title="Move left"
      aria-label="Move left"
      disabled={idx === 0}
      onclick={() => onmove(id, -1)}
    >←</button>
    <button
      type="button"
      class="icon-ctrl"
      title="Move right"
      aria-label="Move right"
      disabled={idx === store.panels.length - 1}
      onclick={() => onmove(id, 1)}
    >→</button>
    <button
      type="button"
      class="icon-ctrl icon-ctrl--del"
      title="Remove panel"
      aria-label="Remove panel"
      onclick={() => onremove(id)}
    >×</button>
  </div>
{/if}
