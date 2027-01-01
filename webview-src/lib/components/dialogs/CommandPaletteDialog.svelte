<script lang="ts">
  import { Search, X } from '@lucide/svelte';
  import { store } from '../../store.svelte';

  interface PaletteCommand {
    id: string;
    label: string;
    group: string;
    run: () => void;
  }

  let dialogEl = $state<HTMLDialogElement | null>(null);
  let inputEl = $state<HTMLInputElement | null>(null);
  let listEl = $state<HTMLDivElement | null>(null);
  let query = $state('');

  const commands = $derived<PaletteCommand[]>([
    { id: 'layout:add-panel', label: 'Add panel…', group: 'layout', run: () => store.openLibrary() },
    {
      id: 'layout:customize',
      label: store.customizing ? 'Finish customizing' : 'Customize panel order',
      group: 'layout',
      run: () => store.toggleCustomize(),
    },
    {
      id: 'style:colored-cards',
      label: `Toggle colored cards (${store.coloredCards ? 'on' : 'off'})`,
      group: 'style',
      run: () => store.toggleColoredCards(),
    },
    {
      id: 'style:hue-bg',
      label: `Toggle hue background (${store.hueBg ? 'on' : 'off'})`,
      group: 'style',
      run: () => store.toggleHue(),
    },
    {
      id: 'style:project-icons',
      label: `Toggle project icons (${store.showIcons ? 'on' : 'off'})`,
      group: 'style',
      run: () => store.toggleIcons(),
    },
    {
      id: 'layout:projects-view',
      label: `Projects view: ${store.projectsView === 'cards' ? 'List' : 'Cards'}`,
      group: 'layout',
      run: () => store.setProjectsView(store.projectsView === 'cards' ? 'list' : 'cards'),
    },
    { id: 'theme:split', label: 'Theme: Split Editorial', group: 'theme', run: () => store.applyTheme('split') },
    { id: 'theme:obsidian', label: 'Theme: Obsidian Mono', group: 'theme', run: () => store.applyTheme('obsidian') },
    { id: 'theme:paper', label: 'Theme: Paper Light', group: 'theme', run: () => store.applyTheme('paper') },
    { id: 'theme:forest', label: 'Theme: Forest Slate', group: 'theme', run: () => store.applyTheme('forest') },
    { id: 'theme:sunset', label: 'Theme: Warm Ember', group: 'theme', run: () => store.applyTheme('sunset') },
    { id: 'projects:add', label: 'Add project…', group: 'projects', run: () => store.openProjectDialog(null) },
    { id: 'projects:sync', label: 'Rescan local repos and commits', group: 'projects', run: () => store.refreshDiscovery() },
    { id: 'vscode:palette', label: 'VS Code Command Palette', group: 'vscode', run: () => store.sendAction('openCommandPalette') },
    { id: 'vscode:settings', label: 'Open Meridian Settings', group: 'vscode', run: () => store.sendAction('openSettings') },
    ...store.sortedProjects.map((p) => ({
      id: `project:${p.id}`,
      label: `Open ${p.name}`,
      group: p.pinned ? `pinned · ${p.branch || 'project'}` : p.branch || 'project',
      run: () => store.openProject(p),
    })),
  ]);

  const filteredCommands = $derived.by(() => {
    const term = query.trim().toLowerCase();
    if (!term) return commands;
    return commands.filter(
      (c) => c.label.toLowerCase().includes(term) || c.group.toLowerCase().includes(term)
    );
  });

  $effect(() => {
    if (!dialogEl) return;
    if (store.paletteOpen && !dialogEl.open) {
      query = '';
      dialogEl.showModal();
      inputEl?.focus();
    } else if (!store.paletteOpen && dialogEl.open) {
      dialogEl.close();
    }
  });

  function closeDialog() {
    store.paletteOpen = false;
  }

  function clearQuery() {
    query = '';
    inputEl?.focus();
  }

  function runCommand(cmd: PaletteCommand | undefined) {
    closeDialog();
    cmd?.run();
  }

  function handleBackdropClick(e: MouseEvent) {
    if (!dialogEl || e.target !== dialogEl) return;
    const r = dialogEl.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) closeDialog();
  }

  function handleInputKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && filteredCommands[0]) {
      e.preventDefault();
      runCommand(filteredCommands[0]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      listEl?.querySelector<HTMLButtonElement>('.palette-item')?.focus();
    }
  }

  function handleListKeydown(e: KeyboardEvent) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...(listEl?.querySelectorAll<HTMLButtonElement>('.palette-item') || [])];
    const idx = items.indexOf(document.activeElement as HTMLButtonElement);
    if (idx < 0) return;
    e.preventDefault();
    if (e.key === 'ArrowUp' && idx === 0) {
      inputEl?.focus();
    } else {
      items[Math.min(items.length - 1, Math.max(0, idx + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus();
    }
  }
</script>

<dialog
  bind:this={dialogEl}
  class="dialog"
  id="commandDialog"
  aria-label="Command palette"
  onclose={() => { store.paletteOpen = false; }}
  onclick={handleBackdropClick}
>
  <div class="dialog__search">
    <Search size={15} strokeWidth={2} aria-hidden="true" />
    <input
      bind:this={inputEl}
      bind:value={query}
      type="text"
      id="paletteInput"
      placeholder="Search commands, projects, themes, or panels…"
      autocomplete="off"
      onkeydown={handleInputKeydown}
    />
    {#if query}
      <button
        type="button"
        class="dialog__clear"
        aria-label="Clear search"
        title="Clear search"
        onclick={clearQuery}
      >
        <X size={13} strokeWidth={2} aria-hidden="true" />
      </button>
    {/if}
    <button type="button" class="esc" onclick={closeDialog}>Esc</button>
  </div>

  <div
    bind:this={listEl}
    class="palette-list"
    id="paletteList"
    role="listbox"
    tabindex="-1"
    onkeydown={handleListKeydown}
  >
    {#each filteredCommands as cmd (cmd.id)}
      <button
        type="button"
        class="palette-item"
        onclick={() => runCommand(cmd)}
      >
        <span>{cmd.label}</span>
        <span class="palette-group">{cmd.group}</span>
      </button>
    {:else}
      <div class="palette-empty">No commands match “{query.trim()}”.</div>
    {/each}
  </div>
</dialog>
