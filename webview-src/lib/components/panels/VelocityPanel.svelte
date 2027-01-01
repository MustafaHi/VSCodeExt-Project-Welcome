<script lang="ts">
  import { VELOCITY } from '../../data';
  import type { PanelId } from '../../types';
  import PanelTools from '../PanelTools.svelte';

  interface Props {
    id: PanelId;
    idx: number;
    onmove: (id: PanelId, dir: number) => void;
    onremove: (id: PanelId) => void;
  }

  let { id, idx, onmove, onremove }: Props = $props();

  const DEFAULT_LABEL = 'W52 · 42 pts (+24%)';
  const maxPts = Math.max(...VELOCITY.map((v) => v.pts));
  let hoverLabel = $state(DEFAULT_LABEL);

  function handlePointerOver(e: PointerEvent) {
    const target = e.target as HTMLElement | null;
    const col = target?.closest('.vel-col[data-vel]') as HTMLElement | null;
    if (col?.dataset.vel) hoverLabel = col.dataset.vel;
  }

  function handlePointerOut(e: PointerEvent) {
    const target = e.target as HTMLElement | null;
    const related = e.relatedTarget as HTMLElement | null;
    const col = target?.closest('.vel-col[data-vel]');
    if (col && (!related || !related.closest('.vel-col[data-vel]'))) {
      hoverLabel = DEFAULT_LABEL;
    }
  }
</script>

<div class="panel__head">
  <div>
    <h2 class="panel__title">Weekly velocity</h2>
    <p class="panel__sub mono">{hoverLabel}</p>
  </div>
  <PanelTools {id} {idx} {onmove} {onremove} />
</div>

<div class="vel-wrap">
  <div
    class="vel-bars"
    role="img"
    aria-label="Weekly velocity bar chart"
    onpointerover={handlePointerOver}
    onpointerout={handlePointerOut}
  >
    {#each VELOCITY as v, i (v.w)}
      {const h = $derived(Math.max(18, Math.round((v.pts / maxPts) * 100)))}
      <div
        class={['vel-col', i === VELOCITY.length - 1 && 'is-now']}
        data-vel={`${v.w} · ${v.pts} pts`}
        title={`${v.w}: ${v.pts} pts`}
      >
        <div class="vel-bar" style={`height:${h}%`}></div>
      </div>
    {/each}
  </div>
</div>

<div class="vel-axis">
  <span>W41</span><span>W45</span><span>W49</span><span>W52</span>
</div>
