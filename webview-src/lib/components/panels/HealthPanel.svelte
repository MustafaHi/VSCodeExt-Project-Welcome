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

  const pct = $derived(Math.min(100, store.sprintPct));
</script>

<div class="panel__head">
  <div>
    <h2 class="panel__title">Sprint summary</h2>
    <p class="panel__sub">Week 52</p>
  </div>
  <PanelTools {id} {idx} {onmove} {onremove} />
</div>

<div class="kpi-top-row">
  <div class="kpi-value tab-num">{pct}%</div>
  <span class="pill tab-num">{store.completedTasksCount}/{store.allTasks.length} tasks</span>
</div>

<div class="kpi-track"><span style={`width:${pct}%`}></span></div>

<div class="kpi-grid">
  <div class="kpi-box"><strong class="tab-num">{store.openTasksCount}</strong>open tasks</div>
  <div class="kpi-box"><strong class="tab-num">{store.completedTasksCount}</strong>completed</div>
</div>
