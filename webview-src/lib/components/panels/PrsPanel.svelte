<script lang="ts">
  import { DEMO_PRS } from '../../data';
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
    <h2 class="panel__title">Pull requests</h2>
    <p class="panel__sub">{DEMO_PRS.length} open</p>
  </div>
  <PanelTools {id} {idx} {onmove} {onremove} />
</div>

<div class="row-list">
  {#each DEMO_PRS as pr (pr.id)}
    <div class="list-item">
      <div style="min-width:0;">
        <div style="font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{pr.title}</div>
        <div class="list-sub mono">{pr.id} · {pr.repo} · {pr.meta}</div>
      </div>
      <span class={['pill', pr.pill]}>{pr.state}</span>
    </div>
  {/each}
</div>
