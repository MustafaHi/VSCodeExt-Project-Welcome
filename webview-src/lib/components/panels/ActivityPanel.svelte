<script lang="ts">
  import { DEMO_ACTIVITY } from '../../data';
  import type { PanelId } from '../../types';
  import PanelTools from '../PanelTools.svelte';

  interface Props {
    id: PanelId;
    idx: number;
    onmove: (id: PanelId, dir: number) => void;
    onremove: (id: PanelId) => void;
  }

  let { id, idx, onmove, onremove }: Props = $props();
</script>

<div class="panel__head">
  <div>
    <h2 class="panel__title">Recent activity</h2>
    <p class="panel__sub">Latest updates</p>
  </div>
  <PanelTools {id} {idx} {onmove} {onremove} />
</div>

<div class="row-list">
  {#each DEMO_ACTIVITY as a (`${a.repo}:${a.time}:${a.text}`)}
    <div class="list-item">
      <div>
        <div>{a.text}</div>
        <div class="list-sub mono">{a.repo}</div>
      </div>
      <span class="list-sub mono">{a.time}</span>
    </div>
  {/each}
</div>
