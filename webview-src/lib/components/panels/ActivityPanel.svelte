<script lang="ts">
  import { RefreshCw } from '@lucide/svelte';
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
</script>

<div class="panel__head">
  <div>
    <h2 class="panel__title">Local git activity</h2>
    <p class="panel__sub">
      {store.recentCommits.length > 0
        ? `Latest ${store.recentCommits.length} commits from local reflogs`
        : 'Recent commits from your tracked repos'}
    </p>
  </div>
  <div style="display:flex;align-items:center;gap:6px;">
    <button
      type="button"
      class="icon-ctrl"
      title="Rescan local repos and commits"
      aria-label="Rescan local repos and commits"
      onclick={() => store.refreshDiscovery()}
    >
      <RefreshCw size={12} strokeWidth={2} aria-hidden="true" />
    </button>
    <PanelTools {id} {idx} {onmove} {onremove} />
  </div>
</div>

<div class="row-list">
  {#each store.recentCommits as c (`${c.repo}:${c.hash}:${c.timestamp}`)}
    <div class="list-item">
      <div style="min-width:0;">
        <div style="font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
          {c.message}
        </div>
        <div class="list-sub mono">{c.repo} · {c.hash}</div>
      </div>
      <span class="list-sub mono">{c.timeAgo}</span>
    </div>
  {:else}
    <p class="panel__sub" style="padding:12px 0;">
      No local commits found yet. Open or link a Git repository to see recent activity here.
    </p>
  {/each}
</div>
