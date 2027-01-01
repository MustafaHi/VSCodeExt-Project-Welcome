<script lang="ts">
  import { GH } from '../../data';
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

  const DEFAULT_READOUT = 'Hover a cell to inspect date';
  let hoverText = $state(DEFAULT_READOUT);

  function handlePointerOver(e: PointerEvent) {
    const target = e.target as HTMLElement | null;
    const cell = target?.closest('.gh-cell[title]') as HTMLElement | null;
    if (cell) hoverText = cell.title;
  }

  function handlePointerOut(e: PointerEvent) {
    const target = e.target as HTMLElement | null;
    const related = e.relatedTarget as HTMLElement | null;
    const cell = target?.closest('.gh-cell[title]');
    if (cell && (!related || !related.closest('.gh-cell[title]'))) {
      hoverText = DEFAULT_READOUT;
    }
  }
</script>

<div class="panel__head">
  <div>
    <h2 class="panel__title">GitHub contributions</h2>
    <p class="panel__sub">@{store.githubUsername || 'alex-dev'} · past 26 weeks</p>
  </div>
  <div style="display:flex;align-items:center;gap:6px;">
    <span class="pill pill--ok tab-num">14d streak</span>
    <PanelTools {id} {idx} {onmove} {onremove} />
  </div>
</div>

<div class="gh-stats">
  <span><strong class="tab-num">{GH.total}</strong> contributions</span>
  <span><strong class="tab-num">32</strong> PRs merged</span>
  <span><strong class="tab-num">9</strong> active repos</span>
</div>

<div class="gh-months" aria-hidden="true">
  <span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span><span>Dec</span>
</div>

<div
  class="gh-grid"
  role="img"
  aria-label="GitHub contribution heatmap"
  onpointerover={handlePointerOver}
  onpointerout={handlePointerOut}
>
  {#each GH.weeks as wk (wk[0].date)}
    <div class="gh-col">
      {#each wk as d (d.date)}
        <span
          class="gh-cell"
          data-level={d.level}
          title={`${d.count} contributions · ${d.date}`}
        ></span>
      {/each}
    </div>
  {/each}
</div>

<div class="gh-foot">
  <span class="mono">{hoverText}</span>
  <span class="gh-legend">
    Less
    <span class="gh-cell" data-level="0"></span>
    <span class="gh-cell" data-level="1"></span>
    <span class="gh-cell" data-level="2"></span>
    <span class="gh-cell" data-level="3"></span>
    <span class="gh-cell" data-level="4"></span>
    More
  </span>
</div>
