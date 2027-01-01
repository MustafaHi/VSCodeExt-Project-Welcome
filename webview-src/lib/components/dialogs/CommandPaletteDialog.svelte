<script>
  import { store } from '../../store.svelte.js';

  let dialogEl = $state(null);
  let inputEl = $state(null);
  let listEl = $state(null);
  let query = $state('');

  const commands = $derived([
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
    { id: 'theme:skillway', label: 'Theme: Skillway', group: 'theme', run: () => store.applyTheme('skillway') },
    { id: 'theme:graphite', label: 'Theme: Graphite', group: 'theme', run: () => store.applyTheme('graphite') },
    { id: 'theme:daylight', label: 'Theme: Daylight', group: 'theme', run: () => store.applyTheme('daylight') },
    { id: 'theme:nord', label: 'Theme: Nord', group: 'theme', run: () => store.applyTheme('nord') },
    { id: 'projects:add', label: 'Add project…', group: 'projects', run: () => store.openProjectDialog(null) },
    { id: 'vscode:palette', label: 'VS Code Command Palette', group: 'vscode', run: () => store.sendAction('openCommandPalette') },
    { id: 'vscode:settings', label: 'Open Meridian Settings', group: 'vscode', run: () => store.sendAction('openSettings') },
    ...store.projects.map((p) => ({
      id: `project:${p.id}`,
      label: `Select ${p.name}`,
      group: p.branch || 'project',
      run: () => store.selectProject(p.id),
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

  function runCommand(cmd) {
    closeDialog();
    cmd?.run();
  }

  function handleBackdropClick(e) {
    if (e.target !== dialogEl) return;
    const r = dialogEl.getBoundingClientRect();
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside) closeDialog();
  }

  function handleInputKeydown(e) {
    if (e.key === 'Enter' && filteredCommands[0]) {
      e.preventDefault();
      runCommand(filteredCommands[0]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      listEl?.querySelector('.palette-item')?.focus();
    }
  }

  function handleListKeydown(e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const items = [...(listEl?.querySelectorAll('.palette-item') || [])];
    const idx = items.indexOf(document.activeElement);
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
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <circle cx="11" cy="11" r="7" /><line x1="20" y1="20" x2="16.2" y2="16.2" />
    </svg>
    <input
      bind:this={inputEl}
      bind:value={query}
      type="text"
      id="paletteInput"
      placeholder="Search commands, projects, themes, or panels…"
      autocomplete="off"
      onkeydown={handleInputKeydown}
    />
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
    {/each}
  </div>
</dialog>
