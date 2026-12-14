/**
 * Single source of truth for the Main Menu match configuration.
 * Designed so the upcoming 2D game engine can directly consume `getMatchConfig()`.
 */
window.AOE_STATE = (function () {
  const { MIN_PLAYERS, MAX_PLAYERS, PLAYER_COLORS, SOCIETIES } = window.AOE_DATA;

  const I18N = window.AOE_I18N;

  function getSocietyDisplayName(societyId) {
    if (I18N) return I18N.societyName(societyId);
    if (societyId === 'random') return 'Random';
    const soc = SOCIETIES.find((s) => s.id === societyId);
    return soc ? soc.name : 'Empire';
  }

  function getDefaultHumanName() {
    return I18N ? I18N.t('player_n', { n: 1 }) : 'Player 1';
  }

  function createDefaultPlayers() {
    const defaultClans = [
      'rome', 'china', 'egypt', 'france', 'england',
      'mongolia', 'greece', 'persia', 'india', 'mali',
    ];
    return Array.from({ length: MAX_PLAYERS }, (_, i) => {
      const socId = defaultClans[i % defaultClans.length];
      return {
        slot: i + 1,
        name: i === 0 ? getDefaultHumanName() : getSocietyDisplayName(socId),
        customName: false,
        isHuman: i === 0,
        societyId: socId,
        colorId: PLAYER_COLORS[i % PLAYER_COLORS.length].id,
        team: (i % 2) + 1, // Balanced default teams (1, 2, 1, 2, ...) when Team Mode is turned on
      };
    });
  }

  function createDefaultState() {
    return {
      playerCount: 4,
      worldSize: 'medium',
      gameMode: 'classic',
      revolutionBossSlot: 1,
      aiDifficulty: 'medium',
      mapType: 'hills',
      teamMode: false,
      selectedSlot: 1, // Which player slot the civilization gallery edits
      players: createDefaultPlayers(),
    };
  }

  let state = createDefaultState();
  const listeners = new Set();

  function notify() {
    listeners.forEach((fn) => fn(state));
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    return state;
  }

  function setPlayerCount(count) {
    const minP = state.gameMode === 'revolution' ? Math.max(2, MIN_PLAYERS) : MIN_PLAYERS;
    const clamped = Math.max(minP, Math.min(MAX_PLAYERS, Number(count) || 2));
    state.playerCount = clamped;
    if (state.selectedSlot > clamped) {
      state.selectedSlot = 1;
    }
    if ((state.revolutionBossSlot || 1) > clamped) {
      state.revolutionBossSlot = 1;
    }
    notify();
  }

  function setWorldSize(sizeId) {
    state.worldSize = sizeId;
    notify();
  }

  function setGameMode(modeId) {
    state.gameMode = modeId === 'deathmatch' ? 'deathmatch' : modeId === 'revolution' ? 'revolution' : 'classic';
    if (state.gameMode === 'revolution') {
      if (state.playerCount < 2) state.playerCount = 2;
      if (!state.revolutionBossSlot || state.revolutionBossSlot > state.playerCount) {
        state.revolutionBossSlot = 1;
      }
    }
    notify();
  }

  function setRevolutionBossSlot(slot) {
    const clamped = Math.max(1, Math.min(state.playerCount, Number(slot) || 1));
    state.revolutionBossSlot = clamped;
    notify();
  }

  function setAiDifficulty(diffId) {
    state.aiDifficulty = diffId;
    notify();
  }

  function setMapType(mapId) {
    state.mapType = mapId;
    notify();
  }

  function setTeamMode(enabled) {
    state.teamMode = Boolean(enabled);
    notify();
  }

  function setPlayerTeam(slot, teamNum) {
    const player = state.players.find((p) => p.slot === slot);
    if (player) {
      player.team = Math.max(1, Math.min(5, Number(teamNum) || 1));
      notify();
    }
  }

  function setSelectedSlot(slot) {
    if (slot >= 1 && slot <= state.playerCount && state.selectedSlot !== slot) {
      state.selectedSlot = slot;
      notify();
    }
  }

  function setPlayerSociety(slot, societyId) {
    const player = state.players.find((p) => p.slot === slot);
    if (player) {
      player.societyId = societyId;
      if (!player.isHuman && !player.customName) {
        player.name = getSocietyDisplayName(societyId);
      }
      notify();
    }
  }

  function setPlayerColor(slot, colorId) {
    const player = state.players.find((p) => p.slot === slot);
    if (!player) return;
    // Swap if another active player already holds this color
    const other = state.players.find((p) => p.slot !== slot && p.colorId === colorId);
    if (other) {
      other.colorId = player.colorId;
    }
    player.colorId = colorId;
    notify();
  }

  function setPlayerName(slot, name) {
    const player = state.players.find((p) => p.slot === slot);
    if (player) {
      player.name = name;
      const trimmed = (name || '').trim();
      if (player.isHuman) {
        player.customName = trimmed.length > 0 && trimmed !== getDefaultHumanName();
      } else {
        player.customName =
          trimmed.length > 0 && trimmed !== getSocietyDisplayName(player.societyId);
      }
    }
  }

  // Update non-custom default player/AI names when language switches
  if (I18N) {
    I18N.subscribe(() => {
      state.players.forEach((p) => {
        if (!p.customName) {
          p.name = p.isHuman ? getDefaultHumanName() : getSocietyDisplayName(p.societyId);
        }
      });
      notify();
    });
  }

  function randomizeAiSocieties() {
    const pool = [...SOCIETIES].map((s) => s.id);
    for (let i = 1; i < state.playerCount; i++) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      state.players[i].societyId = pick;
      if (!state.players[i].customName) {
        state.players[i].name = getSocietyDisplayName(pick);
      }
    }
    notify();
  }

  function resetDefaults() {
    state = createDefaultState();
    notify();
  }

  /**
   * Resolves any 'random' society picks into concrete society IDs
   * and returns a clean payload ready for the future 2D game engine.
   */
  function getMatchConfig() {
    const mode = state.gameMode || 'classic';
    const isRev = mode === 'revolution';
    const revBossSlot = isRev
      ? Math.max(1, Math.min(state.playerCount, state.revolutionBossSlot || 1))
      : null;
    const effectiveTeamMode = isRev ? true : Boolean(state.teamMode);
    const activePlayers = state.players.slice(0, state.playerCount).map((p) => {
      let resolvedSocietyId = p.societyId;
      if (resolvedSocietyId === 'random') {
        resolvedSocietyId = SOCIETIES[Math.floor(Math.random() * SOCIETIES.length)].id;
      }
      const society = SOCIETIES.find((s) => s.id === resolvedSocietyId) || SOCIETIES[0];
      const color = PLAYER_COLORS.find((c) => c.id === p.colorId) || PLAYER_COLORS[0];
      const rawName = (p.name || '').trim();
      const resolvedName = p.isHuman
        ? rawName || getDefaultHumanName()
        : p.customName && rawName
        ? rawName
        : getSocietyDisplayName(society.id);
      return {
        slot: p.slot,
        name: resolvedName,
        control: p.isHuman ? 'human' : 'ai',
        team: isRev ? (p.slot === revBossSlot ? 1 : 2) : effectiveTeamMode ? p.team || 1 : null,
        society: {
          id: society.id,
          name: getSocietyDisplayName(society.id),
          perk: I18N ? I18N.societyPerk(society.id) : society.perk || '',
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
      playerCount: state.playerCount,
      worldSize: state.worldSize,
      gameMode: mode,
      revolutionBossSlot: revBossSlot,
      aiDifficulty: state.aiDifficulty,
      mapType: state.mapType,
      teamMode: effectiveTeamMode,
      players: activePlayers,
    };
  }

  return {
    subscribe,
    getState,
    setPlayerCount,
    setWorldSize,
    setGameMode,
    setRevolutionBossSlot,
    setAiDifficulty,
    setMapType,
    setTeamMode,
    setPlayerTeam,
    setSelectedSlot,
    setPlayerSociety,
    setPlayerColor,
    setPlayerName,
    randomizeAiSocieties,
    resetDefaults,
    getMatchConfig,
  };
})();
