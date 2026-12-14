/**
 * Main Menu UI renderer & interaction controller.
 */
(function () {
  const {
    MIN_PLAYERS,
    MAX_PLAYERS,
    PLAYER_COLORS,
    WORLD_SIZES,
    GAME_MODES,
    AI_DIFFICULTIES,
    MAP_TYPES,
    SOCIETIES,
    BUILDINGS,
    UNIT_TYPES,
  } = window.AOE_DATA;

  const store = window.AOE_STATE;
  const I18N = window.AOE_I18N;
  const t = (k, v) => (I18N ? I18N.t(k, v) : k);

  // DOM References
  const elHeaderSummary = document.getElementById('header-summary');
  const elCountSelector = document.getElementById('player-count-selector');
  const elPlayerRoster = document.getElementById('player-roster');
  const elSocietiesGrid = document.getElementById('societies-grid');
  const elSocietyTarget = document.getElementById('society-picker-target');
  const elWorldSize = document.getElementById('world-size-selector');
  const elAiDifficulty = document.getElementById('ai-difficulty-selector');
  const elMapType = document.getElementById('map-type-selector');
  const elLaunchMeta = document.getElementById('launch-meta');

  // Game Mode Selection Button & Picker Modal DOM
  const btnSelectGameMode = document.getElementById('btn-select-gamemode');
  const elGameModeBtnIcon = document.getElementById('gamemode-btn-icon');
  const elGameModeBtnName = document.getElementById('gamemode-btn-name');
  const elGameModeBtnDesc = document.getElementById('gamemode-btn-desc');
  const btnLobbySelectGameMode = document.getElementById('btn-lobby-select-gamemode');
  const elLobbyGameModeBtnIcon = document.getElementById('lobby-gamemode-btn-icon');
  const elLobbyGameModeBtnName = document.getElementById('lobby-gamemode-btn-name');
  const elLobbyGameModeBtnDesc = document.getElementById('lobby-gamemode-btn-desc');
  const elLobbyGameModeBtnCta = document.getElementById('lobby-gamemode-btn-cta');
  const elGameModeModal = document.getElementById('gamemode-modal');
  const elGameModeCardsGrid = document.getElementById('gamemode-cards-grid');
  const elGameModeModalHint = document.getElementById('gamemode-modal-hint');
  const btnCloseGameMode = document.getElementById('btn-close-gamemode');
  const btnCloseGameModeFooter = document.getElementById('btn-close-gamemode-footer');
  let gameModeModalContext = 'menu'; // 'menu' | 'lobby'

  const btnRandomizeAi = document.getElementById('btn-randomize-ai');
  const btnPickRandomSociety = document.getElementById('btn-pick-random-society');
  const btnReset = document.getElementById('btn-reset');
  const btnStartGame = document.getElementById('btn-start-game');
  const btnCreateLobby = document.getElementById('btn-create-lobby');
  const btnEnterCode = document.getElementById('btn-enter-code');
  const chkTeamMode = document.getElementById('chk-team-mode');
  const chkLobbyTeamMode = document.getElementById('chk-lobby-team-mode');
  const elLobbyTeamModeWrap = document.getElementById('lobby-team-mode-wrap');

  // Multiplayer Enter Code Modal DOM
  const elJoinModal = document.getElementById('join-modal');
  const elJoinPlayerName = document.getElementById('join-player-name');
  const elJoinCodeInput = document.getElementById('join-code-input');
  const elJoinError = document.getElementById('join-error');
  const btnJoinCancel = document.getElementById('btn-join-cancel');
  const btnJoinSubmit = document.getElementById('btn-join-submit');

  // Multiplayer Lobby Screen DOM
  const elMenuScreen = document.getElementById('menu-screen');
  const elLobbyScreen = document.getElementById('lobby-screen');
  const elLobbyCodeDisplay = document.getElementById('lobby-code-display');
  const elLobbySubtitle = document.getElementById('lobby-subtitle');
  const elLobbyPlayerBadge = document.getElementById('lobby-player-badge');
  const elLobbyRosterHint = document.getElementById('lobby-roster-hint');
  const elLobbyPlayerRoster = document.getElementById('lobby-player-roster');
  const elLobbySocietiesGrid = document.getElementById('lobby-societies-grid');
  const elLobbySocietyTarget = document.getElementById('lobby-society-target');
  const btnLobbyRandomSociety = document.getElementById('btn-lobby-random-society');
  const btnLobbyRandomizeAi = document.getElementById('btn-lobby-randomize-ai');
  const elLobbyCountSelector = document.getElementById('lobby-count-selector');
  const chkLobbyFillAi = document.getElementById('chk-lobby-fill-ai');
  const elLobbyFillAiWrap = document.getElementById('lobby-fill-ai-wrap');
  const elLobbySettingsRole = document.getElementById('lobby-settings-role');
  const elLobbyWorldSize = document.getElementById('lobby-world-size');
  const elLobbyAiDifficulty = document.getElementById('lobby-ai-difficulty');
  const elLobbyMapType = document.getElementById('lobby-map-type');
  const elLobbyLaunchMeta = document.getElementById('lobby-launch-meta');
  const btnLobbyStart = document.getElementById('btn-lobby-start');
  const btnLobbyReady = document.getElementById('btn-lobby-ready');
  const elLobbyWaitingPill = document.getElementById('lobby-waiting-pill');
  const btnScanHosts = document.getElementById('btn-scan-hosts');
  const elHostDiscoveryList = document.getElementById('host-discovery-list');
  const btnCopyCode = document.getElementById('btn-copy-code');
  const btnCopyLink = document.getElementById('btn-copy-link');
  const btnLeaveLobby = document.getElementById('btn-leave-lobby');

  let lobbySelectedSlot = 1;
  let currentLobbyState = null;

  // Rules & Perks Modal DOM
  const btnOpenRules = document.getElementById('btn-open-rules');
  const elRulesModal = document.getElementById('rules-modal');
  const btnCloseRules = document.getElementById('btn-close-rules');
  const btnCloseRulesFooter = document.getElementById('btn-close-rules-footer');
  const elRulesTabs = document.getElementById('rules-tabs');
  const elRulesBody = document.getElementById('rules-body');
  let activeRulesTab = 'gameplay';

  // Version Badge & Release Notes Modal DOM
  const elVersionPill = document.getElementById('app-version-pill');
  const btnOpenReleaseNotes = document.getElementById('btn-open-release-notes');
  const elReleaseModal = document.getElementById('release-notes-modal');
  const btnCloseRelease = document.getElementById('btn-close-release-notes');
  const btnCloseReleaseFooter = document.getElementById('btn-close-release-notes-footer');
  const elReleaseBody = document.getElementById('release-notes-body');
  const elReleaseCurrentVer = document.getElementById('release-current-ver');
  const APP_VERSION = window.AOE_DATA.APP_VERSION || 'v2.2.0';
  if (elVersionPill) elVersionPill.textContent = APP_VERSION;

  function getLabel(list, id) {
    const item = list.find((x) => x.id === id);
    return item ? item.label || item.name : id;
  }

  function normalizeGameMode(id) {
    return id === 'deathmatch' ? 'deathmatch' : id === 'revolution' ? 'revolution' : 'classic';
  }

  function getGameModeIcon(id) {
    return id === 'deathmatch' ? '⚔️' : id === 'revolution' ? '👑' : '🏰';
  }

  function renderHeaderSummary(state) {
    const modeId = normalizeGameMode(state.gameMode);
    const modeLabel = I18N && I18N.gameModeLabel ? I18N.gameModeLabel(modeId) : getLabel(GAME_MODES || [], modeId);
    const worldLabel = I18N ? I18N.worldSizeLabel(state.worldSize) : getLabel(WORLD_SIZES, state.worldSize);
    const diffLabel = I18N ? I18N.difficultyLabel(state.aiDifficulty) : getLabel(AI_DIFFICULTIES, state.aiDifficulty);
    const mapLabel = I18N ? I18N.mapTypeLabel(state.mapType) : getLabel(MAP_TYPES, state.mapType);
    const modeChipCls = modeId === 'deathmatch' ? ' mode-deathmatch' : modeId === 'revolution' ? ' mode-revolution' : '';
    const revSuffix = modeId === 'revolution' ? ` (1v${Math.max(1, state.playerCount - 1)})` : '';

    elHeaderSummary.innerHTML = `
      <span class="summary-chip${modeChipCls}">${escapeHtml(t('chip_gamemode'))} <strong>${escapeHtml(modeLabel)}${revSuffix}</strong></span>
      <span class="summary-chip">${escapeHtml(t('chip_players'))} <strong>${state.playerCount}</strong></span>
      <span class="summary-chip">${escapeHtml(t('chip_world'))} <strong>${escapeHtml(worldLabel)}</strong></span>
      <span class="summary-chip">${escapeHtml(t('chip_ai'))} <strong>${escapeHtml(diffLabel)}</strong></span>
      <span class="summary-chip">${escapeHtml(t('chip_map'))} <strong>${escapeHtml(mapLabel)}</strong></span>
      ${state.teamMode && modeId !== 'revolution' ? `<span class="summary-chip">${escapeHtml(t('chip_mode'))} <strong>${escapeHtml(t('chip_teams'))}</strong></span>` : ''}
    `;
  }

  function renderGameModeButton(modeId) {
    const id = normalizeGameMode(modeId);
    const isDm = id === 'deathmatch';
    const isRev = id === 'revolution';
    const label = I18N && I18N.gameModeLabel ? I18N.gameModeLabel(id) : (isDm ? 'Deathmatch' : isRev ? 'Revolution' : 'Classic');
    const desc = I18N && I18N.gameModeDesc ? I18N.gameModeDesc(id) : '';
    if (btnSelectGameMode) {
      btnSelectGameMode.classList.toggle('is-deathmatch', isDm);
      btnSelectGameMode.classList.toggle('is-revolution', isRev);
    }
    if (elGameModeBtnIcon) elGameModeBtnIcon.textContent = getGameModeIcon(id);
    if (elGameModeBtnName) elGameModeBtnName.textContent = label;
    if (elGameModeBtnDesc) elGameModeBtnDesc.textContent = desc;
  }

  function renderGameModeModal() {
    if (!elGameModeCardsGrid) return;
    const isLobby = gameModeModalContext === 'lobby' && currentLobbyState && !elLobbyScreen.classList.contains('hidden');
    const canEdit = !isLobby || (NET && NET.isHost());
    const activeMode = isLobby
      ? normalizeGameMode(currentLobbyState.gameMode)
      : normalizeGameMode(store.getState().gameMode);

    if (elGameModeModalHint) {
      elGameModeModalHint.textContent = canEdit ? t('codex_footer_hint') : t('host_controls');
    }

    const modes = GAME_MODES || [
      { id: 'classic', label: 'Classic', desc: '1 Base · 2 Villagers · 50 Food' },
      { id: 'deathmatch', label: 'Deathmatch', desc: '10 Huts · 10 Villagers · 1000W · 2000I · 1000F · 500G' },
      { id: 'revolution', label: 'Revolution', desc: '1 vs All · Boss: 300 Pop · ½ Build Time · N× Res · +20 Troop HP' },
    ];

    elGameModeCardsGrid.innerHTML = '';
    modes.forEach((mode) => {
      const isDm = mode.id === 'deathmatch';
      const isRev = mode.id === 'revolution';
      const isActive = activeMode === mode.id;
      const label = I18N && I18N.gameModeLabel ? I18N.gameModeLabel(mode.id) : mode.label;
      const tag = I18N && I18N.gameModeTag ? I18N.gameModeTag(mode.id) : (isDm ? 'Instant War' : isRev ? '1 vs All Boss' : 'Standard Start');
      const summary = I18N && I18N.gameModeSummary ? I18N.gameModeSummary(mode.id) : mode.desc;
      const specs = I18N && I18N.gameModeSpecs ? I18N.gameModeSpecs(mode.id) : [];

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `gamemode-card${isDm ? ' is-deathmatch' : ''}${isRev ? ' is-revolution' : ''}${isActive ? ' active' : ''}`;
      card.dataset.mode = mode.id;
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', String(isActive));
      card.disabled = !canEdit;
      card.innerHTML = `
        <div class="gamemode-card-head">
          <div class="gamemode-card-title-wrap">
            <span class="gamemode-card-icon" aria-hidden="true">${getGameModeIcon(mode.id)}</span>
            <div>
              <div class="gamemode-card-title">${escapeHtml(label)}</div>
              <div class="gamemode-card-tag">${escapeHtml(tag)}</div>
            </div>
          </div>
          ${isActive ? `<span class="gamemode-selected-pill">✓ ${escapeHtml(t('selected_badge'))}</span>` : ''}
        </div>
        <p class="gamemode-card-summary">${escapeHtml(summary)}</p>
        <div class="gamemode-specs-grid">
          ${specs.map((sp) => `<div class="gamemode-spec-pill">${sp}</div>`).join('')}
        </div>
      `;
      card.addEventListener('click', () => {
        if (!canEdit) return;
        if (isLobby) {
          if (NET && NET.isHost()) NET.updateSettings({ gameMode: mode.id });
        } else {
          store.setGameMode(mode.id);
        }
        closeGameModeModal();
      });
      elGameModeCardsGrid.appendChild(card);
    });
  }

  function openGameModeModal(context = 'menu') {
    if (!elGameModeModal) return;
    gameModeModalContext = context;
    renderGameModeModal();
    elGameModeModal.classList.remove('hidden');
  }

  function closeGameModeModal() {
    if (!elGameModeModal) return;
    elGameModeModal.classList.add('hidden');
  }

  function renderPlayerCount(state) {
    const isRev = state.gameMode === 'revolution';
    elCountSelector.innerHTML = '';
    for (let n = MIN_PLAYERS; n <= MAX_PLAYERS; n++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `count-btn${state.playerCount === n ? ' active' : ''}`;
      btn.textContent = String(n);
      btn.disabled = isRev && n < 2;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(state.playerCount === n));
      btn.setAttribute('aria-label', `${n} ${n === 1 ? 'player' : 'players'}`);
      btn.addEventListener('click', () => store.setPlayerCount(n));
      elCountSelector.appendChild(btn);
    }
  }

  function createRosterRow(slot) {
    const row = document.createElement('div');
    row.className = 'roster-row';
    row.dataset.slot = String(slot);
    row.addEventListener('click', () => store.setSelectedSlot(slot));

    // Slot #
    const slotNum = document.createElement('span');
    slotNum.className = 'slot-num';
    slotNum.textContent = `#${slot}`;

    // Color swatch (click to cycle color)
    const colorBtn = document.createElement('button');
    colorBtn.type = 'button';
    colorBtn.className = 'color-swatch-btn';
    colorBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const player = store.getState().players.find((p) => p.slot === slot);
      if (!player) return;
      const idx = PLAYER_COLORS.findIndex((c) => c.id === player.colorId);
      const nextColor = PLAYER_COLORS[(idx + 1) % PLAYER_COLORS.length];
      store.setPlayerColor(slot, nextColor.id);
    });

    // Editable Name (for both human player and AI opponents)
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'player-name-input';
    nameInput.maxLength = 24;
    nameInput.placeholder =
      slot === 1 ? t('placeholder_your_empire') : t('placeholder_opponent', { n: slot - 1 });
    nameInput.title = slot === 1 ? t('placeholder_your_empire') : t('placeholder_opponent', { n: slot - 1 });
    nameInput.setAttribute('aria-label', slot === 1 ? t('your_name') : t('placeholder_opponent', { n: slot - 1 }));
    nameInput.addEventListener('click', (e) => e.stopPropagation());
    nameInput.addEventListener('focus', () => {
      store.setSelectedSlot(slot);
    });
    nameInput.addEventListener('input', (e) => {
      store.setPlayerName(slot, e.target.value);
      const currentState = store.getState();
      if (currentState.selectedSlot === slot) {
        const slotPlayer = currentState.players.find((p) => p.slot === slot);
        const fallback =
          slot === 1
            ? t('player_n', { n: 1 })
            : slotPlayer && slotPlayer.societyId !== 'random'
            ? I18N.societyName(slotPlayer.societyId)
            : t('random');
        const display = e.target.value.trim() || fallback;
        elSocietyTarget.textContent = t('selecting_for', { name: display });
      }
      renderLaunchMeta(currentState);
    });

    // Role Badge
    const roleBadge = document.createElement('span');
    roleBadge.className = `role-badge ${slot === 1 ? 'human' : 'ai'}`;
    roleBadge.textContent = slot === 1 ? t('you') : t('ai');

    // Team Dropdown (shown when Team Mode is enabled)
    const teamSelect = document.createElement('select');
    teamSelect.className = 'team-select hidden';
    teamSelect.setAttribute('aria-label', `Team for slot ${slot}`);
    for (let tNum = 1; tNum <= 5; tNum++) {
      const opt = document.createElement('option');
      opt.value = String(tNum);
      opt.textContent = t('team_n', { n: tNum });
      teamSelect.appendChild(opt);
    }
    teamSelect.addEventListener('click', (e) => e.stopPropagation());
    teamSelect.addEventListener('focus', () => {
      store.setSelectedSlot(slot);
    });
    teamSelect.addEventListener('change', (e) => {
      store.setPlayerTeam(slot, Number(e.target.value));
    });

    // Revolution Role Toggle (shown when Game Mode is Revolution — designates the 1-vs-All Boss)
    const revRoleBtn = document.createElement('button');
    revRoleBtn.type = 'button';
    revRoleBtn.className = 'rev-role-btn hidden';
    revRoleBtn.dataset.slot = String(slot);
    revRoleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      store.setRevolutionBossSlot(slot);
    });

    // Society Dropdown
    const select = document.createElement('select');
    select.className = 'society-select';
    select.setAttribute('aria-label', `Clan or society for slot ${slot}`);

    const randomOpt = document.createElement('option');
    randomOpt.value = 'random';
    randomOpt.textContent = t('random');
    select.appendChild(randomOpt);

    SOCIETIES.forEach((soc) => {
      const opt = document.createElement('option');
      opt.value = soc.id;
      opt.textContent = I18N ? I18N.societyName(soc.id) : soc.name;
      select.appendChild(opt);
    });

    select.addEventListener('click', (e) => e.stopPropagation());
    select.addEventListener('focus', () => {
      store.setSelectedSlot(slot);
    });
    select.addEventListener('change', (e) => {
      store.setPlayerSociety(slot, e.target.value);
    });

    row.append(slotNum, colorBtn, nameInput, roleBadge, teamSelect, revRoleBtn, select);
    return row;
  }

  function renderPlayerRoster(state) {
    const isRev = state.gameMode === 'revolution';
    const bossSlot = Math.max(1, Math.min(state.playerCount, state.revolutionBossSlot || 1));
    const enemiesCount = Math.max(1, state.playerCount - 1);
    if (chkTeamMode) {
      chkTeamMode.checked = isRev ? true : Boolean(state.teamMode);
      chkTeamMode.disabled = isRev;
    }
    const activePlayers = state.players.slice(0, state.playerCount);

    // Add missing rows up to playerCount
    while (elPlayerRoster.children.length < activePlayers.length) {
      const nextSlot = elPlayerRoster.children.length + 1;
      elPlayerRoster.appendChild(createRosterRow(nextSlot));
    }

    // Remove excess rows when playerCount shrinks
    while (elPlayerRoster.children.length > activePlayers.length) {
      elPlayerRoster.removeChild(elPlayerRoster.lastElementChild);
    }

    // Patch existing rows in place so focused inputs and open dropdowns stay intact
    activePlayers.forEach((player, idx) => {
      const row = elPlayerRoster.children[idx];
      const colorObj = PLAYER_COLORS.find((c) => c.id === player.colorId) || PLAYER_COLORS[0];
      const isSelected = state.selectedSlot === player.slot;
      const isBoss = isRev && player.slot === bossSlot;

      row.classList.toggle('selected', isSelected);
      row.classList.toggle('has-teams', Boolean(state.teamMode) || isRev);
      row.classList.toggle('rev-boss-row', isBoss);

      const colorBtn = row.querySelector('.color-swatch-btn');
      const colorLabel = I18N ? I18N.colorName(colorObj.id) : colorObj.name;
      colorBtn.style.backgroundColor = colorObj.hex;
      colorBtn.title = t('banner_color_tip', { color: colorLabel });
      colorBtn.setAttribute('aria-label', colorLabel);

      const nameInput = row.querySelector('.player-name-input');
      nameInput.placeholder =
        player.slot === 1 ? t('placeholder_your_empire') : t('placeholder_opponent', { n: player.slot - 1 });
      if (document.activeElement !== nameInput && nameInput.value !== player.name) {
        nameInput.value = player.name;
      }

      const roleBadge = row.querySelector('.role-badge');
      if (roleBadge) roleBadge.textContent = player.slot === 1 ? t('you') : t('ai');

      const teamSelect = row.querySelector('.team-select');
      if (teamSelect) {
        teamSelect.classList.toggle('hidden', isRev || !state.teamMode);
        Array.from(teamSelect.options).forEach((opt) => {
          opt.textContent = t('team_n', { n: opt.value });
        });
        const tVal = String(player.team || 1);
        if (teamSelect.value !== tVal) {
          teamSelect.value = tVal;
        }
      }

      const revRoleBtn = row.querySelector('.rev-role-btn');
      if (revRoleBtn) {
        revRoleBtn.classList.toggle('hidden', !isRev);
        revRoleBtn.classList.toggle('is-boss', isBoss);
        revRoleBtn.textContent = isBoss ? `👑 ${t('rev_boss_pill')}` : `⚔️ ${t('rev_rebel_pill')}`;
        revRoleBtn.title = isBoss
          ? t('rev_boss_tip', { n: enemiesCount })
          : t('rev_rebel_tip');
      }

      const select = row.querySelector('.society-select');
      if (select) {
        Array.from(select.options).forEach((opt) => {
          opt.textContent = opt.value === 'random' ? t('random') : I18N.societyName(opt.value);
        });
        if (select.value !== player.societyId) {
          select.value = player.societyId;
        }
      }
    });
  }

  function renderSocietiesGrid(state) {
    const currentSlot = state.players.find((p) => p.slot === state.selectedSlot) || state.players[0];
    elSocietyTarget.textContent = t('selecting_for', {
      name: currentSlot.name || t('player_n', { n: currentSlot.slot }),
    });
    btnPickRandomSociety.classList.toggle('active', currentSlot.societyId === 'random');

    elSocietiesGrid.innerHTML = '';

    SOCIETIES.forEach((soc) => {
      const isActive = currentSlot.societyId === soc.id;
      const socName = I18N ? I18N.societyName(soc.id) : soc.name;
      const socPerk = I18N ? I18N.societyPerk(soc.id) : soc.perk || soc.region;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `society-card${isActive ? ' active' : ''}`;
      card.setAttribute('role', 'option');
      card.setAttribute('aria-selected', String(isActive));
      card.title = socPerk;
      card.innerHTML = `
        <div class="society-emblem">${soc.emblem}</div>
        <div class="society-name">${escapeHtml(socName)}</div>
        <div class="society-region">${escapeHtml(socPerk)}</div>
      `;
      card.addEventListener('click', () => {
        store.setPlayerSociety(state.selectedSlot, soc.id);
      });
      elSocietiesGrid.appendChild(card);
    });
  }

  function renderWorldSizes(state) {
    elWorldSize.innerHTML = '';
    WORLD_SIZES.forEach((size) => {
      const isActive = state.worldSize === size.id;
      const cells = size.gridBars * size.gridBars;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `option-card${isActive ? ' active' : ''}`;
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', String(isActive));

      const gridStyle = `grid-template-columns: repeat(${size.gridBars}, 1fr);`;
      card.innerHTML = `
        <div class="size-icon" style="${gridStyle}" aria-hidden="true">
          ${'<span></span>'.repeat(cells)}
        </div>
        <div class="option-label">${escapeHtml(I18N ? I18N.worldSizeLabel(size.id) : size.label)}</div>
        <div class="option-desc">${escapeHtml(I18N ? I18N.worldSizeDesc(size.id) : size.desc)}</div>
      `;
      card.addEventListener('click', () => store.setWorldSize(size.id));
      elWorldSize.appendChild(card);
    });
  }

  function renderAiDifficulty(state) {
    elAiDifficulty.innerHTML = '';
    AI_DIFFICULTIES.forEach((diff) => {
      const isActive = state.aiDifficulty === diff.id;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `option-card${isActive ? ' active' : ''}`;
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', String(isActive));
      card.innerHTML = `
        <div class="diff-bars" aria-hidden="true">
          <span class="diff-bar b1${diff.tier >= 1 ? ' filled' : ''}"></span>
          <span class="diff-bar b2${diff.tier >= 2 ? ' filled' : ''}"></span>
          <span class="diff-bar b3${diff.tier >= 3 ? ' filled' : ''}"></span>
        </div>
        <div class="option-label">${escapeHtml(I18N ? I18N.difficultyLabel(diff.id) : diff.label)}</div>
        <div class="option-desc">${escapeHtml(I18N ? I18N.difficultyDesc(diff.id) : diff.desc)}</div>
      `;
      card.addEventListener('click', () => store.setAiDifficulty(diff.id));
      elAiDifficulty.appendChild(card);
    });
  }

  function renderMapTypes(state) {
    elMapType.innerHTML = '';
    MAP_TYPES.forEach((map) => {
      const isActive = state.mapType === map.id;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `map-card${isActive ? ' active' : ''}`;
      card.setAttribute('role', 'radio');
      card.setAttribute('aria-checked', String(isActive));
      card.innerHTML = `
        <div class="map-preview">${map.svg}</div>
        <div class="map-info">
          <div class="map-label">${escapeHtml(I18N ? I18N.mapTypeLabel(map.id) : map.label)}</div>
          <div class="map-desc">${escapeHtml(I18N ? I18N.mapTypeDesc(map.id) : map.desc)}</div>
        </div>
      `;
      card.addEventListener('click', () => store.setMapType(map.id));
      elMapType.appendChild(card);
    });
  }

  function renderLaunchMeta(state) {
    const p1 = state.players[0];
    const p1Name = escapeHtml((p1.name || '').trim() || t('player_n', { n: 1 }));
    const p1Soc = p1.societyId === 'random' ? t('random') : I18N.societyName(p1.societyId);
    const mapLabel = I18N.mapTypeLabel(state.mapType);
    const sizeLabel = I18N.worldSizeLabel(state.worldSize);
    const diffLabel = I18N.difficultyLabel(state.aiDifficulty);
    const aiCount = state.playerCount - 1;
    const aiText = aiCount === 0 ? t('solo_exploration') : t('ai_count_label', { n: aiCount, diff: diffLabel });
    const modeId = normalizeGameMode(state.gameMode);
    let gameModeBadge = '';
    if (modeId === 'deathmatch') {
      gameModeBadge = ` · <strong>${escapeHtml(I18N && I18N.gameModeLabel ? I18N.gameModeLabel('deathmatch') : 'Deathmatch')}</strong>`;
    } else if (modeId === 'revolution') {
      const bossSlot = Math.max(1, Math.min(state.playerCount, state.revolutionBossSlot || 1));
      const bossP = state.players.find((x) => x.slot === bossSlot) || p1;
      const bossNm = escapeHtml((bossP.name || '').trim() || t('player_n', { n: bossSlot }));
      const foes = Math.max(1, state.playerCount - 1);
      gameModeBadge = ` · <strong>👑 ${escapeHtml(I18N && I18N.gameModeLabel ? I18N.gameModeLabel('revolution') : 'Revolution')} (1v${foes} · ${bossNm})</strong>`;
    }
    const modeNote = `${gameModeBadge}${state.teamMode && modeId !== 'revolution' ? t('mode_team_suffix') : ''}`;

    elLaunchMeta.innerHTML = t('launch_summary', {
      name: p1Name,
      soc: escapeHtml(p1Soc),
      size: escapeHtml(sizeLabel),
      map: escapeHtml(mapLabel),
      ai: escapeHtml(aiText),
      mode: modeNote,
    });
  }

  function renderAll(state) {
    renderHeaderSummary(state);
    renderGameModeButton(state.gameMode);
    renderPlayerCount(state);
    renderPlayerRoster(state);
    renderSocietiesGrid(state);
    renderWorldSizes(state);
    renderAiDifficulty(state);
    renderMapTypes(state);
    renderLaunchMeta(state);
    if (elGameModeModal && !elGameModeModal.classList.contains('hidden') && gameModeModalContext === 'menu') {
      renderGameModeModal();
    }
  }

  function startMatch() {
    const config = store.getMatchConfig();
    window.AOE_LAST_MATCH_CONFIG = config;
    window.AOE_MAP_VIEW.open(config, { mode: 'single', mySlot: 1 });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // --- Rules & Perks Codex Modal ---
  const CLAN_DETAILED_PERKS = {
    china: [
      '<strong>2× Farm Food:</strong> Each Farm produces <strong>10 Food / 20s</strong> (30 Food / min) instead of 5 Food / 20s.',
      '<strong>2× Mine Iron:</strong> Each Mine generates <strong>2 Iron / sec</strong> instead of 1 (120 Iron / min per miner).',
    ],
    france: [
      '<strong>Special Unit — Armored Knight:</strong> Trained at any <strong>Horse Field</strong> (villager popup offers both <em>Train Cavalry</em> and <em>Train Knight</em>).',
      '<strong>Stats:</strong> <strong>250 HP</strong>, <strong>24 Dmg</strong>, speed between Melee &amp; Cavalry, <strong>2 Pop</strong>, <strong>20s</strong> train time, <strong>20 Iron</strong> to train, <strong>+15 extra Iron/min</strong> upkeep (<strong>25 Iron/min</strong> total).',
      '<strong>Look:</strong> Cavalry horse &amp; knight clad in steel armor.',
    ],
    england: [
      '<strong>Water Mobility:</strong> English villagers and military troops suffer <strong>no movement slowdown</strong> when crossing rivers, swamps, or marshes.',
    ],
    india: [
      '<strong>Larger Huts:</strong> Each Hut supports <strong>+7 Population</strong> instead of +5.',
      '<strong>Higher Max Cap:</strong> Total population cap is <strong>170</strong> instead of the standard 150.',
    ],
    egypt: [
      '<strong>Undead Mummy Mode:</strong> Whenever an Egyptian military troop dies in battle, it turns into an <strong>Undead Mummy</strong> and stays alive fighting for an extra <strong>2 seconds</strong> before falling.',
    ],
    rome: [
      '<strong>Special Building — Cart Grounds:</strong> Costs <strong>200 Wood · 50 Iron</strong> (600 HP, 4 tiles, 1 villager training at a time).',
      '<strong>Special Unit — Chariot:</strong> Two horses pulling a war chariot with a rider. <strong>300 HP</strong>, <strong>25 Dmg</strong>, <strong>faster than Cavalry</strong>, deals <strong>+12 bonus damage to Melee</strong> (+5 vs Villagers), <strong>3 Pop</strong>, <strong>30s</strong> train, <strong>25 Iron</strong> to train, <strong>+30 extra Iron/min</strong> upkeep (<strong>40 Iron/min</strong> total).',
    ],
    greece: [
      '<strong>Special Building — Agoge:</strong> Costs <strong>200 Wood · 50 Iron</strong> (600 HP, 4 tiles, 1 villager training at a time).',
      '<strong>Special Unit — Spartan:</strong> <strong>200 HP</strong> base, <strong>22 Dmg</strong> (+5 vs Archers, stronger than standard Melee), <strong>2 Pop</strong>, <strong>30s</strong> train, <strong>20 Iron</strong> to train, <strong>20 Iron/min</strong> upkeep.',
      '<strong>Phalanx Bonus:</strong> Having <strong>8 or more Spartans</strong> alive grants every Spartan <strong>+50 HP</strong> (<strong>250 HP</strong> total).',
    ],
    mali: [
      '<strong>Special Building — Elephant Training:</strong> Costs <strong>200 Wood · 50 Iron</strong> (600 HP, 4 tiles, 1 villager training at a time).',
      '<strong>Special Unit — Elephant Rider:</strong> Very slow juggernaut with <strong>double Cavalry HP &amp; Damage</strong> (<strong>400 HP</strong>, <strong>40 Dmg</strong>, +5 vs Melee/Villagers), <strong>5 Pop</strong>, <strong>40s</strong> train, <strong>35 Iron</strong> to train, <strong>50 Iron/min</strong> upkeep.',
    ],
    mongolia: [
      '<strong>No Melee Infantry:</strong> Cannot build <strong>Training Grounds</strong> or train Melee troops.',
      '<strong>Mounted Archers:</strong> Archers ride horses, making them significantly <strong>faster</strong> (speed 5.0 vs 4.1) with a mounted archer sprite.',
      '<strong>Cheaper Cavalry Upkeep:</strong> Every Cavalry unit costs <strong>5 less Iron/min</strong> (<strong>5 Iron/min</strong> instead of 10).',
    ],
    persia: [
      '<strong>Special Building — Mosque:</strong> Costs <strong>200 Wood · 50 Iron</strong> (600 HP, 4 tiles, 1 villager training at a time).',
      '<strong>Special Unit — Priest:</strong> Low HP (<strong>50 HP</strong>), <strong>1 Dmg</strong>, <strong>4.0</strong> range, <strong>1 Pop</strong>, <strong>60s</strong> train, <strong>25 Iron</strong> to train, <strong>30 Iron/min</strong> upkeep.',
      '<strong>Conversion:</strong> Any enemy troop damaged by a Persian Priest that dies within <strong>30 seconds</strong> converts onto Persia\'s team (<strong>only if population is not capped</strong>).',
    ],
  };

  function buildGameplayTabHtml() {
    return `
      <div class="rules-intro-banner">
        <strong>Objective:</strong> Build your empire from a single Base and 2 Villagers, gather Wood, Food, and Iron, train armies (and your clan's unique units), and <strong>eliminate every rival's population</strong> or <strong>destroy every rival Base</strong> to claim Victory.
      </div>
      <div class="rules-grid">
        <section class="rules-card">
          <h3>Starting Setup &amp; Resources</h3>
          <ul class="rules-list">
            <li><strong>Start of Match:</strong> Every empire starts with <strong>1 Base</strong>, <strong>2 Villagers</strong> (45 HP each), <strong>50 Food</strong>, <strong>0 Wood</strong>, <strong>0 Iron</strong>, and <strong>2 / 5 Population</strong>.</li>
            <li><strong>Guaranteed Resources:</strong> Each starting area spawns nearby <strong>Tree clusters</strong> (groups of 10) and <strong>Berry Bushes</strong>.</li>
            <li><strong>Gathering:</strong> Each tree gives <strong>+5 Wood</strong> and each berry bush gives <strong>+5 Food</strong> (3 seconds to harvest). Villagers carry resources back to Base and auto-repeat nearby until stopped.</li>
            <li><strong>Tree Regeneration:</strong> New groups of 10 trees periodically regrow across the map so timber stays available without clogging the world.</li>
            <li><strong>HUD:</strong> Top center shows Wood, Iron, Food (+ 60s upkeep countdown), and Pop/Cap. Bottom right shows every player's live population.</li>
          </ul>
        </section>

        <section class="rules-card">
          <h3>Upkeep, Starvation &amp; Victory</h3>
          <ul class="rules-list">
            <li><strong>60s Food Upkeep:</strong> Every minute, Food decreases by your <strong>current population</strong>. If you do not have enough Food to feed everyone <em>before subtracting</em>, you immediately <strong>lose half your population</strong> (your Hut pop cap stays unchanged).</li>
            <li><strong>60s Iron Upkeep:</strong> Every military troop costs Iron per minute (<strong>10 Iron/min</strong> standard; see <em>Units &amp; Counters</em> for special units &amp; Mongolia). Unpaid troops disband if Iron runs short.</li>
            <li><strong>Losing Your Base:</strong> You can rebuild a Base for <strong>1000 Wood</strong>, but you cannot spawn new villagers without a Base.</li>
            <li><strong>Defeat &amp; Victory:</strong> A player loses once their <strong>entire population is dead</strong>. Win by killing every other player's units or destroying every rival Base. In <strong>Team Mode</strong>, allies never attack each other's troops, villagers, or buildings, share Fog of War vision, and win together by destroying all enemy teams' Bases (or eliminating all rival teams).</li>
          </ul>
        </section>

        <section class="rules-card">
          <h3>Unit, Building &amp; Camera Controls</h3>
          <ul class="rules-list">
            <li><strong>Villagers:</strong> Left-click a villager to pause them and open actions (<strong>Go</strong>, Chop Trees, Collect Berries, Work Farm/Mine, Train Troops, Stop). Click off to resume.</li>
            <li><strong>Troops (Two Command Modes):</strong> Left-click to view live <strong>HP, Damage, Range, Pop &amp; Upkeep</strong>. On <strong>Go</strong>, troops march to their destination while attacking any enemy troop, villager, or building seen along the way (within 5 tiles). On <strong>Attack</strong>, troops ignore everything until they reach their destination.</li>
            <li><strong>Buildings:</strong> Click <strong>Build</strong> (or press <span class="rules-kbd">B</span>) on the left to place buildings. Hold <span class="rules-kbd">Shift</span> + click to place multiple in a row. Left-click any building to inspect its type, HP, and status (click Base to <strong>Add Villager</strong>, 5s each).</li>
            <li><strong>Camera &amp; Minimap:</strong> Left-drag map to pan; scroll wheel or <strong>+ / −</strong> to zoom in (zoom-out is capped at spawn area size). Click or drag the <strong>top-right Minimap</strong> to jump POV instantly; toggle <strong>Fog of War</strong> anytime.</li>
          </ul>
        </section>

        <section class="rules-card">
          <h3>Squads (Control Groups 1–10) &amp; Hotkeys</h3>
          <ul class="rules-list">
            <li><strong>Box Select:</strong> Hold <strong>Right-Click &amp; Drag</strong> to box up to <strong>10 units</strong> (troops and/or villagers).</li>
            <li><strong>Assign Squad:</strong> Press <span class="rules-kbd">1</span>–<span class="rules-kbd">9</span> or <span class="rules-kbd">0</span> (Squad 10), or click a key button in the bottom Squad Panel, to save that group.</li>
            <li><strong>Recall &amp; Command:</strong> Press your squad's number key anytime to select it, then use <strong>Go</strong> or <strong>Right-Click</strong> on the map to move the entire squad as <strong>1 unit</strong>.</li>
            <li><strong>Disband:</strong> When recalling a saved squad, click <strong>Disband</strong> in the Squad Panel to dissolve the group.</li>
            <li><strong>Exit Match:</strong> Click <strong>Exit</strong> (or press <span class="rules-kbd">Esc</span> when nothing is selected) for the Yes/No exit confirmation back to the Main Menu.</li>
          </ul>
        </section>
      </div>
    `;
  }

  function buildClansTabHtml() {
    const cards = SOCIETIES.map((soc) => {
      const bullets = (CLAN_DETAILED_PERKS[soc.id] || [`<li>${escapeHtml(soc.perk || '')}</li>`])
        .map((item) => `<li>${item}</li>`)
        .join('');
      return `
        <article class="clan-perk-card" style="border-left-color: ${soc.accent};">
          <div class="clan-perk-emblem">${soc.emblem}</div>
          <div class="clan-perk-content">
            <div class="clan-perk-head">
              <span class="clan-perk-name">${escapeHtml(soc.name)}</span>
              <span class="clan-perk-region">${escapeHtml(soc.region)}</span>
            </div>
            <ul class="clan-perk-bullets">${bullets}</ul>
          </div>
        </article>
      `;
    }).join('');

    return `
      <div class="rules-intro-banner">
        <strong>Strict Clan Isolation:</strong> Every human player and AI opponent only receives the perks, special buildings, and unique units of their own chosen clan/society. All society-exclusive training buildings cost <strong>200 Wood &amp; 50 Iron</strong> and train <strong>1 villager at a time</strong>.
      </div>
      <div class="clan-perks-grid">${cards}</div>
    `;
  }

  function buildBuildingsTabHtml() {
    const rows = BUILDINGS.map((b) => {
      const cost =
        b.ironCost && b.ironCost > 0
          ? `${b.woodCost} Wood · ${b.ironCost} Iron`
          : `${b.woodCost} Wood`;
      const sizeText = b.id === 'base' ? 'Large (Base)' : '4 tiles (2×2)';
      const ownerTag = b.societyId
        ? `<span class="rules-tag">${escapeHtml(getLabel(SOCIETIES, b.societyId))} Only</span>`
        : b.id === 'training_grounds'
        ? '<span class="rules-tag">No Mongolia</span>'
        : 'All Clans';

      let detail = b.summary;
      if (b.id === 'hut') detail = '+5 Max Pop (cap 150) · India: +7 Max Pop (cap 170)';
      else if (b.id === 'farm') detail = '1 villager max · +5 Food / 20s straight to stockpile (China: +10 Food / 20s)';
      else if (b.id === 'mine') detail = '1 villager max · +1 Iron/sec straight to stockpile (China: +2 Iron/sec)';
      else if (b.id === 'base') detail = 'Spawns Villagers (5s each, up to pop cap). Rebuildable if destroyed.';
      else if (b.id === 'training_grounds') detail = '1 villager at a time · Trains Melee Troop (10s · 10 Iron).';
      else if (b.id === 'archery_academy') detail = '1 villager at a time · Trains Archer (15s · 15 Iron) · Mongolia: fast Mounted Archer.';
      else if (b.id === 'horse_field') detail = '1 villager at a time · Trains Cavalry (15s · 15 Iron · 2 Pop) · France: also Armored Knights (20s · 20 Iron).';
      else if (b.id === 'archer_tower') detail = 'Garrisoned archer auto-fires at enemies (9 Dmg · 5-tile range + high-ground bonus).';
      else if (b.id === 'cart_grounds') detail = '1 villager at a time · Trains Roman Chariot (30s · 25 Iron · 3 Pop).';
      else if (b.id === 'agoge') detail = '1 villager at a time · Trains Greek Spartan (30s · 20 Iron · 2 Pop).';
      else if (b.id === 'elephant_training') detail = '1 villager at a time · Trains Mali Elephant Rider (40s · 35 Iron · 5 Pop).';
      else if (b.id === 'mosque') detail = '1 villager at a time · Trains Persian Priest (60s · 25 Iron · 1 Pop).';

      return `
        <tr>
          <td><strong>${escapeHtml(b.name)}</strong></td>
          <td>${ownerTag}</td>
          <td>${cost}</td>
          <td><strong>${b.maxHp}</strong></td>
          <td>${sizeText}</td>
          <td>${detail}</td>
        </tr>
      `;
    }).join('');

    return `
      <div class="rules-intro-banner">
        <strong>Building Rules:</strong> Every building except the Base occupies <strong>4 tiles (2×2)</strong>. Only <strong>1 villager</strong> can work a Farm/Mine or train at any military station at a time. Click any building in-game to inspect its type, HP, and occupancy.
      </div>
      <div class="rules-table-wrap">
        <table class="rules-table">
          <thead>
            <tr>
              <th>Building</th>
              <th>Availability</th>
              <th>Cost</th>
              <th>HP</th>
              <th>Size</th>
              <th>Function &amp; Society Notes</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function buildUnitsTabHtml() {
    const unitOrder = [
      'villager',
      'melee',
      'archer',
      'cavalry',
      'knight',
      'chariot',
      'spartan',
      'elephant_rider',
      'priest',
    ];

    const rows = unitOrder
      .map((id) => UNIT_TYPES[id])
      .filter(Boolean)
      .map((u) => {
        const clanCell = u.societyId
          ? `<span class="rules-tag">${escapeHtml(getLabel(SOCIETIES, u.societyId))} Only</span>`
          : u.id === 'melee'
          ? '<span class="rules-tag">No Mongolia</span>'
          : 'All Clans';
        const trainCell =
          u.id === 'villager'
            ? 'Base · 5s · Free'
            : `${u.ironCost} Iron · ${u.trainTime}s`;
        const upkeepCell =
          u.id === 'villager'
            ? '0 Iron/min'
            : u.id === 'cavalry'
            ? '10 Iron/min (Mongolia: 5)'
            : `${u.ironUpkeep} Iron/min`;
        const hpCell = u.id === 'spartan' ? '200 (250 at 8+)' : String(u.maxHp);
        const notes =
          u.id === 'villager'
            ? 'Gathers Wood/Berries, works Farms/Mines, trains into troops'
            : u.id === 'archer'
            ? `${u.counterNote} · Mongolia rides horses (faster)`
            : u.counterNote || '—';

        return `
          <tr>
            <td><strong>${escapeHtml(u.name)}</strong></td>
            <td>${clanCell}</td>
            <td><strong>${hpCell}</strong></td>
            <td>${u.attack}</td>
            <td>${u.range > 0 ? `${u.range.toFixed(1)}` : '—'}</td>
            <td>${u.popCost}</td>
            <td>${trainCell}</td>
            <td>${upkeepCell}</td>
            <td>${escapeHtml(notes)}</td>
          </tr>
        `;
      })
      .join('');

    return `
      <div class="counter-strip">
        <div class="counter-box">
          <strong>Cavalry Counters Melee</strong>
          Cavalry, Knights, and Elephants deal <strong>+5 bonus dmg</strong> to Melee &amp; Villagers. Roman <strong>Chariots</strong> deal <strong>+12 bonus dmg</strong> to Melee!
        </div>
        <div class="counter-box">
          <strong>Archers Counter Mounted</strong>
          Archers deal <strong>+5 bonus dmg</strong> to Cavalry, Knights, Chariots, and Elephant Riders from <strong>3.0+ tiles</strong> away (higher ground adds range).
        </div>
        <div class="counter-box">
          <strong>Melee Counters Archers</strong>
          Melee Troops and Greek Spartans deal <strong>+5 bonus dmg</strong> to Archers once they close the distance.
        </div>
      </div>
      <div class="rules-table-wrap">
        <table class="rules-table">
          <thead>
            <tr>
              <th>Unit</th>
              <th>Clan</th>
              <th>HP</th>
              <th>Dmg</th>
              <th>Range</th>
              <th>Pop</th>
              <th>Training</th>
              <th>Upkeep</th>
              <th>Special / Counter</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  function buildWorldTabHtml() {
    return `
      <div class="rules-grid">
        <section class="rules-card">
          <h3>World Sizes &amp; Altitude</h3>
          <ul class="rules-list">
            <li><strong>Map Scales (4× finer resolution):</strong> <strong>Small</strong> (240 × 240 tiles), <strong>Medium</strong> (336 × 336 tiles), and <strong>Big</strong> (440 × 440 tiles), modeled after classic Age of Empires maps.</li>
            <li><strong>Elevation Shading:</strong> Terrain uses 6 altitude levels — <strong>the deeper/darker the shade, the higher the altitude</strong>.</li>
            <li><strong>Uphill Slowdown:</strong> Moving from lower to higher elevation slows all units down.</li>
            <li><strong>High-Ground Range:</strong> Ranged troops (Archers, Priests) and Archer Towers gain <strong>extra attack range</strong> when standing on higher elevation.</li>
          </ul>
        </section>

        <section class="rules-card">
          <h3>AI Opponents (Easy · Medium · Hard)</h3>
          <ul class="rules-list">
            <li><strong>Full Empire Simulation:</strong> Up to 7 AI empires build Bases, Huts, Farms, Mines, Archer Towers, military stations, and their own clan's exclusive buildings &amp; units.</li>
            <li><strong>Same Rules &amp; Stacked Escalating Waves:</strong> AI empires share the exact same <strong>150 pop cap</strong> (<strong>170</strong> for India AI) and stack up progressively larger attack waves — starting around <strong>3–4 troops</strong> and building up to <strong>5–10+</strong> and larger waves as the match progresses.</li>
            <li><strong>Difficulty Levels:</strong> <strong>Easy</strong> bots wait <strong>3 minutes</strong> before sending out any attack and progress gradually; <strong>Medium</strong> (2 min) and <strong>Hard</strong> (75s) expand faster, stack bigger waves, and counter-pick against your army composition.</li>
            <li><strong>Custom Lobby &amp; Multiplayer (Up to 10 Players):</strong> Play <strong>Singleplayer</strong> or click <strong>Create Lobby</strong> to generate a 6-character Join Code for up to <strong>10 simultaneous players</strong> (friends join via <strong>Enter Code</strong>). Customize names, banner colors, and clans live!</li>
          </ul>
        </section>

        <section class="rules-card full-span">
          <h3>6 Map Types</h3>
          <ul class="rules-list">
            <li><strong>Plains:</strong> Open grasslands with balanced elevation and scattered forests — standard tactical battleground.</li>
            <li><strong>Hills:</strong> Generates small and medium circular hills — slower to climb, while rewarding uphill troops with extra attack range.</li>
            <li><strong>Mountain:</strong> Generates huge circular mountain peaks that are <strong>completely impassable</strong> to all troops and villagers, creating natural chokepoints.</li>
            <li><strong>Forest:</strong> Heavy woodland generation covering nearly the entire map in trees with open clearings around player Bases.</li>
            <li><strong>Rivers:</strong> Winding waterways that slow units down and carry a <strong>chance of drowning</strong> while crossing (England is immune to water slowdown).</li>
            <li><strong>Swamps:</strong> Numerous lakes, ponds, rivers, and marshes where units move significantly slower across water and marshland.</li>
          </ul>
        </section>
      </div>
    `;
  }

  function renderRulesTab(tabId) {
    activeRulesTab = tabId;
    const tabs = elRulesTabs.querySelectorAll('.rules-tab');
    tabs.forEach((btn) => {
      const active = btn.dataset.tab === tabId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });

    if (I18N && I18N.getRulesHtml) {
      elRulesBody.innerHTML = I18N.getRulesHtml(tabId, SOCIETIES, BUILDINGS, UNIT_TYPES, escapeHtml);
    } else if (tabId === 'clans') elRulesBody.innerHTML = buildClansTabHtml();
    else if (tabId === 'buildings') elRulesBody.innerHTML = buildBuildingsTabHtml();
    else if (tabId === 'units') elRulesBody.innerHTML = buildUnitsTabHtml();
    else if (tabId === 'world') elRulesBody.innerHTML = buildWorldTabHtml();
    else elRulesBody.innerHTML = buildGameplayTabHtml();

    elRulesBody.scrollTop = 0;
  }

  function openRulesModal(tabId) {
    renderRulesTab(tabId || activeRulesTab || 'gameplay');
    elRulesModal.classList.remove('hidden');
  }

  function closeRulesModal() {
    elRulesModal.classList.add('hidden');
  }

  function renderReleaseNotes() {
    if (!elReleaseBody) return;
    if (I18N && I18N.getReleaseNotesHtml) {
      elReleaseBody.innerHTML = I18N.getReleaseNotesHtml(escapeHtml);
    }
    if (elReleaseCurrentVer) {
      elReleaseCurrentVer.textContent = t('release_current_ver', { ver: APP_VERSION });
    }
  }

  function openReleaseNotesModal() {
    renderReleaseNotes();
    if (elReleaseModal) {
      elReleaseModal.classList.remove('hidden');
      if (elReleaseBody) elReleaseBody.scrollTop = 0;
    }
  }

  function closeReleaseNotesModal() {
    if (elReleaseModal) elReleaseModal.classList.add('hidden');
  }

  // --- Multiplayer Lobby & Join Code Flow ---
  const NET = window.AOE_NET;

  function showJoinError(msg) {
    if (!msg) {
      elJoinError.textContent = '';
      elJoinError.classList.add('hidden');
    } else {
      elJoinError.textContent = msg;
      elJoinError.classList.remove('hidden');
    }
  }

  function openJoinModal(prefillCode) {
    const saved = NET && typeof NET.getSavedSession === 'function' ? NET.getSavedSession() : null;
    const curP1Name = (store.getState().players[0]?.name || '').trim();
    if (!elJoinPlayerName.value.trim()) {
      if (saved && saved.name && !saved.isHost) {
        elJoinPlayerName.value = saved.name;
      } else {
        elJoinPlayerName.value = curP1Name && curP1Name !== 'Player 1' ? curP1Name : '';
      }
    }
    if (prefillCode) {
      elJoinCodeInput.value = String(prefillCode).trim().toUpperCase();
    } else if (!elJoinCodeInput.value.trim() && saved && saved.code && !saved.isHost) {
      elJoinCodeInput.value = saved.code;
    }
    showJoinError('');
    elJoinModal.classList.remove('hidden');
    scanForActiveHosts();
    if (elJoinCodeInput.value.trim()) {
      elJoinPlayerName.focus();
    } else {
      elJoinCodeInput.focus();
    }
  }

  async function scanForActiveHosts() {
    if (!NET || !elHostDiscoveryList || typeof NET.discoverLobbies !== 'function') return;
    if (btnScanHosts) btnScanHosts.disabled = true;
    elHostDiscoveryList.innerHTML = `<div class="host-discovery-empty">${escapeHtml(t('scanning_hosts'))}</div>`;
    try {
      const rooms = await NET.discoverLobbies();
      if (!rooms || rooms.length === 0) {
        elHostDiscoveryList.innerHTML = `<div class="host-discovery-empty">${escapeHtml(t('no_hosts_found'))}</div>`;
        return;
      }
      elHostDiscoveryList.innerHTML = '';
      rooms.forEach((room) => {
        const item = document.createElement('div');
        item.className = 'host-discovery-item';
        const mapLabel = I18N ? I18N.mapTypeLabel(room.mapType) : room.mapType;
        const statusTag = room.inGame ? t('host_status_ingame') : t('host_status_lobby');
        const trTag = room.transport === 'ws' ? 'LAN/WS' : 'P2P';
        item.innerHTML = `
          <div class="host-item-info">
            <div class="host-item-top">
              <strong>${escapeHtml(room.hostName || 'Host')}</strong>
              <span class="host-code-pill">${escapeHtml(room.code)}</span>
              <span class="host-tag ${room.inGame ? 'ingame' : 'open'}">${escapeHtml(statusTag)}</span>
            </div>
            <div class="host-item-sub">${escapeHtml(mapLabel)} · ${room.humanCount || 1}/${room.playerCount || 4} · ${trTag}</div>
          </div>
          <button type="button" class="btn-ghost btn-join-host" data-code="${escapeHtml(room.code)}">${escapeHtml(t('join_now'))}</button>
        `;
        const btn = item.querySelector('.btn-join-host');
        btn.addEventListener('click', () => {
          elJoinCodeInput.value = room.code;
          handleSubmitJoinCode();
        });
        elHostDiscoveryList.appendChild(item);
      });
    } catch (_) {
      elHostDiscoveryList.innerHTML = `<div class="host-discovery-empty">${escapeHtml(t('no_hosts_found'))}</div>`;
    } finally {
      if (btnScanHosts) btnScanHosts.disabled = false;
    }
  }

  function closeJoinModal() {
    elJoinModal.classList.add('hidden');
    showJoinError('');
  }

  function openLobbyScreen() {
    elMenuScreen.classList.add('hidden');
    elLobbyScreen.classList.remove('hidden');
  }

  function closeLobbyScreenToMenu() {
    currentLobbyState = null;
    elLobbyScreen.classList.add('hidden');
    elMenuScreen.classList.remove('hidden');
  }

  function buildMultiplayerMatchConfig(lobby) {
    const modeId = normalizeGameMode(lobby.gameMode);
    const isRev = modeId === 'revolution';
    const revBossSlot = isRev
      ? Math.max(1, Math.min(lobby.players.length, Number(lobby.revolutionBossSlot) || 1))
      : null;
    const effectiveTeamMode = isRev ? true : Boolean(lobby.teamMode);
    const resolvedPlayers = lobby.players.map((p) => {
      let socId = p.societyId;
      if (socId === 'random') {
        socId = SOCIETIES[Math.floor(Math.random() * SOCIETIES.length)].id;
      }
      const society = SOCIETIES.find((s) => s.id === socId) || SOCIETIES[0];
      const color = PLAYER_COLORS.find((c) => c.id === p.colorId) || PLAYER_COLORS[0];
      const rawName = (p.name || '').trim();
      return {
        slot: p.slot,
        name: p.isHuman ? rawName || `Player ${p.slot}` : rawName || society.name,
        control: p.isHuman ? 'human' : 'ai',
        team: isRev ? (p.slot === revBossSlot ? 1 : 2) : effectiveTeamMode ? p.team || 1 : null,
        society: {
          id: society.id,
          name: society.name,
          perk: society.perk || '',
        },
        wasRandom: p.societyId === 'random',
        color: {
          id: color.id,
          name: color.name,
          hex: color.hex,
        },
      };
    });

    return {
      playerCount: resolvedPlayers.length,
      worldSize: lobby.worldSize,
      gameMode: modeId,
      revolutionBossSlot: revBossSlot,
      aiDifficulty: lobby.aiDifficulty,
      mapType: lobby.mapType,
      teamMode: effectiveTeamMode,
      players: resolvedPlayers,
    };
  }

  function createLobbyRosterRow(slot) {
    const row = document.createElement('div');
    row.className = 'roster-row';
    row.dataset.slot = String(slot);

    const slotNum = document.createElement('span');
    slotNum.className = 'slot-num';
    slotNum.textContent = `#${slot}`;

    const colorBtn = document.createElement('button');
    colorBtn.type = 'button';
    colorBtn.className = 'color-swatch-btn';
    colorBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!currentLobbyState) return;
      const mySlot = NET.getMySlot();
      const isHost = NET.isHost();
      const p = currentLobbyState.players.find((x) => x.slot === slot);
      if (!p) return;
      if (slot !== mySlot && !(isHost && !p.isHuman)) return;
      const idx = PLAYER_COLORS.findIndex((c) => c.id === p.colorId);
      const nextColor = PLAYER_COLORS[(idx + 1) % PLAYER_COLORS.length];
      NET.updatePlayer(slot, { colorId: nextColor.id });
    });

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'player-name-input';
    nameInput.maxLength = 24;
    let nameTimer = null;
    nameInput.addEventListener('click', (e) => e.stopPropagation());
    nameInput.addEventListener('input', () => {
      clearTimeout(nameTimer);
      nameTimer = setTimeout(() => {
        NET.updatePlayer(slot, { name: nameInput.value });
      }, 180);
    });
    nameInput.addEventListener('blur', () => {
      clearTimeout(nameTimer);
      NET.updatePlayer(slot, { name: nameInput.value });
    });

    const roleBadge = document.createElement('span');
    roleBadge.className = 'role-badge ai';
    roleBadge.textContent = 'AI';

    const teamSelect = document.createElement('select');
    teamSelect.className = 'team-select hidden';
    teamSelect.setAttribute('aria-label', `Team for lobby slot ${slot}`);
    for (let t = 1; t <= 5; t++) {
      const opt = document.createElement('option');
      opt.value = String(t);
      opt.textContent = `Team ${t}`;
      teamSelect.appendChild(opt);
    }
    teamSelect.addEventListener('click', (e) => e.stopPropagation());
    teamSelect.addEventListener('change', (e) => {
      NET.updatePlayer(slot, { team: Number(e.target.value) });
    });

    const revRoleBtn = document.createElement('button');
    revRoleBtn.type = 'button';
    revRoleBtn.className = 'rev-role-btn hidden';
    revRoleBtn.dataset.slot = String(slot);
    revRoleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (NET && NET.isHost()) {
        NET.updateSettings({ revolutionBossSlot: slot });
      }
    });

    const select = document.createElement('select');
    select.className = 'society-select';
    select.setAttribute('aria-label', `Clan or society for lobby slot ${slot}`);
    const randomOpt = document.createElement('option');
    randomOpt.value = 'random';
    randomOpt.textContent = 'Random';
    select.appendChild(randomOpt);
    SOCIETIES.forEach((soc) => {
      const opt = document.createElement('option');
      opt.value = soc.id;
      opt.textContent = soc.name;
      select.appendChild(opt);
    });
    select.addEventListener('click', (e) => e.stopPropagation());
    select.addEventListener('change', (e) => {
      NET.updatePlayer(slot, { societyId: e.target.value });
    });

    row.addEventListener('click', () => {
      if (!currentLobbyState) return;
      const mySlot = NET.getMySlot();
      const isHost = NET.isHost();
      const p = currentLobbyState.players.find((x) => x.slot === slot);
      if (!p) return;
      if (slot === mySlot || (isHost && !p.isHuman)) {
        lobbySelectedSlot = slot;
        renderLobbyScreen(currentLobbyState);
      }
    });

    row.append(slotNum, colorBtn, nameInput, roleBadge, teamSelect, revRoleBtn, select);
    return row;
  }

  function renderLobbyScreen(lobby) {
    if (!lobby) return;
    currentLobbyState = lobby;
    const mySlot = NET.getMySlot();
    const isHost = lobby.hostSlot === mySlot;
    const lobbyModeId = normalizeGameMode(lobby.gameMode);
    const lobbyIsRev = lobbyModeId === 'revolution';
    const lobbyBossSlot = Math.max(1, Math.min((lobby.players || []).length || 1, Number(lobby.revolutionBossSlot) || 1));
    const lobbyFoes = Math.max(1, ((lobby.players || []).length || 2) - 1);

    // Ensure lobbySelectedSlot is valid and editable by this user
    const targetObj = lobby.players.find((p) => p.slot === lobbySelectedSlot);
    if (!targetObj || (lobbySelectedSlot !== mySlot && !(isHost && !targetObj.isHuman))) {
      lobbySelectedSlot = mySlot;
    }

    elLobbyCodeDisplay.textContent = lobby.code;
    elLobbySubtitle.textContent = isHost ? t('lobby_subtitle_host') : t('lobby_subtitle_guest');
    elLobbyPlayerBadge.textContent = t('humans_badge', { cur: lobby.humanCount, max: lobby.maxPlayers });
    if (chkLobbyTeamMode) {
      chkLobbyTeamMode.checked = lobbyIsRev ? true : Boolean(lobby.teamMode);
      chkLobbyTeamMode.disabled = !isHost || lobbyIsRev;
    }
    if (elLobbyTeamModeWrap) {
      elLobbyTeamModeWrap.style.opacity = isHost ? '1' : '0.75';
    }
    btnLobbyRandomizeAi.classList.toggle('hidden', !isHost || !lobby.fillAi);
    elLobbySettingsRole.textContent = isHost ? t('you_control') : t('host_controls');

    // Patch roster rows in place (preserves focused inputs & open dropdowns!)
    const players = lobby.players || [];
    const existingRowsBySlot = new Map();
    Array.from(elLobbyPlayerRoster.children).forEach((row) => {
      existingRowsBySlot.set(Number(row.dataset.slot), row);
    });
    const wantedSlots = new Set(players.map((p) => p.slot));
    existingRowsBySlot.forEach((row, slotNum) => {
      if (!wantedSlots.has(slotNum)) row.remove();
    });

    players.forEach((p, idx) => {
      let row = existingRowsBySlot.get(p.slot);
      if (!row) {
        row = createLobbyRosterRow(p.slot);
        elLobbyPlayerRoster.appendChild(row);
      } else if (elLobbyPlayerRoster.children[idx] !== row) {
        elLobbyPlayerRoster.insertBefore(row, elLobbyPlayerRoster.children[idx] || null);
      }

      const canEdit = p.slot === mySlot || (isHost && !p.isHuman);
      const colorObj = PLAYER_COLORS.find((c) => c.id === p.colorId) || PLAYER_COLORS[0];
      const isBoss = lobbyIsRev && p.slot === lobbyBossSlot;

      row.classList.toggle('selected', p.slot === lobbySelectedSlot);
      row.classList.toggle('readonly-row', !canEdit);
      row.classList.toggle('has-teams', Boolean(lobby.teamMode) || lobbyIsRev);
      row.classList.toggle('rev-boss-row', isBoss);

      const colorBtn = row.querySelector('.color-swatch-btn');
      const cName = I18N ? I18N.colorName(colorObj.id) : colorObj.name;
      colorBtn.style.backgroundColor = colorObj.hex;
      colorBtn.disabled = !canEdit;
      colorBtn.title = canEdit ? t('banner_color_tip', { color: cName }) : cName;

      const nameInput = row.querySelector('.player-name-input');
      nameInput.disabled = !canEdit;
      if (document.activeElement !== nameInput && nameInput.value !== p.name) {
        nameInput.value = p.name;
      }

      const roleBadge = row.querySelector('.role-badge');
      if (p.slot === mySlot) {
        if (p.isHost) {
          roleBadge.className = 'role-badge human';
          roleBadge.textContent = t('host');
        } else {
          roleBadge.className = p.ready ? 'role-badge human ready-ok' : 'role-badge human ready-wait';
          roleBadge.textContent = p.ready ? `${t('you')} · ✓` : `${t('you')} · …`;
        }
      } else if (p.isHuman) {
        if (p.isHost) {
          roleBadge.className = 'role-badge host';
          roleBadge.textContent = t('host');
        } else {
          roleBadge.className = p.ready ? 'role-badge guest ready-ok' : 'role-badge guest ready-wait';
          roleBadge.textContent = p.ready ? `${t('ready_short')}` : `${t('not_ready_short')}`;
        }
      } else {
        roleBadge.className = 'role-badge ai';
        roleBadge.textContent = t('ai');
      }

      const teamSelect = row.querySelector('.team-select');
      if (teamSelect) {
        teamSelect.classList.toggle('hidden', lobbyIsRev || !lobby.teamMode);
        teamSelect.disabled = !canEdit;
        Array.from(teamSelect.options).forEach((opt) => {
          opt.textContent = t('team_n', { n: opt.value });
        });
        const tVal = String(p.team || 1);
        if (teamSelect.value !== tVal) {
          teamSelect.value = tVal;
        }
      }

      const revRoleBtn = row.querySelector('.rev-role-btn');
      if (revRoleBtn) {
        revRoleBtn.classList.toggle('hidden', !lobbyIsRev);
        revRoleBtn.classList.toggle('is-boss', isBoss);
        revRoleBtn.disabled = !isHost;
        revRoleBtn.textContent = isBoss ? `👑 ${t('rev_boss_pill')}` : `⚔️ ${t('rev_rebel_pill')}`;
        revRoleBtn.title = isBoss
          ? t('rev_boss_tip', { n: lobbyFoes })
          : isHost
          ? t('rev_rebel_tip')
          : t('host_controls');
      }

      const select = row.querySelector('.society-select');
      select.disabled = !canEdit;
      Array.from(select.options).forEach((opt) => {
        opt.textContent = opt.value === 'random' ? t('random') : I18N.societyName(opt.value);
      });
      if (select.value !== p.societyId) {
        select.value = p.societyId;
      }
    });

    // Society picker grid for selected editable slot
    const activeTarget = players.find((p) => p.slot === lobbySelectedSlot) || players.find((p) => p.slot === mySlot);
    if (activeTarget) {
      elLobbySocietyTarget.textContent =
        activeTarget.slot === mySlot
          ? t('selecting_for_you', { name: activeTarget.name })
          : t('selecting_for_ai', { name: activeTarget.name, slot: activeTarget.slot });
      btnLobbyRandomSociety.classList.toggle('active', activeTarget.societyId === 'random');

      elLobbySocietiesGrid.innerHTML = '';
      SOCIETIES.forEach((soc) => {
        const isActive = activeTarget.societyId === soc.id;
        const sName = I18N ? I18N.societyName(soc.id) : soc.name;
        const sPerk = I18N ? I18N.societyPerk(soc.id) : soc.perk || soc.region;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = `society-card${isActive ? ' active' : ''}`;
        card.title = sPerk;
        card.innerHTML = `
          <div class="society-emblem">${soc.emblem}</div>
          <div class="society-name">${escapeHtml(sName)}</div>
          <div class="society-region">${escapeHtml(sPerk)}</div>
        `;
        card.addEventListener('click', () => {
          NET.updatePlayer(activeTarget.slot, { societyId: soc.id });
        });
        elLobbySocietiesGrid.appendChild(card);
      });
    }

    // Total Empires 2..10 & Fill AI toggle
    const rightPanel = elLobbyCountSelector.closest('.panel-right');
    if (rightPanel) rightPanel.classList.toggle('lobby-panel-disabled', !isHost);
    chkLobbyFillAi.checked = Boolean(lobby.fillAi);
    chkLobbyFillAi.disabled = !isHost;
    elLobbyFillAiWrap.style.opacity = isHost ? '1' : '0.7';

    elLobbyCountSelector.innerHTML = '';
    for (let n = 2; n <= MAX_PLAYERS; n++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `count-btn${lobby.playerCount === n ? ' active' : ''}`;
      btn.textContent = String(n);
      btn.disabled = !isHost || n < lobby.humanCount;
      btn.addEventListener('click', () => {
        if (isHost) NET.updateSettings({ playerCount: n });
      });
      elLobbyCountSelector.appendChild(btn);
    }

    // Game Mode button in Lobby
    const lobbyIsDm = lobbyModeId === 'deathmatch';
    if (btnLobbySelectGameMode) {
      btnLobbySelectGameMode.classList.toggle('is-deathmatch', lobbyIsDm);
      btnLobbySelectGameMode.classList.toggle('is-revolution', lobbyIsRev);
    }
    if (elLobbyGameModeBtnIcon) elLobbyGameModeBtnIcon.textContent = getGameModeIcon(lobbyModeId);
    if (elLobbyGameModeBtnName) {
      elLobbyGameModeBtnName.textContent = I18N && I18N.gameModeLabel ? I18N.gameModeLabel(lobbyModeId) : lobbyModeId;
    }
    if (elLobbyGameModeBtnDesc) {
      elLobbyGameModeBtnDesc.textContent = I18N && I18N.gameModeDesc ? I18N.gameModeDesc(lobbyModeId) : '';
    }
    if (elLobbyGameModeBtnCta) {
      elLobbyGameModeBtnCta.textContent = isHost ? t('select_gamemode_cta') : t('view_gamemode_cta');
    }
    if (elGameModeModal && !elGameModeModal.classList.contains('hidden') && gameModeModalContext === 'lobby') {
      renderGameModeModal();
    }

    // World Size
    elLobbyWorldSize.innerHTML = '';
    WORLD_SIZES.forEach((size) => {
      const isActive = lobby.worldSize === size.id;
      const cells = size.gridBars * size.gridBars;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `option-card${isActive ? ' active' : ''}`;
      card.disabled = !isHost;
      card.innerHTML = `
        <div class="size-icon" style="grid-template-columns: repeat(${size.gridBars}, 1fr);" aria-hidden="true">
          ${'<span></span>'.repeat(cells)}
        </div>
        <div class="option-label">${escapeHtml(I18N.worldSizeLabel(size.id))}</div>
        <div class="option-desc">${escapeHtml(I18N.worldSizeDesc(size.id))}</div>
      `;
      card.addEventListener('click', () => {
        if (isHost) NET.updateSettings({ worldSize: size.id });
      });
      elLobbyWorldSize.appendChild(card);
    });

    // AI Difficulty
    elLobbyAiDifficulty.innerHTML = '';
    AI_DIFFICULTIES.forEach((diff) => {
      const isActive = lobby.aiDifficulty === diff.id;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `option-card${isActive ? ' active' : ''}`;
      card.disabled = !isHost;
      card.innerHTML = `
        <div class="diff-bars" aria-hidden="true">
          <span class="diff-bar b1${diff.tier >= 1 ? ' filled' : ''}"></span>
          <span class="diff-bar b2${diff.tier >= 2 ? ' filled' : ''}"></span>
          <span class="diff-bar b3${diff.tier >= 3 ? ' filled' : ''}"></span>
        </div>
        <div class="option-label">${escapeHtml(I18N.difficultyLabel(diff.id))}</div>
        <div class="option-desc">${escapeHtml(I18N.difficultyDesc(diff.id))}</div>
      `;
      card.addEventListener('click', () => {
        if (isHost) NET.updateSettings({ aiDifficulty: diff.id });
      });
      elLobbyAiDifficulty.appendChild(card);
    });

    // Map Type
    elLobbyMapType.innerHTML = '';
    MAP_TYPES.forEach((map) => {
      const isActive = lobby.mapType === map.id;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `map-card${isActive ? ' active' : ''}`;
      card.disabled = !isHost;
      card.innerHTML = `
        <div class="map-preview">${map.svg}</div>
        <div class="map-info">
          <div class="map-label">${escapeHtml(I18N.mapTypeLabel(map.id))}</div>
          <div class="map-desc">${escapeHtml(I18N.mapTypeDesc(map.id))}</div>
        </div>
      `;
      card.addEventListener('click', () => {
        if (isHost) NET.updateSettings({ mapType: map.id });
      });
      elLobbyMapType.appendChild(card);
    });

    // Launch Footer
    const totalEmpires = players.length;
    const aiCount = players.filter((p) => !p.isHuman).length;
    const mapLabel = I18N.mapTypeLabel(lobby.mapType);
    const sizeLabel = I18N.worldSizeLabel(lobby.worldSize);
    const diffLabel = I18N.difficultyLabel(lobby.aiDifficulty);
    const gmBadgeText =
      lobbyModeId === 'deathmatch'
        ? ` · <strong>${escapeHtml(I18N && I18N.gameModeLabel ? I18N.gameModeLabel('deathmatch') : 'Deathmatch')}</strong>`
        : lobbyIsRev
        ? ` · <strong>👑 ${escapeHtml(I18N && I18N.gameModeLabel ? I18N.gameModeLabel('revolution') : 'Revolution')} (1v${lobbyFoes})</strong>`
        : '';
    const teamBadgeText = `${gmBadgeText}${lobby.teamMode && !lobbyIsRev ? t('mode_team_suffix') : ''}`;
    const humansText =
      lobby.humanCount === 1
        ? t('lobby_summary_humans', { n: lobby.humanCount })
        : t('lobby_summary_humans_pl', { n: lobby.humanCount });
    const aiPart = aiCount > 0 ? ` + <strong>${escapeHtml(t('ai_count_label', { n: aiCount, diff: diffLabel }))}</strong>` : '';
    elLobbyLaunchMeta.innerHTML = t('lobby_launch_summary', {
      humans: escapeHtml(humansText),
      aiPart,
      size: escapeHtml(sizeLabel),
      map: escapeHtml(mapLabel),
      mode: teamBadgeText,
    });

    const allReady = lobby.allReady !== undefined ? Boolean(lobby.allReady) : true;
    const readyCount = lobby.readyCount !== undefined ? lobby.readyCount : lobby.humanCount || 1;
    const humanTotal = lobby.humanTotal !== undefined ? lobby.humanTotal : lobby.humanCount || 1;
    const myPlayer = players.find((p) => p.slot === mySlot);
    const myReady = Boolean(myPlayer && myPlayer.ready);

    btnLobbyStart.classList.toggle('hidden', !isHost);
    if (btnLobbyReady) {
      btnLobbyReady.classList.toggle('hidden', isHost);
      btnLobbyReady.classList.toggle('is-ready', myReady);
      btnLobbyReady.setAttribute('aria-pressed', String(myReady));
      const iconEl = btnLobbyReady.querySelector('.ready-check-icon');
      const labelEl = btnLobbyReady.querySelector('.ready-label');
      if (iconEl) iconEl.textContent = myReady ? '☑' : '☐';
      if (labelEl) labelEl.textContent = myReady ? t('ready_confirmed') : t('im_ready');
    }
    elLobbyWaitingPill.classList.toggle('hidden', isHost);
    if (!isHost) {
      elLobbyWaitingPill.textContent = myReady
        ? allReady
          ? t('waiting_for_host')
          : t('waiting_other_ready', { r: readyCount, total: humanTotal })
        : t('click_ready_hint');
    }

    btnLobbyStart.disabled = !isHost || totalEmpires < 2 || !allReady;
    if (isHost && totalEmpires < 2) {
      elLobbyLaunchMeta.innerHTML += t('lobby_need_second');
    } else if (isHost && !allReady) {
      elLobbyLaunchMeta.innerHTML += ` · <strong class="ready-gate-warn">${escapeHtml(
        t('waiting_players_ready', { r: readyCount, total: humanTotal })
      )}</strong>`;
    }
  }

  async function handleCreateLobby() {
    if (!NET) return;
    btnCreateLobby.disabled = true;
    const st = store.getState();
    const p1 = st.players[0];
    try {
      const res = await NET.createLobby((p1?.name || '').trim() || 'Player 1', {
        playerCount: Math.max(2, st.playerCount),
        worldSize: st.worldSize,
        gameMode: normalizeGameMode(st.gameMode),
        revolutionBossSlot: st.revolutionBossSlot || 1,
        mapType: st.mapType,
        aiDifficulty: st.aiDifficulty,
        fillAi: true,
        teamMode: Boolean(st.teamMode),
        hostSocietyId: p1?.societyId || 'rome',
        hostColorId: p1?.colorId || 'blue',
      });
      lobbySelectedSlot = res.mySlot;
      openLobbyScreen();
      renderLobbyScreen(res.lobby);
    } catch (err) {
      alert(err.message || t('err_create_lobby'));
    } finally {
      btnCreateLobby.disabled = false;
    }
  }

  async function handleSubmitJoinCode() {
    if (!NET) return;
    const code = elJoinCodeInput.value.trim().toUpperCase();
    const name = elJoinPlayerName.value.trim();
    if (!code) {
      showJoinError(t('err_enter_code'));
      elJoinCodeInput.focus();
      return;
    }
    btnJoinSubmit.disabled = true;
    showJoinError('');
    try {
      const res = await NET.joinLobby(code, name);
      closeJoinModal();
      lobbySelectedSlot = res.mySlot;
      if (!res.rejoin) {
        openLobbyScreen();
        renderLobbyScreen(res.lobby);
      }
    } catch (err) {
      showJoinError(err.message || t('err_join_lobby'));
    } finally {
      btnJoinSubmit.disabled = false;
    }
  }

  // Subscribe to Multiplayer Server events
  if (NET) {
    NET.on('lobbyState', (lobby) => {
      if (!lobby || lobby.inGame) return;
      renderLobbyScreen(lobby);
    });

    NET.on('lobbyLeft', () => {
      closeLobbyScreenToMenu();
    });

    NET.on('gameStart', ({ seed, config, mySlot, isHost, code, rejoin }) => {
      // If guest auto-reconnected mid-match while already on the game screen, keep current view & fog!
      if (rejoin && window.AOE_MAP_VIEW && typeof window.AOE_MAP_VIEW.isOpen === 'function' && window.AOE_MAP_VIEW.isOpen()) {
        return;
      }
      window.AOE_LAST_MATCH_CONFIG = config;
      window.AOE_MAP_VIEW.open(config, {
        mode: isHost ? 'host' : 'guest',
        mySlot,
        seed,
        roomCode: code,
      });
    });
  }

  if (btnScanHosts) {
    btnScanHosts.addEventListener('click', () => scanForActiveHosts());
  }

  if (btnLobbyReady) {
    btnLobbyReady.addEventListener('click', () => {
      if (!NET || !currentLobbyState || NET.isHost()) return;
      const me = (currentLobbyState.players || []).find((p) => p.slot === NET.getMySlot());
      const nextReady = !(me && me.ready);
      NET.setReady(nextReady);
    });
  }

  // Wire up static buttons
  btnRandomizeAi.addEventListener('click', () => store.randomizeAiSocieties());
  btnPickRandomSociety.addEventListener('click', () => {
    store.setPlayerSociety(store.getState().selectedSlot, 'random');
  });
  btnReset.addEventListener('click', () => store.resetDefaults());
  btnStartGame.addEventListener('click', startMatch);
  btnCreateLobby.addEventListener('click', handleCreateLobby);
  btnEnterCode.addEventListener('click', () => openJoinModal(''));
  if (chkTeamMode) {
    chkTeamMode.addEventListener('change', () => store.setTeamMode(chkTeamMode.checked));
  }
  if (chkLobbyTeamMode) {
    chkLobbyTeamMode.addEventListener('change', () => {
      if (NET && NET.isHost()) NET.updateSettings({ teamMode: chkLobbyTeamMode.checked });
    });
  }

  // Enter Code Modal controls
  btnJoinCancel.addEventListener('click', closeJoinModal);
  btnJoinSubmit.addEventListener('click', handleSubmitJoinCode);
  elJoinModal.addEventListener('click', (e) => {
    if (e.target === elJoinModal) closeJoinModal();
  });
  elJoinCodeInput.addEventListener('input', () => {
    elJoinCodeInput.value = elJoinCodeInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  });
  [elJoinPlayerName, elJoinCodeInput].forEach((inp) => {
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleSubmitJoinCode();
    });
  });

  // Multiplayer Lobby Room controls
  btnCopyCode.addEventListener('click', () => {
    const code = NET ? NET.getRoomCode() : '';
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    btnCopyCode.textContent = t('copied');
    setTimeout(() => {
      btnCopyCode.textContent = t('copy_code');
    }, 1500);
  });

  btnCopyLink.addEventListener('click', () => {
    const code = NET ? NET.getRoomCode() : '';
    if (!code) return;
    const url = `${window.location.origin}${window.location.pathname}?join=${encodeURIComponent(code)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    btnCopyLink.textContent = t('link_copied');
    setTimeout(() => {
      btnCopyLink.textContent = t('copy_link');
    }, 1500);
  });

  btnLeaveLobby.addEventListener('click', () => {
    if (NET) NET.leaveLobby();
    closeLobbyScreenToMenu();
  });

  btnLobbyRandomSociety.addEventListener('click', () => {
    if (!NET || !currentLobbyState) return;
    NET.updatePlayer(lobbySelectedSlot, { societyId: 'random' });
  });

  btnLobbyRandomizeAi.addEventListener('click', () => {
    if (NET && NET.isHost()) NET.updateSettings({ randomizeAi: true });
  });

  chkLobbyFillAi.addEventListener('change', () => {
    if (NET && NET.isHost()) NET.updateSettings({ fillAi: chkLobbyFillAi.checked });
  });

  btnLobbyStart.addEventListener('click', () => {
    if (!NET || !NET.isHost() || !currentLobbyState) return;
    if ((currentLobbyState.players || []).length < 2) return;
    const seed = Math.floor(Math.random() * 0xffffffff) >>> 0;
    const config = buildMultiplayerMatchConfig(currentLobbyState);
    NET.startMatch(seed, config);
  });

  // Wire up Game Mode selection button & picker modal
  if (btnSelectGameMode) btnSelectGameMode.addEventListener('click', () => openGameModeModal('menu'));
  if (btnLobbySelectGameMode) btnLobbySelectGameMode.addEventListener('click', () => openGameModeModal('lobby'));
  if (btnCloseGameMode) btnCloseGameMode.addEventListener('click', closeGameModeModal);
  if (btnCloseGameModeFooter) btnCloseGameModeFooter.addEventListener('click', closeGameModeModal);
  if (elGameModeModal) {
    elGameModeModal.addEventListener('click', (e) => {
      if (e.target === elGameModeModal) closeGameModeModal();
    });
  }

  // Wire up Rules & Perks modal controls
  btnOpenRules.addEventListener('click', () => openRulesModal('gameplay'));
  btnCloseRules.addEventListener('click', closeRulesModal);
  btnCloseRulesFooter.addEventListener('click', closeRulesModal);
  elRulesModal.addEventListener('click', (e) => {
    if (e.target === elRulesModal) closeRulesModal();
  });
  elRulesTabs.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('.rules-tab');
    if (tabBtn && tabBtn.dataset.tab) {
      renderRulesTab(tabBtn.dataset.tab);
    }
  });
  // Wire up Release Notes modal controls
  if (btnOpenReleaseNotes) btnOpenReleaseNotes.addEventListener('click', openReleaseNotesModal);
  if (elVersionPill) elVersionPill.addEventListener('click', openReleaseNotesModal);
  if (btnCloseRelease) btnCloseRelease.addEventListener('click', closeReleaseNotesModal);
  if (btnCloseReleaseFooter) btnCloseReleaseFooter.addEventListener('click', closeReleaseNotesModal);
  if (elReleaseModal) {
    elReleaseModal.addEventListener('click', (e) => {
      if (e.target === elReleaseModal) closeReleaseNotesModal();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (elGameModeModal && !elGameModeModal.classList.contains('hidden')) closeGameModeModal();
      else if (elReleaseModal && !elReleaseModal.classList.contains('hidden')) closeReleaseNotesModal();
      else if (!elRulesModal.classList.contains('hidden')) closeRulesModal();
      else if (!elJoinModal.classList.contains('hidden')) closeJoinModal();
    }
  });

  // Initial render & subscribe
  store.subscribe(renderAll);
  renderAll(store.getState());
  if (I18N) {
    I18N.bindLanguageButtons();
    I18N.subscribe(() => {
      renderAll(store.getState());
      if (currentLobbyState && !elLobbyScreen.classList.contains('hidden')) {
        renderLobbyScreen(currentLobbyState);
      }
      if (!elRulesModal.classList.contains('hidden')) {
        renderRulesTab(activeRulesTab);
      }
      if (elReleaseModal && !elReleaseModal.classList.contains('hidden')) {
        renderReleaseNotes();
      }
      if (elGameModeModal && !elGameModeModal.classList.contains('hidden')) {
        renderGameModeModal();
      }
    });
  }

  // Auto-open Enter Code modal if URL includes ?join=CODE
  const urlJoinCode = new URLSearchParams(window.location.search).get('join');
  if (urlJoinCode) {
    openJoinModal(urlJoinCode);
  }
})();
