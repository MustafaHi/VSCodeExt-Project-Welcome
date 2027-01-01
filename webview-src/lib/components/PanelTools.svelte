<script lang="ts">
  import { ArrowLeft, ArrowRight, GripVertical, X } from '@lucide/svelte';
  import { store } from '../store.svelte';
  import type { PanelId } from '../types';

  interface Props {
    id: PanelId;
    idx: number;
    onmove: (id: PanelId, dir: number) => void;
    onremove: (id: PanelId) => void;
  }

  let { id, idx, onmove, onremove }: Props = $props();
</script>

{#if store.customizing}
  <div class="panel__tools">
    <button
      type="button"
      class="icon-ctrl icon-ctrl--drag"
      data-drag-handle={id}
      title="Drag to reorder"
      aria-label="Drag to reorder"
    >
      <GripVertical size={13} strokeWidth={2} aria-hidden="true" />
    </button>
    <button
      type="button"
      class="icon-ctrl"
      title="Move left"
      aria-label="Move left"
      disabled={idx === 0}
      onclick={() => onmove(id, -1)}
    >
      <ArrowLeft size={13} strokeWidth={2} aria-hidden="true" />
    </button>
    <button
      type="button"
      class="icon-ctrl"
      title="Move right"
      aria-label="Move right"
      disabled={idx === store.panels.length - 1}
      onclick={() => onmove(id, 1)}
    >
      <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
    </button>
    <button
      type="button"
      class="icon-ctrl icon-ctrl--del"
      title="Remove panel"
      aria-label="Remove panel"
      onclick={() => onremove(id)}
    >
      <X size={13} strokeWidth={2} aria-hidden="true" />
    </button>
  </div>
{/if}
