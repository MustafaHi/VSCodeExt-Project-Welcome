<script lang="ts">
  import { store } from '../../store.svelte';
  import type { PanelId } from '../../types';
  import PanelTools from '../PanelTools.svelte';

  interface Props {
    id: PanelId;
    idx: number;
    onmove: (id: PanelId, dir: number) => void;
    onremove: (id: PanelId) => void;
  }

  let { id, idx, onmove, onremove }: Props = $props();

  const charCount = $derived(store.notes.length);
  const lineCount = $derived(store.notes ? store.notes.split('\n').length : 1);
</script>

<div class="panel__head">
  <div>
    <h2 class="panel__title">Scratchpad</h2>
    <p class="panel__sub tab-num">Saved in VS Code · {lineCount} {lineCount === 1 ? 'line' : 'lines'} · {charCount} chars</p>
  </div>
  <PanelTools {id} {idx} {onmove} {onremove} />
</div>

<textarea
  class="notes"
  aria-label="Scratchpad notes"
  placeholder="// jot down release notes, links, or TODOs…"
  value={store.notes}
  oninput={(e) => store.setNotes(e.currentTarget.value)}
></textarea>
