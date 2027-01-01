<script>
  import { store } from '../../store.svelte.js';
  import PanelTools from '../PanelTools.svelte';

  let { id, idx, onmove, onremove } = $props();
</script>

<div class="panel__head">
  <div>
    <h2 class="panel__title">Scratchpad</h2>
    <p class="panel__sub">Saved in VS Code</p>
  </div>
  <PanelTools {id} {idx} {onmove} {onremove} />
</div>

<textarea
  class="notes"
  aria-label="Scratchpad notes"
  value={store.notes}
  oninput={(e) => store.setNotes(e.currentTarget.value)}
></textarea>
