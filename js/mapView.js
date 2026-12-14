/**
 * Interactive 2D World Map Viewer, Top-Right Minimap, HUD Counters,
 * Left-Side Build Menu, Base/Villager/Troop Controls & Combat Rendering.
 */
window.AOE_MAP_VIEW = (function () {
  const { TERRAIN, generateWorld, revealCircle, getTerrainInfo } = window.AOE_WORLD_GEN;
  const { BUILDINGS, UNIT_TYPES } = window.AOE_DATA;
  const SIM = window.AOE_GAME_SIM;
  const I18N = window.AOE_I18N;
  const t = (k, v) => (I18N ? I18N.t(k, v) : k);

  const FIXED_VISIBLE_TILE_AREA = 2500;
  const MIN_ZOOM = 1.0;
  const MAX_ZOOM = 2.6;
  const DRAG_THRESHOLD_PX = 6;

  // Color tables: deeper/darker shade = higher altitude
  const LAND_PALETTE = {
    1: [168, 194, 118],
    2: [134, 166, 89],
    3: [99, 132, 62],
    4: [69, 100, 43],
    5: [49, 75, 29],
    6: [36, 56, 22],
  };

  const HILL_PALETTE = {
    3: [108, 138, 67],
    4: [76, 106, 46],
    5: [49, 74, 29],
    6: [36, 56, 22],
  };

  const MOUNTAIN_PALETTE = {
    4: [108, 106, 101],
    5: [74, 73, 71],
    6: [43, 44, 46],
  };

  const MARSH_PALETTE = {
    1: [113, 130, 79],
    2: [86, 102, 59],
    3: [66, 80, 45],
  };

  const RIVER_RGB = [43, 110, 166];
  const SWAMP_WATER_RGB = [50, 88, 82];
  const SHORE_RGB = [196, 179, 132];
  const FOG_RGB = [16, 14, 11];

  function rgbCss(rgb) {
    return `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
  }

  function getTileRgb(terrainType, elevation) {
    if (window.AOE_RENDER_SPRITES && window.AOE_RENDER_SPRITES.TERRAIN_PALETTES) {
      const P = window.AOE_RENDER_SPRITES.TERRAIN_PALETTES;
      switch (terrainType) {
        case TERRAIN.RIVER:
          return P.river;
        case TERRAIN.SWAMP_WATER:
          return P.swampWater;
        case TERRAIN.SHORE:
          return P.shore;
        case TERRAIN.SWAMP_MARSH:
          return P.marsh[elevation] || P.marsh[1];
        case TERRAIN.HILL:
          return P.hill[elevation] || P.hill[3];
        case TERRAIN.MOUNTAIN:
          return P.mountain[elevation] || P.mountain[5];
        case TERRAIN.FOREST:
        case TERRAIN.LAND:
        default:
          return P.land[elevation] || P.land[1];
      }
    }
    switch (terrainType) {
      case TERRAIN.RIVER:
        return RIVER_RGB;
      case TERRAIN.SWAMP_WATER:
        return SWAMP_WATER_RGB;
      case TERRAIN.SHORE:
        return SHORE_RGB;
      case TERRAIN.SWAMP_MARSH:
        return MARSH_PALETTE[elevation] || MARSH_PALETTE[1];
      case TERRAIN.HILL:
        return HILL_PALETTE[elevation] || HILL_PALETTE[3];
      case TERRAIN.MOUNTAIN:
        return MOUNTAIN_PALETTE[elevation] || MOUNTAIN_PALETTE[5];
      case TERRAIN.FOREST:
      case TERRAIN.LAND:
      default:
        return LAND_PALETTE[elevation] || LAND_PALETTE[1];
    }
  }

  // DOM References
  let elGameScreen = null;
  let elMenuScreen = null;
  let worldCanvas = null;
  let worldCtx = null;
  let minimapCanvas = null;
  let minimapCtx = null;

  let elHudMapMeta = null;
  let elHudTileInfo = null;
  let elResWood = null;
  let elResIron = null;
  let elResGold = null;
  let elResFood = null;
  let elResUpkeep = null;
  let elResPop = null;
  let elHudMatchClock = null;
  let btnNetDiag = null;
  let elNetDiagDot = null;
  let elNetDiagLabel = null;
  let elNetDiagModal = null;
  let elNetDiagGrid = null;
  let elNetDiagLog = null;
  let lastClockSec = -1;
  let elPopBoardList = null;

  // Build menu, Tribute menu & tablet touch controls
  let btnOpenBuild = null;
  let btnBoxSelect = null;
  let btnOpenTribute = null;
  let elBuildMenu = null;
  let btnBuildBack = null;
  let elBuildList = null;
  let elTributeMenu = null;
  let btnTributeBack = null;
  let elTributeAllies = null;
  let elTributeAmounts = null;
  let elTributeResGrid = null;
  let elTributeFeedback = null;
  let elTributeToast = null;
  let tributeTargetSlot = null;
  let tributeAmountMode = '25';
  let lastSeenTributeId = 0;
  let tributeToastTimer = null;
  let tributeFeedbackTimer = null;
  let elPlacementBanner = null;
  let elPlacementText = null;
  let btnConfirmPlace = null;
  let btnMultiPlace = null;
  let btnCancelPlace = null;

  // Villager popup
  let elVillagerPopup = null;
  let elVpopTitle = null;
  let elVpopBadge = null;
  let elVpopHpFill = null;
  let elVpopHp = null;
  let elVpopStatus = null;
  let elVpopActions = null;
  let elVpopHint = null;
  let btnVpopGo = null;
  let btnVpopMineGold = null;
  let btnVpopChop = null;
  let btnVpopBerries = null;
  let btnVpopFarm = null;
  let btnVpopMine = null;
  let elVpopTrainDivider = null;
  let btnVpopTrainMiner = null;
  let btnVpopTrainMelee = null;
  let btnVpopTrainArcher = null;
  let btnVpopTrainCavalry = null;
  let btnVpopTrainKnight = null;
  let btnVpopTrainChariot = null;
  let btnVpopTrainSpartan = null;
  let btnVpopTrainElephant = null;
  let btnVpopTrainPriest = null;
  let btnVpopStop = null;

  // Building popup (Base + all other buildings)
  let elBasePopup = null;
  let elBpopTitle = null;
  let elBpopHp = null;
  let elBpopStatus = null;
  let elBpopActions = null;
  let btnBpopAddVillager = null;
  let btnBpopTrain1 = null;
  let btnBpopTrain2 = null;
  let btnBpopRepair = null;
  let btnBpopMove = null;

  // Troop popup
  let elTroopPopup = null;
  let elTpopTitle = null;
  let elTpopOwner = null;
  let elTpopHpFill = null;
  let elTpopHp = null;
  let elTpopDmg = null;
  let elTpopRange = null;
  let elTpopPop = null;
  let elTpopStats = null;
  let elTpopActions = null;
  let elTpopHint = null;
  let btnTpopGo = null;
  let btnTpopAttack = null;
  let btnTpopStop = null;

  // Squad UI
  let elSquadPanel = null;
  let elSqTitle = null;
  let elSqCount = null;
  let elSqSummary = null;
  let elSqAssignRow = null;
  let elSqKeyGrid = null;
  let btnSqGo = null;
  let btnSqAttack = null;
  let btnSqStop = null;
  let btnSqDisband = null;
  let elSqHint = null;
  let elSquadBar = null;

  // Top/Minimap/Exit/GameOver buttons
  let btnToggleFog = null;
  let btnNewSeed = null;
  let btnZoomIn = null;
  let btnZoomOut = null;
  let btnResetCam = null;
  let btnExitGame = null;

  let elExitModal = null;
  let btnExitYes = null;
  let btnExitNo = null;

  let elGameOverModal = null;
  let elGameOverCard = null;
  let elGameOverEyebrow = null;
  let elGameOverTitle = null;
  let elGameOverReason = null;
  let elGameOverStats = null;
  let btnGameOverStats = null;
  let btnGameOverMenu = null;
  let btnGameOverReplay = null;

  let elMatchStatsModal = null;
  let elStatsHeroCards = null;
  let elStatsTabs = null;
  let elStatsBody = null;
  let btnCloseStats = null;
  let btnStatsBack = null;
  let btnStatsMenu = null;
  let activeStatsTab = 'overview';

  // Offscreen minimap buffer (reused in place — zero per-frame allocations)
  let minimapBuffer = null;
  let minimapBufferCtx = null;
  let minimapImageData = null;
  let minimapDirty = false;
  let minimapFullDirty = true;
  let lastMinimapRebuildTime = 0;
  const MINIMAP_REBUILD_INTERVAL_MS = 180;
  const minimapSlotColors = new Array(16);

  // Saltline-inspired Hardware Quality Tier & Dynamic Resolution Scaler (DRS)
  const isAuditRun =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('audit');

  function detectHardwareProfile() {
    if (isAuditRun) return { tier: 'audit', maxDpr: 2.0 };
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const isMobile =
      /Android|iPhone|iPad|Mobile/i.test(ua) ||
      (typeof navigator !== 'undefined' &&
        navigator.maxTouchPoints > 1 &&
        Math.min(window.screen.width, window.screen.height) < 900);
    if (isMobile) return { tier: 'low', maxDpr: 1.15 };

    let gpu = '';
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (gl) {
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      }
    } catch (_) {}

    if (/SwiftShader|llvmpipe|Software|Mali|Adreno|PowerVR/i.test(gpu) || (/Intel/i.test(gpu) && !/Arc/i.test(gpu))) {
      return { tier: 'medium', maxDpr: 1.35 };
    }
    return { tier: 'high', maxDpr: 1.75 };
  }

  const hwProfile = detectHardwareProfile();
  const dynRes = {
    enabled: !isAuditRun,
    scale: 1.0,
    accMs: 0,
    samples: 0,
    settleSec: 3.0,
    upWaitSec: 4.0,
    upDelaySec: 4.0,
  };

  function updateDynamicRes(workMs, dtSec) {
    if (!dynRes.enabled || dtSec > 0.5) return;
    dynRes.settleSec -= dtSec;
    dynRes.upWaitSec -= dtSec;
    if (dynRes.settleSec > 0) {
      dynRes.accMs = 0;
      dynRes.samples = 0;
      return;
    }
    dynRes.accMs += workMs;
    dynRes.samples++;
    if (dynRes.samples < 45) return;

    const avgWork = dynRes.accMs / dynRes.samples;
    dynRes.accMs = 0;
    dynRes.samples = 0;

    let nextScale = dynRes.scale;
    if (avgWork > 14.5 && nextScale > 0.7) {
      nextScale = avgWork > 24 ? Math.max(0.7, nextScale - 0.15) : Math.max(0.7, nextScale - 0.1);
      dynRes.upDelaySec = Math.min(60, dynRes.upDelaySec * 2);
      dynRes.upWaitSec = dynRes.upDelaySec;
    } else if (avgWork < 9.5 && nextScale < 1.0 && dynRes.upWaitSec <= 0) {
      nextScale = Math.min(1.0, nextScale + 0.1);
      dynRes.upWaitSec = 3.0;
    } else if (avgWork < 9.5 && nextScale >= 1.0) {
      dynRes.upDelaySec = 4.0;
    }

    nextScale = Math.round(nextScale * 100) / 100;
    if (nextScale !== dynRes.scale) {
      dynRes.scale = nextScale;
      dynRes.settleSec = 1.5;
      resizeCanvas();
    }
  }

  // Runtime state
  let isActive = false;
  let currentConfig = null;
  let world = null;
  let sim = null;
  let mySlot = 1;
  let netMode = 'single'; // 'single' | 'host' | 'guest'
  let roomCode = null;
  let lastSnapshotSentAt = 0;
  const SNAPSHOT_INTERVAL_MS = 110; // ~9Hz adaptive snapshot cadence (prevents WebRTC SCTP congestion)
  let netUnsubscribers = [];
  let fogEnabled = false;
  let camera = { x: 0, y: 0, zoom: MIN_ZOOM };
  let baseTilePx = 22;

  let placingBuildingType = null; // null | building id
  let relocatingBuildingId = null; // null | existing building id being moved
  let multiPlaceMode = false; // tablet toggle equivalent of Shift+click multi-build
  let boxSelectMode = false; // tablet toggle equivalent of right-click box-drag
  let movingVillagerId = null; // null | unit id waiting for a click-to-go/attack destination
  let movingSquadMode = false; // true when Squad Go/Attack button is awaiting map click destination
  let lastOwnUnitClick = null; // { time, unitId, unitType, x, y } for double-click same-type squading
  let movingCommandMode = 'go'; // 'go' (attack anything seen on way) | 'attack' (ignore all until dest)
  let hoverWorld = { x: 0, y: 0, valid: false };
  let lastPointerType =
    typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches
      ? 'touch'
      : 'mouse';
  const activePointers = new Map(); // pointerId -> { x, y, pointerType }
  let primaryPointerId = null;
  let isPinching = false;
  let pinchStartDist = 0;
  let pinchStartZoom = MIN_ZOOM;
  let pinchAnchorWorld = { tx: 0, ty: 0 };
  let isDraggingBuildGhost = false;
  let pointerDownOnMap = false;
  let isDraggingMap = false;
  let dragStart = { x: 0, y: 0, camX: 0, camY: 0 };
  let rightDownOnMap = false;
  let isBoxSelecting = false;
  let boxStartScreen = { x: 0, y: 0 };
  let boxCurScreen = { x: 0, y: 0 };
  let isDraggingMinimap = false;
  let minimapPointerId = null;
  let rafId = null;
  let hostBgInterval = null;
  let lastFrameTime = 0;
  let lastUpkeepDisplaySec = -1;
  let lastSquadBarSig = '';
  let lastPopBoardHtml = '';

  function init() {
    elGameScreen = document.getElementById('game-screen');
    elMenuScreen = document.getElementById('menu-screen');
    worldCanvas = document.getElementById('world-canvas');
    worldCtx = worldCanvas.getContext('2d');
    minimapCanvas = document.getElementById('minimap-canvas');
    minimapCtx = minimapCanvas.getContext('2d');

    elHudMapMeta = document.getElementById('hud-map-meta');
    elHudTileInfo = document.getElementById('hud-tile-info');
    elResWood = document.getElementById('res-wood');
    elResIron = document.getElementById('res-iron');
    elResGold = document.getElementById('res-gold');
    elResFood = document.getElementById('res-food');
    elResUpkeep = document.getElementById('res-upkeep');
    elResPop = document.getElementById('res-pop');
    elHudMatchClock = document.getElementById('hud-match-clock');
    btnNetDiag = document.getElementById('btn-net-diag');
    elNetDiagDot = document.getElementById('net-diag-dot');
    elNetDiagLabel = document.getElementById('net-diag-label');
    elNetDiagModal = document.getElementById('net-diag-modal');
    elNetDiagGrid = document.getElementById('net-diag-grid');
    elNetDiagLog = document.getElementById('net-diag-log');

    const closeNetDiag = () => {
      if (elNetDiagModal) elNetDiagModal.classList.add('hidden');
    };
    const renderNetDiagModal = () => {
      if (!window.AOE_NET || !elNetDiagGrid || !elNetDiagLog) return;
      const d = window.AOE_NET.getDiagnostics();
      const kb = (b) => `${(Number(b || 0) / 1024).toFixed(1)} KB`;
      const pathMap = {
        host: 'LAN (host)',
        srflx: 'Internet Direct (STUN)',
        prflx: 'Internet Direct (NAT)',
        relay: 'Relay (TURN)',
        ws: 'WebSocket (/ws)',
      };
      const items = [
        [t('diag_match_time'), d.matchTime || '00:00'],
        [t('diag_transport'), `${(d.transport || 'ws').toUpperCase()} · ${d.role || 'idle'}`],
        [t('diag_path'), pathMap[d.candidateType] || d.candidateType || 'unknown'],
        [t('diag_ice'), `${d.iceState} / ${d.connState}`],
        [t('diag_rtt'), d.rttMs !== null ? `${d.rttMs} ms` : '—'],
        [t('diag_snap_size'), `${kb(d.lastSnapBytes)} (max ${kb(d.maxSnapBytes)})`],
        [t('diag_chunk_max'), `${kb(d.maxChunkBytes)} / sctp ${d.maxMessageSize ? kb(d.maxMessageSize) : 'auto'}`],
        [t('diag_drops'), `${d.droppedStateFrames} drop · ${d.reconnectCount} recon`],
      ];
      elNetDiagGrid.innerHTML = items
        .map(
          ([k, v]) =>
            `<div class="net-diag-cell"><span>${escapeHtml(k)}</span><strong>${escapeHtml(String(v))}</strong></div>`
        )
        .join('');
      const logs = window.AOE_NET.getRecentLogs(60);
      elNetDiagLog.textContent = logs.length
        ? logs
            .slice()
            .reverse()
            .map((e) => `[${e.mt}] ${e.cat.toUpperCase()} ${e.msg}${e.d ? ' ' + JSON.stringify(e.d) : ''}`)
            .join('\n')
        : t('diag_no_events');
    };

    if (btnNetDiag) {
      btnNetDiag.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!elNetDiagModal) return;
        renderNetDiagModal();
        elNetDiagModal.classList.remove('hidden');
      });
    }
    const btnCloseDiag1 = document.getElementById('btn-close-net-diag');
    const btnCloseDiag2 = document.getElementById('btn-close-net-diag-footer');
    const btnCopyDiag = document.getElementById('btn-copy-net-log');
    const btnDlDiag = document.getElementById('btn-download-net-log');
    const btnClrDiag = document.getElementById('btn-clear-net-log');
    if (btnCloseDiag1) btnCloseDiag1.addEventListener('click', closeNetDiag);
    if (btnCloseDiag2) btnCloseDiag2.addEventListener('click', closeNetDiag);
    if (elNetDiagModal) {
      elNetDiagModal.addEventListener('click', (e) => {
        if (e.target === elNetDiagModal) closeNetDiag();
      });
    }
    if (btnCopyDiag) {
      btnCopyDiag.addEventListener('click', async () => {
        if (!window.AOE_NET) return;
        const json = window.AOE_NET.exportLogJson();
        try {
          await navigator.clipboard.writeText(json);
        } catch (_) {
          const ta = document.createElement('textarea');
          ta.value = json;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        const orig = btnCopyDiag.textContent;
        btnCopyDiag.textContent = t('copied');
        setTimeout(() => {
          btnCopyDiag.textContent = orig;
        }, 1400);
      });
    }
    if (btnDlDiag) {
      btnDlDiag.addEventListener('click', () => {
        if (!window.AOE_NET) return;
        const json = window.AOE_NET.exportLogJson();
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `aoe-net-log-${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    }
    if (btnClrDiag) {
      btnClrDiag.addEventListener('click', () => {
        if (window.AOE_NET) window.AOE_NET.clearFlightLog();
        renderNetDiagModal();
      });
    }
    window._aoeRenderNetDiag = renderNetDiagModal;
    elPopBoardList = document.getElementById('pop-board-list');

    btnOpenBuild = document.getElementById('btn-open-build');
    btnBoxSelect = document.getElementById('btn-box-select');
    btnOpenTribute = document.getElementById('btn-open-tribute');
    elBuildMenu = document.getElementById('build-menu');
    btnBuildBack = document.getElementById('btn-build-back');
    elBuildList = document.getElementById('build-list');
    elTributeMenu = document.getElementById('tribute-menu');
    btnTributeBack = document.getElementById('btn-tribute-back');
    elTributeAllies = document.getElementById('tribute-allies');
    elTributeAmounts = document.getElementById('tribute-amounts');
    elTributeResGrid = document.getElementById('tribute-res-grid');
    elTributeFeedback = document.getElementById('tribute-feedback');
    elTributeToast = document.getElementById('tribute-toast');
    elPlacementBanner = document.getElementById('placement-banner');
    elPlacementText = document.getElementById('placement-text');
    btnConfirmPlace = document.getElementById('btn-confirm-place');
    btnMultiPlace = document.getElementById('btn-multi-place');
    btnCancelPlace = document.getElementById('btn-cancel-place');

    elVillagerPopup = document.getElementById('villager-popup');
    elVpopTitle = document.getElementById('vpop-title');
    elVpopBadge = document.getElementById('vpop-badge');
    elVpopHpFill = document.getElementById('vpop-hp-fill');
    elVpopHp = document.getElementById('vpop-hp');
    elVpopStatus = document.getElementById('vpop-status');
    elVpopActions = document.getElementById('vpop-actions');
    elVpopHint = document.getElementById('vpop-hint');
    btnVpopGo = document.getElementById('vpop-go');
    btnVpopMineGold = document.getElementById('vpop-mine-gold');
    btnVpopChop = document.getElementById('vpop-chop');
    btnVpopBerries = document.getElementById('vpop-berries');
    btnVpopFarm = document.getElementById('vpop-farm');
    btnVpopMine = document.getElementById('vpop-mine');
    elVpopTrainDivider = document.getElementById('vpop-train-divider');
    btnVpopTrainMiner = document.getElementById('vpop-train-miner');
    btnVpopTrainMelee = document.getElementById('vpop-train-melee');
    btnVpopTrainArcher = document.getElementById('vpop-train-archer');
    btnVpopTrainCavalry = document.getElementById('vpop-train-cavalry');
    btnVpopTrainKnight = document.getElementById('vpop-train-knight');
    btnVpopTrainChariot = document.getElementById('vpop-train-chariot');
    btnVpopTrainSpartan = document.getElementById('vpop-train-spartan');
    btnVpopTrainElephant = document.getElementById('vpop-train-elephant');
    btnVpopTrainPriest = document.getElementById('vpop-train-priest');
    btnVpopStop = document.getElementById('vpop-stop');

    elBasePopup = document.getElementById('base-popup');
    elBpopTitle = document.getElementById('bpop-title');
    elBpopHp = document.getElementById('bpop-hp');
    elBpopStatus = document.getElementById('bpop-status');
    elBpopActions = document.getElementById('bpop-actions');
    btnBpopAddVillager = document.getElementById('bpop-add-villager');
    btnBpopTrain1 = document.getElementById('bpop-train-1');
    btnBpopTrain2 = document.getElementById('bpop-train-2');
    btnBpopRepair = document.getElementById('bpop-repair');
    btnBpopMove = document.getElementById('bpop-move');

    elTroopPopup = document.getElementById('troop-popup');
    elTpopTitle = document.getElementById('tpop-title');
    elTpopOwner = document.getElementById('tpop-owner');
    elTpopHpFill = document.getElementById('tpop-hp-fill');
    elTpopHp = document.getElementById('tpop-hp');
    elTpopDmg = document.getElementById('tpop-dmg');
    elTpopRange = document.getElementById('tpop-range');
    elTpopPop = document.getElementById('tpop-pop');
    elTpopStats = document.getElementById('tpop-stats');
    elTpopActions = document.getElementById('tpop-actions');
    elTpopHint = document.getElementById('tpop-hint');
    btnTpopGo = document.getElementById('tpop-go');
    btnTpopAttack = document.getElementById('tpop-attack');
    btnTpopStop = document.getElementById('tpop-stop');

    elSquadPanel = document.getElementById('squad-panel');
    elSqTitle = document.getElementById('sq-title');
    elSqCount = document.getElementById('sq-count');
    elSqSummary = document.getElementById('sq-summary');
    elSqAssignRow = document.getElementById('sq-assign-row');
    elSqKeyGrid = document.getElementById('sq-key-grid');
    btnSqGo = document.getElementById('sq-go');
    btnSqAttack = document.getElementById('sq-attack');
    btnSqStop = document.getElementById('sq-stop');
    btnSqDisband = document.getElementById('sq-disband');
    elSqHint = document.getElementById('sq-hint');
    elSquadBar = document.getElementById('squad-bar');

    btnToggleFog = document.getElementById('btn-toggle-fog');
    btnNewSeed = document.getElementById('btn-new-seed');
    btnZoomIn = document.getElementById('btn-zoom-in');
    btnZoomOut = document.getElementById('btn-zoom-out');
    btnResetCam = document.getElementById('btn-reset-cam');
    btnExitGame = document.getElementById('btn-exit-game');

    elExitModal = document.getElementById('exit-modal');
    btnExitYes = document.getElementById('btn-exit-yes');
    btnExitNo = document.getElementById('btn-exit-no');

    elGameOverModal = document.getElementById('gameover-modal');
    elGameOverCard = document.getElementById('gameover-card');
    elGameOverEyebrow = document.getElementById('gameover-eyebrow');
    elGameOverTitle = document.getElementById('gameover-title');
    elGameOverReason = document.getElementById('gameover-reason');
    elGameOverStats = document.getElementById('gameover-stats');
    btnGameOverStats = document.getElementById('btn-gameover-stats');
    btnGameOverMenu = document.getElementById('btn-gameover-menu');
    btnGameOverReplay = document.getElementById('btn-gameover-replay');

    elMatchStatsModal = document.getElementById('match-stats-modal');
    elStatsHeroCards = document.getElementById('stats-hero-cards');
    elStatsTabs = document.getElementById('stats-tabs');
    elStatsBody = document.getElementById('stats-body');
    btnCloseStats = document.getElementById('btn-close-stats');
    btnStatsBack = document.getElementById('btn-stats-back');
    btnStatsMenu = document.getElementById('btn-stats-menu');

    minimapBuffer = document.createElement('canvas');
    minimapBufferCtx = minimapBuffer.getContext('2d');

    bindEvents();
  }

  function bindEvents() {
    window.addEventListener('resize', () => {
      if (!isActive) return;
      resizeCanvas();
      clampCamera();
      positionActivePopup();
    });

    if (window.AOE_FULLSCREEN) {
      window.AOE_FULLSCREEN.subscribe(() => {
        if (!isActive) return;
        resizeCanvas();
        clampCamera();
        positionActivePopup();
        requestAnimationFrame(() => {
          if (!isActive) return;
          resizeCanvas();
          clampCamera();
          positionActivePopup();
        });
      });
    }

    // Suppress native context menu across the entire game screen so right-click box-drag / long-press never triggers menus
    elGameScreen.addEventListener('contextmenu', (e) => e.preventDefault());

    // Prevent sticky focus on in-game HUD buttons (fixes tablet fullscreen virtual-keyboard prompts) + subtle UI click SFX
    elGameScreen.addEventListener(
      'click',
      (e) => {
        const btn = e.target && e.target.closest ? e.target.closest('button') : null;
        if (!btn) return;
        if (typeof btn.blur === 'function') btn.blur();
        if (window.AOE_AUDIO && !btn.classList.contains('btn-audio') && !btn.classList.contains('btn-fullscreen')) {
          window.AOE_AUDIO.play('click', { gain: 0.7 });
        }
      },
      true
    );

    // Prevent mouse Back/Forward side buttons (3 & 4) from kicking player out of an active match
    const blockBrowserNavMouse = (e) => {
      if (!isActive) return;
      if (e.button === 3 || e.button === 4) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('mousedown', blockBrowserNavMouse, true);
    window.addEventListener('mouseup', blockBrowserNavMouse, true);
    window.addEventListener('auxclick', blockBrowserNavMouse, true);

    // Prevent accidental horizontal trackpad swipe-back while allowing vertical scroll inside scrollable popups/menus
    elGameScreen.addEventListener(
      'wheel',
      (e) => {
        if (!isActive) return;
        const inScrollable =
          (elBuildMenu && elBuildMenu.contains(e.target)) ||
          (elTributeMenu && elTributeMenu.contains(e.target)) ||
          (elVillagerPopup && elVillagerPopup.contains(e.target)) ||
          (elBasePopup && elBasePopup.contains(e.target)) ||
          (elTroopPopup && elTroopPopup.contains(e.target)) ||
          (elSquadPanel && elSquadPanel.contains(e.target));
        if (Math.abs(e.deltaX) > 0 || !inScrollable) {
          if (e.target !== worldCanvas) e.preventDefault();
        }
      },
      { passive: false }
    );

    // Guard against accidental browser Back navigation kicking the player out mid-game
    window.addEventListener('popstate', () => {
      if (!isActive) return;
      try {
        history.pushState({ aoeInGame: true }, '');
      } catch (_) {}
    });

    // Guard against accidental refresh/close while a match is running
    window.addEventListener('beforeunload', (e) => {
      if (!isActive || (sim && sim.gameOver)) return;
      e.preventDefault();
      e.returnValue = '';
    });

    function beginPinchGesture() {
      const pts = Array.from(activePointers.values());
      if (pts.length < 2) return;
      const p1 = pts[0];
      const p2 = pts[1];
      const rect = worldCanvas.getBoundingClientRect();
      const midX = (p1.x + p2.x) * 0.5 - rect.left;
      const midY = (p1.y + p2.y) * 0.5 - rect.top;
      isPinching = true;
      pointerDownOnMap = false;
      isDraggingMap = false;
      isDraggingBuildGhost = false;
      rightDownOnMap = false;
      isBoxSelecting = false;
      worldCanvas.classList.remove('dragging');
      pinchStartDist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      pinchStartZoom = camera.zoom;
      pinchAnchorWorld = screenToTile(midX, midY);
    }

    // Unified PointerEvent handler (Desktop Mouse + Tablet Single-Finger Pan/Tap/Box-Select + Two-Finger Pinch Zoom)
    worldCanvas.addEventListener('pointerdown', (e) => {
      if (!isActive || !world) return;
      if (document.activeElement && document.activeElement !== document.body && document.activeElement.blur) {
        document.activeElement.blur();
      }
      lastPointerType = e.pointerType || 'mouse';
      try {
        worldCanvas.setPointerCapture(e.pointerId);
      } catch (_) {}

      activePointers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        pointerType: e.pointerType || 'mouse',
      });

      // Second touch pointer immediately enters smooth two-finger pinch-to-zoom
      if (activePointers.size >= 2 && e.pointerType !== 'mouse') {
        beginPinchGesture();
        return;
      }

      // Desktop right-click OR active Tablet Box-Select Mode -> draw squad box marquee
      if ((e.pointerType === 'mouse' && e.button === 2) || (boxSelectMode && (e.pointerType !== 'mouse' || e.button === 0))) {
        primaryPointerId = e.pointerId;
        rightDownOnMap = true;
        isBoxSelecting = false;
        boxStartScreen.x = e.clientX;
        boxStartScreen.y = e.clientY;
        boxCurScreen.x = e.clientX;
        boxCurScreen.y = e.clientY;
        return;
      }

      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;

      primaryPointerId = e.pointerId;
      pointerDownOnMap = true;
      isDraggingMap = false;
      isDraggingBuildGhost = false;
      dragStart.x = e.clientX;
      dragStart.y = e.clientY;
      dragStart.camX = camera.x;
      dragStart.camY = camera.y;

      // On touch during two-step placement, dragging directly on the preview ghost moves the ghost smoothly!
      if (e.pointerType === 'touch' && placingBuildingType && hoverWorld.valid) {
        const rect = worldCanvas.getBoundingClientRect();
        const { tx, ty } = screenToTile(e.clientX - rect.left, e.clientY - rect.top);
        const def = SIM.getBuildingDef(placingBuildingType);
        const grabR = (def ? def.radius : 1.0) + 1.6;
        if (Math.hypot(tx - hoverWorld.x, ty - hoverWorld.y) <= grabR) {
          isDraggingBuildGhost = true;
        }
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!isActive || !world) return;

      if (isDraggingMinimap && (minimapPointerId === null || e.pointerId === minimapPointerId)) {
        jumpToMinimapEvent(e);
        return;
      }

      if (activePointers.has(e.pointerId)) {
        activePointers.set(e.pointerId, {
          x: e.clientX,
          y: e.clientY,
          pointerType: e.pointerType || 'mouse',
        });
      }

      // Two-finger Pinch-to-Zoom anchored to midpoint
      if (isPinching && activePointers.size >= 2) {
        const pts = Array.from(activePointers.values());
        const p1 = pts[0];
        const p2 = pts[1];
        const curDist = Math.max(12, Math.hypot(p2.x - p1.x, p2.y - p1.y));
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pinchStartZoom * (curDist / pinchStartDist)));
        const rect = worldCanvas.getBoundingClientRect();
        const midX = (p1.x + p2.x) * 0.5 - rect.left;
        const midY = (p1.y + p2.y) * 0.5 - rect.top;
        camera.zoom = nextZoom;
        const tilePx = getTilePx();
        camera.x = pinchAnchorWorld.tx - (midX - rect.width / 2) / tilePx;
        camera.y = pinchAnchorWorld.ty - (midY - rect.height / 2) / tilePx;
        clampCamera();
        updateZoomButtons();
        positionActivePopup();
        return;
      }

      if (rightDownOnMap && e.pointerId === primaryPointerId) {
        boxCurScreen.x = e.clientX;
        boxCurScreen.y = e.clientY;
        const distPx = Math.hypot(e.clientX - boxStartScreen.x, e.clientY - boxStartScreen.y);
        if (!isBoxSelecting && distPx >= DRAG_THRESHOLD_PX) {
          isBoxSelecting = true;
        }
        return;
      }

      if (pointerDownOnMap && e.pointerId === primaryPointerId) {
        const distPx = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
        if (isDraggingBuildGhost && placingBuildingType) {
          const rect = worldCanvas.getBoundingClientRect();
          const { tx, ty } = screenToTile(e.clientX - rect.left, e.clientY - rect.top);
          hoverWorld.x = tx;
          hoverWorld.y = ty;
          hoverWorld.valid = true;
          updateTouchPlaceConfirmState();
          return;
        }
        // Forgiving drag threshold during placement / Go / touch tap so finger jitter never swallows taps
        const isTouch = e.pointerType === 'touch';
        const threshold =
          placingBuildingType || movingVillagerId || movingSquadMode
            ? isTouch
              ? 18
              : 14
            : isTouch
            ? 11
            : DRAG_THRESHOLD_PX;
        if (!isDraggingMap && distPx >= threshold) {
          isDraggingMap = true;
          worldCanvas.classList.add('dragging');
        }
        if (isDraggingMap) {
          const tilePx = getTilePx();
          let dx = (e.clientX - dragStart.x) / tilePx;
          let dy = (e.clientY - dragStart.y) / tilePx;
          if (window.AOE_VIEWPORT_3D && window.AOE_VIEWPORT_3D.isEnabled()) {
            const yaw = window.AOE_VIEWPORT_3D.getYaw();
            if (yaw !== 0) {
              const cosY = Math.cos(yaw);
              const sinY = Math.sin(yaw);
              const rx = dx * cosY - dy * sinY;
              const ry = dx * sinY + dy * cosY;
              dx = rx;
              dy = ry;
            }
          }
          camera.x = dragStart.camX - dx;
          camera.y = dragStart.camY - dy;
          clampCamera();
          positionActivePopup();
          if (!isTouch) {
            const rect = worldCanvas.getBoundingClientRect();
            const { tx, ty } = screenToTile(e.clientX - rect.left, e.clientY - rect.top);
            hoverWorld.x = tx;
            hoverWorld.y = ty;
            hoverWorld.valid = true;
          }
          return;
        }
      }

      if (e.target === worldCanvas && e.pointerType === 'mouse') {
        const rect = worldCanvas.getBoundingClientRect();
        const { tx, ty } = screenToTile(e.clientX - rect.left, e.clientY - rect.top);
        hoverWorld.x = tx;
        hoverWorld.y = ty;
        hoverWorld.valid = true;
        updateHoverInspector(e);
      }
    });

    function handlePointerRelease(e) {
      if (isDraggingMinimap && (minimapPointerId === null || e.pointerId === minimapPointerId)) {
        isDraggingMinimap = false;
        minimapPointerId = null;
      }

      const wasTracked = activePointers.delete(e.pointerId);

      // Clean exit from two-finger pinch without jumping camera when 1 finger stays down
      if (isPinching) {
        if (activePointers.size < 2) {
          isPinching = false;
          if (activePointers.size === 1) {
            const [remId, remPt] = activePointers.entries().next().value;
            primaryPointerId = remId;
            pointerDownOnMap = true;
            isDraggingMap = true;
            dragStart.x = remPt.x;
            dragStart.y = remPt.y;
            dragStart.camX = camera.x;
            dragStart.camY = camera.y;
          } else {
            primaryPointerId = null;
            pointerDownOnMap = false;
            isDraggingMap = false;
          }
        }
        return;
      }

      if (rightDownOnMap && e.pointerId === primaryPointerId) {
        const wasBox = isBoxSelecting;
        const wasBoxMode = boxSelectMode;
        rightDownOnMap = false;
        isBoxSelecting = false;
        primaryPointerId = null;

        if (wasBox) {
          if (wasBoxMode) setBoxSelectMode(false);
          finishRightClickBoxSelect();
        } else if (wasBoxMode) {
          // Small tap while Box Select mode is active: treat as single-tap box around finger or cancel
          const pad = 28;
          boxStartScreen.x = e.clientX - pad;
          boxStartScreen.y = e.clientY - pad;
          boxCurScreen.x = e.clientX + pad;
          boxCurScreen.y = e.clientY + pad;
          setBoxSelectMode(false);
          finishRightClickBoxSelect();
        } else {
          if (placingBuildingType || movingVillagerId || movingSquadMode) {
            cancelActiveMode();
          } else {
            handleMapRightClick(e);
          }
        }
        return;
      }

      if (pointerDownOnMap && e.pointerId === primaryPointerId) {
        const wasDrag = isDraggingMap;
        const wasGhostDrag = isDraggingBuildGhost;
        pointerDownOnMap = false;
        isDraggingMap = false;
        isDraggingBuildGhost = false;
        primaryPointerId = null;
        worldCanvas.classList.remove('dragging');

        if (!wasDrag && !wasGhostDrag && wasTracked && (e.pointerType !== 'mouse' || e.button === 0)) {
          handleMapLeftClick(e, e.pointerType === 'touch');
        }
      }
    }

    window.addEventListener('pointerup', handlePointerRelease);
    window.addEventListener('pointercancel', handlePointerRelease);

    // Mouse-wheel zoom in (capped at spawn-area MIN_ZOOM = 1.0)
    worldCanvas.addEventListener(
      'wheel',
      (e) => {
        if (!isActive || !world) return;
        e.preventDefault();
        const rect = worldCanvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        const beforeTile = screenToTile(mouseX, mouseY);
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, camera.zoom * factor));
        if (nextZoom === camera.zoom) return;
        camera.zoom = nextZoom;

        const tilePx = getTilePx();
        camera.x = beforeTile.tx - (mouseX - rect.width / 2) / tilePx;
        camera.y = beforeTile.ty - (mouseY - rect.height / 2) / tilePx;
        clampCamera();
        updateZoomButtons();
        positionActivePopup();
      },
      { passive: false }
    );

    // Top-right minimap click & touch-drag to jump POV
    minimapCanvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      try {
        minimapCanvas.setPointerCapture(e.pointerId);
      } catch (_) {}
      isDraggingMinimap = true;
      minimapPointerId = e.pointerId;
      jumpToMinimapEvent(e);
    });

    // Left-side Build button, Box-Select Mode toggle & Placement controls
    btnOpenBuild.addEventListener('click', (e) => {
      e.stopPropagation();
      openBuildMenu();
    });

    if (btnBoxSelect) {
      btnBoxSelect.addEventListener('click', (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        setBoxSelectMode(!boxSelectMode);
      });
    }

    btnBuildBack.addEventListener('click', (e) => {
      e.stopPropagation();
      closeBuildMenu();
    });

    if (btnOpenTribute) {
      btnOpenTribute.addEventListener('click', (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        openTributeMenu();
      });
    }
    if (btnTributeBack) {
      btnTributeBack.addEventListener('click', (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        closeTributeMenu();
      });
    }
    if (elTributeMenu) {
      elTributeMenu.addEventListener('pointerdown', (e) => e.stopPropagation());
    }
    if (elTributeAmounts) {
      elTributeAmounts.addEventListener('click', (e) => {
        const btn = e.target.closest('.tribute-amt-btn');
        if (!btn) return;
        e.stopPropagation();
        tributeAmountMode = btn.dataset.amt || '25';
        elTributeAmounts.querySelectorAll('.tribute-amt-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        renderTributePanel();
      });
    }
    if (elTributeResGrid) {
      elTributeResGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('.tribute-res-btn');
        if (!btn || btn.disabled) return;
        e.stopPropagation();
        const resType = btn.dataset.res;
        dispatchTribute(resType);
      });
    }

    if (btnConfirmPlace) {
      btnConfirmPlace.addEventListener('click', (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        confirmPendingBuildPlacement(multiPlaceMode);
      });
    }

    if (btnMultiPlace) {
      btnMultiPlace.addEventListener('click', (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        multiPlaceMode = !multiPlaceMode;
        btnMultiPlace.classList.toggle('active', multiPlaceMode);
        btnMultiPlace.setAttribute('aria-pressed', String(multiPlaceMode));
      });
    }

    btnCancelPlace.addEventListener('click', (e) => {
      e.stopPropagation();
      cancelActiveMode();
    });

    elBuildMenu.addEventListener('pointerdown', (e) => e.stopPropagation());
    elPlacementBanner.addEventListener('pointerdown', (e) => e.stopPropagation());

    // Villager / Miner "Go" click-to-move command
    btnVpopGo.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!sim || !sim.selectedUnitId) return;
      const v = SIM.getUnitById(sim, sim.selectedUnitId);
      if (!v || !SIM.isWorkerType(v.type)) return;
      startUnitGoMode(v);
    });

    // Miner "Mine Gold" action button
    if (btnVpopMineGold) {
      btnVpopMineGold.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!sim || !sim.selectedUnitId) return;
        const unitId = sim.selectedUnitId;
        if (netMode === 'guest') {
          window.AOE_NET.sendCommand('assign_miner', { unitId, task: 'mine_gold' });
          SIM.deselectAll(sim);
          hideAllPopups();
          return;
        }
        const res = SIM.assignMinerTask(sim, unitId, 'mine_gold');
        if (res.ok) {
          hideAllPopups();
          updateHudCounters();
        }
      });
    }

    // Villager action popup buttons
    const bindVillagerBtn = (btn, task) => {
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!sim || !sim.selectedUnitId) return;
        const unitId = sim.selectedUnitId;
        const u = SIM.getUnitById(sim, unitId);
        if (task === 'stop' && u && u.type === 'miner') {
          if (netMode === 'guest') {
            window.AOE_NET.sendCommand('assign_miner', { unitId, task: 'stop' });
            SIM.deselectAll(sim);
            hideAllPopups();
            return;
          }
          const res = SIM.assignMinerTask(sim, unitId, 'stop');
          if (res.ok) {
            hideAllPopups();
            updateHudCounters();
          }
          return;
        }
        if (netMode === 'guest') {
          window.AOE_NET.sendCommand('assign_villager', { unitId, task });
          SIM.deselectAll(sim);
          hideAllPopups();
          return;
        }
        const res = SIM.assignVillagerTask(sim, unitId, task);
        if (res.ok) {
          hideAllPopups();
          updateHudCounters();
        }
      });
    };
    bindVillagerBtn(btnVpopChop, 'chop');
    bindVillagerBtn(btnVpopBerries, 'berries');
    bindVillagerBtn(btnVpopFarm, 'farm');
    bindVillagerBtn(btnVpopMine, 'mine');
    bindVillagerBtn(btnVpopTrainMiner, 'train_miner');
    bindVillagerBtn(btnVpopTrainMelee, 'train_melee');
    bindVillagerBtn(btnVpopTrainArcher, 'train_archer');
    bindVillagerBtn(btnVpopTrainCavalry, 'train_cavalry');
    bindVillagerBtn(btnVpopTrainKnight, 'train_knight');
    bindVillagerBtn(btnVpopTrainChariot, 'train_chariot');
    bindVillagerBtn(btnVpopTrainSpartan, 'train_spartan');
    bindVillagerBtn(btnVpopTrainElephant, 'train_elephant');
    bindVillagerBtn(btnVpopTrainPriest, 'train_priest');
    bindVillagerBtn(btnVpopStop, 'stop');

    // Building popup buttons (Add Villager / Repair / Move)
    btnBpopAddVillager.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!sim || !sim.selectedBuildingId) return;
      if (netMode === 'guest') {
        window.AOE_NET.sendCommand('queue_villager', { buildingId: sim.selectedBuildingId });
        return;
      }
      const res = SIM.queueVillagerAtBase(sim, sim.selectedBuildingId);
      if (res.ok) {
        refreshBasePopup();
        updateHudCounters();
      }
    });

    const bindBpopTrainBtn = (btn) => {
      if (!btn) return;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!sim || !sim.selectedBuildingId) return;
        const taskKey = btn.dataset.taskKey;
        if (!taskKey) return;
        if (netMode === 'guest') {
          window.AOE_NET.sendCommand('queue_building_train', {
            buildingId: sim.selectedBuildingId,
            task: taskKey,
          });
          return;
        }
        const res = SIM.queueBuildingTrain(sim, mySlot, sim.selectedBuildingId, taskKey);
        if (res.ok) {
          refreshBasePopup();
          updateHudCounters();
        }
      });
    };
    bindBpopTrainBtn(btnBpopTrain1);
    bindBpopTrainBtn(btnBpopTrain2);

    if (btnBpopRepair) {
      btnBpopRepair.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!sim || !sim.selectedBuildingId) return;
        const b = SIM.getBuildingById(sim, sim.selectedBuildingId);
        if (!b || b.ownerSlot !== mySlot) return;
        if (netMode === 'guest') {
          window.AOE_NET.sendCommand('repair_building', { buildingId: b.id });
          return;
        }
        const res = SIM.commandRepairBuilding(sim, mySlot, b.id);
        if (res.ok) {
          refreshBasePopup();
          updateHudCounters();
        } else if (res.reason) {
          sim.floatingTexts.push({
            x: b.x,
            y: b.y - b.radius - 0.5,
            text: res.reason,
            color: '#ff8a7a',
            age: 0,
            duration: 1.4,
          });
          if (window.AOE_AUDIO) window.AOE_AUDIO.play('error');
        }
      });
    }

    if (btnBpopMove) {
      btnBpopMove.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!sim || !sim.selectedBuildingId) return;
        const b = SIM.getBuildingById(sim, sim.selectedBuildingId);
        if (!b || b.ownerSlot !== mySlot || b.underConstruction || b.relocating) return;
        startRelocateBuilding(b);
      });
    }

    // Troop popup buttons (Go = move & fight anything seen; Attack = ignore all until destination)
    btnTpopGo.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!sim || !sim.selectedUnitId) return;
      const u = SIM.getUnitById(sim, sim.selectedUnitId);
      if (!u || u.ownerSlot !== mySlot) return;
      startUnitGoMode(u, 'go');
    });

    btnTpopAttack.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!sim || !sim.selectedUnitId) return;
      const u = SIM.getUnitById(sim, sim.selectedUnitId);
      if (!u || u.ownerSlot !== mySlot) return;
      startUnitGoMode(u, 'attack');
    });

    btnTpopStop.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!sim || !sim.selectedUnitId) return;
      if (netMode === 'guest') {
        window.AOE_NET.sendCommand('stop_unit', { unitId: sim.selectedUnitId });
      } else {
        SIM.stopMilitaryUnit(sim, sim.selectedUnitId);
      }
      refreshTroopPopup();
    });

    [elVillagerPopup, elBasePopup, elTroopPopup, elSquadPanel, elSquadBar].forEach((el) => {
      el.addEventListener('mousedown', (e) => e.stopPropagation());
    });

    // Squad panel buttons (Go, Attack, Stop, Disband)
    btnSqGo.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!sim || sim.selectedSquadUnitIds.length === 0) return;
      startSquadGoMode('go');
    });

    btnSqAttack.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!sim || sim.selectedSquadUnitIds.length === 0) return;
      startSquadGoMode('attack');
    });

    btnSqStop.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!sim || sim.selectedSquadUnitIds.length === 0) return;
      if (netMode === 'guest') {
        window.AOE_NET.sendCommand('stop_squad', { unitIds: sim.selectedSquadUnitIds.slice() });
      } else {
        SIM.stopSquad(sim);
      }
      refreshSquadUI();
    });

    btnSqDisband.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!sim) return;
      if (sim.activeSquadSlot) {
        const num = sim.activeSquadSlot;
        const keyLabel = num === 10 ? '0' : String(num);
        SIM.disbandSquad(sim, num);
        sim.floatingTexts.push({
          x: camera.x,
          y: camera.y - 1.5,
          text: t('squad_disbanded', { n: num, key: keyLabel }),
          color: '#f2d586',
          age: 0,
          duration: 1.4,
        });
      } else if (sim.selectedSquadUnitIds && sim.selectedSquadUnitIds.length > 0) {
        // Also allow disbanding/clearing an unsaved box selection (and detaching boxed units from any prior squad)
        const selectedSet = new Set(sim.selectedSquadUnitIds);
        for (const key of Object.keys(sim.squads)) {
          sim.squads[key] = sim.squads[key].filter((id) => !selectedSet.has(id));
          if (sim.squads[key].length === 0) delete sim.squads[key];
        }
        SIM.deselectAll(sim);
      }
      cancelActiveMode();
      refreshSquadUI();
    });

    // HUD buttons (blur after click so Space/Enter can never accidentally re-trigger them)
    btnToggleFog.addEventListener('click', (e) => {
      e.currentTarget.blur();
      fogEnabled = !fogEnabled;
      updateFogButton();
      minimapFullDirty = true;
      rebuildMinimapBuffer(true);
    });

    btnNewSeed.addEventListener('click', (e) => {
      e.currentTarget.blur();
      if (!currentConfig) return;
      loadWorld(currentConfig);
    });

    btnZoomIn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      adjustZoom(1.25);
    });
    btnZoomOut.addEventListener('click', (e) => {
      e.currentTarget.blur();
      adjustZoom(1 / 1.25);
    });

    btnResetCam.addEventListener('click', (e) => {
      e.currentTarget.blur();
      if (!world) return;
      const myBase = SIM.getOwnedBuildings(sim, mySlot, 'base')[0];
      camera.x = myBase ? myBase.x : world.spawnOrigin.tx + 0.5;
      camera.y = myBase ? myBase.y : world.spawnOrigin.ty + 0.5;
      camera.zoom = MIN_ZOOM;
      if (window.AOE_VIEWPORT_3D) window.AOE_VIEWPORT_3D.resetYaw();
      clampCamera();
      updateZoomButtons();
      positionActivePopup();
    });

    // 3D WebGL2 Toggle & Camera Rotation Controls
    const btnToggle3d = document.getElementById('btn-toggle-3d');
    const btnCamRotL = document.getElementById('btn-cam-rot-l');
    const btnCamRotR = document.getElementById('btn-cam-rot-r');
    const btnCamRotReset = document.getElementById('btn-cam-rot-reset');
    if (btnToggle3d) {
      btnToggle3d.addEventListener('click', (e) => {
        e.currentTarget.blur();
        if (window.AOE_VIEWPORT_3D) {
          window.AOE_VIEWPORT_3D.toggleMode();
          resizeCanvas();
          positionActivePopup();
        }
      });
    }
    if (btnCamRotL) {
      btnCamRotL.addEventListener('click', (e) => {
        e.currentTarget.blur();
        if (window.AOE_VIEWPORT_3D) window.AOE_VIEWPORT_3D.rotateYaw(-Math.PI / 6);
      });
    }
    if (btnCamRotR) {
      btnCamRotR.addEventListener('click', (e) => {
        e.currentTarget.blur();
        if (window.AOE_VIEWPORT_3D) window.AOE_VIEWPORT_3D.rotateYaw(Math.PI / 6);
      });
    }
    if (btnCamRotReset) {
      btnCamRotReset.addEventListener('click', (e) => {
        e.currentTarget.blur();
        if (window.AOE_VIEWPORT_3D) window.AOE_VIEWPORT_3D.resetYaw();
      });
    }

    // Exit & Game Over modals
    btnExitGame.addEventListener('click', (e) => {
      e.currentTarget.blur();
      openExitModal();
    });
    btnExitYes.addEventListener('click', exitToMainMenu);
    btnExitNo.addEventListener('click', closeExitModal);
    elExitModal.addEventListener('click', (e) => {
      if (e.target === elExitModal) closeExitModal();
    });

    btnGameOverMenu.addEventListener('click', exitToMainMenu);
    if (btnGameOverStats) {
      btnGameOverStats.addEventListener('click', () => {
        openMatchStatsModal();
      });
    }
    btnGameOverReplay.addEventListener('click', () => {
      elGameOverModal.classList.add('hidden');
      if (elMatchStatsModal) elMatchStatsModal.classList.add('hidden');
      if (currentConfig) loadWorld(currentConfig);
    });
    if (btnCloseStats) btnCloseStats.addEventListener('click', closeMatchStatsModal);
    if (btnStatsBack) btnStatsBack.addEventListener('click', closeMatchStatsModal);
    if (btnStatsMenu) btnStatsMenu.addEventListener('click', exitToMainMenu);
    if (elMatchStatsModal) {
      elMatchStatsModal.addEventListener('click', (e) => {
        if (e.target === elMatchStatsModal) closeMatchStatsModal();
      });
    }
    if (elStatsTabs) {
      elStatsTabs.addEventListener('click', (e) => {
        const tab = e.target.closest('.rules-tab');
        if (!tab || !tab.dataset.stab) return;
        activeStatsTab = tab.dataset.stab;
        elStatsTabs.querySelectorAll('.rules-tab').forEach((btn) => {
          const isAct = btn === tab;
          btn.classList.toggle('active', isAct);
          btn.setAttribute('aria-selected', String(isAct));
        });
        renderMatchStatsContent();
      });
    }

    document.addEventListener('keydown', (e) => {
      if (!isActive || !sim) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;

      if (e.key === 'Escape') {
        if (elMatchStatsModal && !elMatchStatsModal.classList.contains('hidden')) {
          closeMatchStatsModal();
        } else if (!elExitModal.classList.contains('hidden')) {
          closeExitModal();
        } else if (placingBuildingType || movingVillagerId || movingSquadMode || boxSelectMode) {
          cancelActiveMode();
        } else if (!elBuildMenu.classList.contains('hidden')) {
          closeBuildMenu();
        } else if (elTributeMenu && !elTributeMenu.classList.contains('hidden')) {
          closeTributeMenu();
        } else if (sim.selectedUnitId || sim.selectedBuildingId || sim.selectedSquadUnitIds.length > 0) {
          SIM.deselectAll(sim);
          hideAllPopups();
          refreshSquadUI();
        } else {
          openExitModal();
        }
        return;
      }

      // Squad hotkeys 1-9 and 0 (= Squad 10)
      if (!sim.gameOver && elExitModal.classList.contains('hidden') && /^[0-9]$/.test(e.key)) {
        const slotNum = e.key === '0' ? 10 : Number(e.key);
        handleSquadKey(slotNum);
        return;
      }

      // 'B' hotkey toggles Build menu
      if (!sim.gameOver && elExitModal.classList.contains('hidden') && (e.key === 'b' || e.key === 'B')) {
        if (elBuildMenu.classList.contains('hidden')) openBuildMenu();
        else closeBuildMenu();
      }

      // 'Q' / 'E' / 'R' rotate & reset 3D camera yaw
      if (
        elExitModal.classList.contains('hidden') &&
        (!elMatchStatsModal || elMatchStatsModal.classList.contains('hidden')) &&
        window.AOE_VIEWPORT_3D &&
        window.AOE_VIEWPORT_3D.isEnabled()
      ) {
        if (e.key === 'q' || e.key === 'Q') {
          window.AOE_VIEWPORT_3D.rotateYaw(-Math.PI / 6);
          return;
        }
        if (e.key === 'e' || e.key === 'E') {
          window.AOE_VIEWPORT_3D.rotateYaw(Math.PI / 6);
          return;
        }
        if (e.key === 'r' || e.key === 'R') {
          window.AOE_VIEWPORT_3D.resetYaw();
          return;
        }
      }
    });
  }

  // Build Menu, Tablet Box-Select Mode & Two-Step Placement Mode
  function setBoxSelectMode(enabled) {
    const next = Boolean(enabled);
    if (next) {
      cancelActiveMode();
      closeBuildMenu();
      hideAllPopups();
      boxSelectMode = true;
      if (btnBoxSelect) {
        btnBoxSelect.classList.add('active');
        btnBoxSelect.setAttribute('aria-pressed', 'true');
      }
      if (btnConfirmPlace) btnConfirmPlace.classList.add('hidden');
      if (btnMultiPlace) btnMultiPlace.classList.add('hidden');
      elPlacementText.textContent = t('box_select_banner');
      elPlacementBanner.classList.remove('hidden');
      if (worldCanvas) worldCanvas.style.cursor = 'crosshair';
    } else {
      boxSelectMode = false;
      if (btnBoxSelect) {
        btnBoxSelect.classList.remove('active');
        btnBoxSelect.setAttribute('aria-pressed', 'false');
      }
      if (!placingBuildingType && !movingVillagerId && !movingSquadMode) {
        elPlacementBanner.classList.add('hidden');
        if (worldCanvas) worldCanvas.style.cursor = '';
      }
    }
  }

  function updateTouchPlaceConfirmState() {
    if (!btnConfirmPlace || !placingBuildingType || !sim) return;
    if (!hoverWorld.valid) {
      btnConfirmPlace.disabled = true;
      return;
    }
    const snapped = SIM.snapBuildingPos(placingBuildingType, hoverWorld.x, hoverWorld.y);
    const check = relocatingBuildingId
      ? SIM.canPlaceBuilding(sim, mySlot, placingBuildingType, snapped.x, snapped.y, {
          ignoreBuildingId: relocatingBuildingId,
          skipCostCheck: true,
          skipVillagerCheck: true,
        })
      : SIM.canPlaceBuilding(sim, mySlot, placingBuildingType, snapped.x, snapped.y);
    btnConfirmPlace.disabled = !check.ok;
  }

  function executePlaceAt(typeToPlace, tx, ty, keepOpen) {
    if (!sim || !typeToPlace) return;

    // Relocate existing building mode (5s rebuild by dispatched villager)
    if (relocatingBuildingId) {
      const targetBid = relocatingBuildingId;
      if (netMode === 'guest') {
        const check = SIM.canPlaceBuilding(sim, mySlot, typeToPlace, tx, ty, {
          ignoreBuildingId: targetBid,
          skipCostCheck: true,
          skipVillagerCheck: true,
        });
        if (check.ok) {
          window.AOE_NET.sendCommand('move_building', { buildingId: targetBid, x: check.x, y: check.y });
          cancelPlacement();
        } else {
          sim.floatingTexts.push({
            x: tx,
            y: ty - 0.6,
            text: check.reason,
            color: '#ff8a7a',
            age: 0,
            duration: 1.4,
          });
        }
        return;
      }

      const res = SIM.commandMoveBuilding(sim, mySlot, targetBid, tx, ty);
      if (res.ok) {
        cancelPlacement();
        updateHudCounters();
      } else {
        sim.floatingTexts.push({
          x: tx,
          y: ty - 0.6,
          text: res.reason,
          color: '#ff8a7a',
          age: 0,
          duration: 1.4,
        });
        if (window.AOE_AUDIO) window.AOE_AUDIO.play('error');
      }
      return;
    }

    if (netMode === 'guest') {
      const def = SIM.getBuildingDef(typeToPlace);
      const isContinuous = Boolean(def && def.continuousPlace);
      const check = SIM.canPlaceBuilding(sim, mySlot, typeToPlace, tx, ty);
      if (check.ok) {
        window.AOE_NET.sendCommand('place_building', { typeId: typeToPlace, x: check.x, y: check.y });
        if (!keepOpen && !isContinuous) cancelPlacement();
      } else {
        sim.floatingTexts.push({
          x: tx,
          y: ty - 0.6,
          text: check.reason,
          color: '#ff8a7a',
          age: 0,
          duration: 1.4,
        });
      }
      return;
    }

    const res = SIM.placeBuilding(sim, mySlot, typeToPlace, tx, ty);
    if (res.ok) {
      const def = SIM.getBuildingDef(typeToPlace);
      const me = SIM.getPlayerBySlot(sim, mySlot);
      const isContinuous = Boolean(def && def.continuousPlace);
      if (isContinuous) {
        // Walls stay in continuous building mode until the user explicitly clicks Cancel / Back or presses Esc!
        const isTouchNow =
          lastPointerType === 'touch' ||
          (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
        if (isTouchNow) {
          hoverWorld.x = res.building.x + 1.0;
          hoverWorld.y = res.building.y;
          hoverWorld.valid = true;
        }
        updateTouchPlaceConfirmState();
      } else {
        const hasBuilder = def && def.noVillagerNeeded ? true : SIM.countAvailableBuilderVillagers(sim, mySlot) > 0;
        const canPlaceAnother =
          keepOpen &&
          def &&
          me &&
          me.resources.wood >= (def.woodCost || 0) &&
          me.resources.iron >= (def.ironCost || 0) &&
          hasBuilder;
        if (!canPlaceAnother) {
          cancelPlacement();
        } else {
          // Offset preview slightly so next multi-placed building sits neatly adjacent
          hoverWorld.x = res.building.x + (def.radius * 2 + 0.2);
          hoverWorld.y = res.building.y;
          hoverWorld.valid = true;
          updateTouchPlaceConfirmState();
        }
      }
      rebuildMinimapBuffer(true);
      updateHudCounters();
    } else {
      sim.floatingTexts.push({
        x: tx,
        y: ty - 0.6,
        text: res.reason,
        color: '#ff8a7a',
        age: 0,
        duration: 1.4,
      });
      if (window.AOE_AUDIO) window.AOE_AUDIO.play('error');
    }
  }

  function confirmPendingBuildPlacement(keepOpen) {
    if (!placingBuildingType || !hoverWorld.valid) return;
    executePlaceAt(placingBuildingType, hoverWorld.x, hoverWorld.y, Boolean(keepOpen));
  }

  function openBuildMenu() {
    cancelPlacement();
    if (elTributeMenu) elTributeMenu.classList.add('hidden');
    renderBuildList();
    elBuildMenu.classList.remove('hidden');
    btnOpenBuild.classList.add('hidden');
    if (btnBoxSelect) btnBoxSelect.classList.add('hidden');
    if (btnOpenTribute) btnOpenTribute.classList.add('hidden');
  }

  function closeBuildMenu() {
    elBuildMenu.classList.add('hidden');
    btnOpenBuild.classList.remove('hidden');
    if (btnBoxSelect) btnBoxSelect.classList.remove('hidden');
    syncTributeButtonVisibility();
  }

  function syncTributeButtonVisibility() {
    if (!btnOpenTribute || !sim) return;
    const allies = SIM.getAlliedTeammates(sim, mySlot);
    const menusClosed =
      elBuildMenu.classList.contains('hidden') &&
      (!elTributeMenu || elTributeMenu.classList.contains('hidden'));
    if (allies.length > 0 && menusClosed) {
      btnOpenTribute.classList.remove('hidden');
    } else {
      btnOpenTribute.classList.add('hidden');
    }
    if (allies.length === 0 && elTributeMenu && !elTributeMenu.classList.contains('hidden')) {
      closeTributeMenu();
    }
  }

  function openTributeMenu() {
    if (!sim || !elTributeMenu) return;
    cancelPlacement();
    elBuildMenu.classList.add('hidden');
    elTributeMenu.classList.remove('hidden');
    btnOpenBuild.classList.add('hidden');
    if (btnBoxSelect) btnBoxSelect.classList.add('hidden');
    if (btnOpenTribute) btnOpenTribute.classList.add('hidden');
    renderTributePanel();
  }

  function closeTributeMenu() {
    if (elTributeMenu) elTributeMenu.classList.add('hidden');
    btnOpenBuild.classList.remove('hidden');
    if (btnBoxSelect) btnBoxSelect.classList.remove('hidden');
    syncTributeButtonVisibility();
  }

  function computeTributeSendAmount(available) {
    const avail = Math.floor(available || 0);
    if (tributeAmountMode === 'half') return Math.floor(avail / 2);
    return Math.floor(Number(tributeAmountMode) || 25);
  }

  function getLocalizedResourceName(resType) {
    const keyMap = { wood: 'res_wood', iron: 'res_iron', gold: 'res_gold', food: 'res_food' };
    return t(keyMap[resType] || 'res_wood');
  }

  function renderTributePanel() {
    if (!sim || !elTributeMenu || !elTributeAllies) return;
    const allies = SIM.getAlliedTeammates(sim, mySlot);
    const me = SIM.getPlayerBySlot(sim, mySlot);
    if (allies.length === 0) {
      elTributeAllies.innerHTML = `<div class="muted" style="font-size:11.5px;">${escapeHtml(t('tribute_no_allies'))}</div>`;
      tributeTargetSlot = null;
    } else {
      if (!allies.some((a) => a.slot === tributeTargetSlot)) {
        tributeTargetSlot = allies[0].slot;
      }
      elTributeAllies.innerHTML = '';
      allies.forEach((ally) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tribute-ally-btn${ally.slot === tributeTargetSlot ? ' active' : ''}`;
        const socName = ally.society && I18N ? I18N.societyName(ally.society.id) : (ally.society ? ally.society.name : '');
        btn.innerHTML = `
          <div class="tribute-ally-top">
            <span class="pop-dot" style="background:${ally.color.hex}"></span>
            <span>${escapeHtml(ally.name)}</span>
            <span class="muted" style="font-weight:500;font-size:10.5px;">(${escapeHtml(socName)})</span>
          </div>
          <div class="tribute-ally-res">
            <span>🪵 ${Math.floor(ally.resources.wood)}</span>
            <span>⛏️ ${Math.floor(ally.resources.iron)}</span>
            <span>🪙 ${Math.floor(ally.resources.gold || 0)}</span>
            <span>🍓 ${Math.floor(ally.resources.food)}</span>
          </div>
        `;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          tributeTargetSlot = ally.slot;
          renderTributePanel();
        });
        elTributeAllies.appendChild(btn);
      });
    }

    const resTypes = ['wood', 'iron', 'gold', 'food'];
    resTypes.forEach((r) => {
      const bal = me ? Math.floor(me.resources[r] || 0) : 0;
      const elBal = document.getElementById(`tribute-bal-${r}`);
      if (elBal) elBal.textContent = String(bal);
      const btn = elTributeResGrid ? elTributeResGrid.querySelector(`[data-res="${r}"]`) : null;
      if (btn) {
        const amt = computeTributeSendAmount(bal);
        btn.disabled = !tributeTargetSlot || amt <= 0 || bal < amt;
      }
    });
  }

  function showTributeToast(msg) {
    if (!elTributeToast) return;
    elTributeToast.textContent = msg;
    elTributeToast.classList.remove('hidden');
    if (tributeToastTimer) clearTimeout(tributeToastTimer);
    tributeToastTimer = setTimeout(() => {
      elTributeToast.classList.add('hidden');
    }, 3400);
  }

  function dispatchTribute(resType) {
    if (!sim || !tributeTargetSlot) return;
    const me = SIM.getPlayerBySlot(sim, mySlot);
    if (!me) return;
    const avail = Math.floor(me.resources[resType] || 0);
    const amt = computeTributeSendAmount(avail);
    if (amt <= 0 || avail < amt) return;

    const ally = SIM.getPlayerBySlot(sim, tributeTargetSlot);
    if (!ally) return;

    if (netMode === 'guest' && window.AOE_NET) {
      window.AOE_NET.sendCommand('send_tribute', {
        toSlot: tributeTargetSlot,
        resourceType: resType,
        amount: amt,
      });
    } else {
      const res = SIM.sendResourceTribute(sim, mySlot, tributeTargetSlot, resType, amt);
      if (!res.ok) return;
      if (res.entry) lastSeenTributeId = Math.max(lastSeenTributeId, res.entry.id);
    }

    if (window.AOE_AUDIO && window.AOE_AUDIO.playClick) window.AOE_AUDIO.playClick();
    if (elTributeFeedback) {
      elTributeFeedback.textContent = t('tribute_sent', {
        amount: amt,
        res: getLocalizedResourceName(resType),
        ally: ally.name,
      });
      elTributeFeedback.classList.remove('hidden');
      if (tributeFeedbackTimer) clearTimeout(tributeFeedbackTimer);
      tributeFeedbackTimer = setTimeout(() => {
        elTributeFeedback.classList.add('hidden');
      }, 2400);
    }
    updateHudCounters();
  }

  function checkIncomingTributeNotifications() {
    if (!sim || !Array.isArray(sim.tributeLog) || sim.tributeLog.length === 0) return;
    for (let i = 0; i < sim.tributeLog.length; i++) {
      const ev = sim.tributeLog[i];
      if (!ev || ev.id <= lastSeenTributeId) continue;
      lastSeenTributeId = ev.id;
      if (ev.toSlot === mySlot && ev.fromSlot !== mySlot) {
        showTributeToast(
          t('tribute_received', {
            ally: ev.fromName,
            amount: ev.amount,
            res: getLocalizedResourceName(ev.resourceType),
          })
        );
        if (window.AOE_AUDIO && window.AOE_AUDIO.playClick) window.AOE_AUDIO.playClick();
      }
    }
  }

  function getBuildingSummaryForSociety(b, socId) {
    if (I18N) return I18N.buildingSummary(b.id, socId);
    if (b.id === 'hut' && socId === 'india') return '+7 Max Population (cap 170)';
    if (b.id === 'farm' && socId === 'china') return '10 Food / 20s (2× China bonus)';
    if (b.id === 'mine' && socId === 'china') return '2 Iron / sec (2× China bonus)';
    if (b.id === 'archery_academy' && socId === 'mongolia') return 'Mounted Archers (fast · 15 Iron)';
    if (b.id === 'horse_field' && socId === 'france') return 'Cavalry & Armored Knights';
    if (b.id === 'horse_field' && socId === 'mongolia') return 'Cavalry (-5 Iron/min upkeep)';
    return b.summary;
  }

  function renderBuildList() {
    if (!sim || !elBuildList) return;
    const me = SIM.getPlayerBySlot(sim, mySlot);
    const wood = me ? me.resources.wood : 0;
    const iron = me ? me.resources.iron : 0;
    const mySocId = SIM.getPlayerSocietyId(sim, mySlot) || 'default';
    const langTag = I18N ? I18N.getLang() : 'en';
    const listSig = `${mySocId}|${langTag}`;
    const availBuildings = SIM.getAvailableBuildingsForPlayer(sim, mySlot);

    // Create building buttons ONCE per society+language so live ticks never destroy DOM nodes mid-click or flash hover
    if (elBuildList.dataset.societyId !== listSig || elBuildList.children.length !== availBuildings.length) {
      elBuildList.dataset.societyId = listSig;
      elBuildList.innerHTML = '';
      availBuildings.forEach((b) => {
        const woodCost = b.woodCost || 0;
        const ironCost = b.ironCost || 0;
        const costText = I18N ? I18N.costText(woodCost, ironCost) : ironCost > 0 ? `${woodCost} Wood · ${ironCost} Iron` : `${woodCost} Wood`;
        const bName = I18N ? I18N.buildingName(b.id) : b.name;
        const descText = getBuildingSummaryForSociety(b, mySocId);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'build-item';
        btn.dataset.buildingId = b.id;
        btn.innerHTML = `
          <div class="build-item-top">
            <span class="build-item-name">${escapeHtml(bName)}</span>
            <span class="build-item-cost">${escapeHtml(costText)}</span>
          </div>
          <div class="build-item-desc">${escapeHtml(descText)}</div>
        `;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          e.currentTarget.blur();
          startPlacement(b.id);
        });
        elBuildList.appendChild(btn);
      });
    }

    // Patch affordability & active state cleanly in place
    availBuildings.forEach((b, idx) => {
      const btn = elBuildList.children[idx];
      if (!btn) return;
      const woodCost = b.woodCost || 0;
      const ironCost = b.ironCost || 0;
      const canAfford = wood >= woodCost && iron >= ironCost;
      btn.disabled = !canAfford;
      btn.classList.toggle('active', placingBuildingType === b.id);
    });
  }

  function startPlacement(typeId) {
    const def = SIM.getBuildingDef(typeId);
    if (!def) return;
    cancelActiveMode();
    SIM.deselectAll(sim);
    hideAllPopups();
    refreshSquadUI();
    closeBuildMenu();
    placingBuildingType = typeId;
    const isContinuous = Boolean(def.continuousPlace);
    multiPlaceMode = isContinuous;
    const isTouch =
      lastPointerType === 'touch' ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);

    // Seed preview ghost right near camera center on touch so player sees footprint immediately and can drag/tap to adjust!
    if (isTouch || !hoverWorld.valid) {
      hoverWorld.x = camera.x;
      hoverWorld.y = camera.y;
      hoverWorld.valid = true;
    }

    const costLabel = I18N ? I18N.costText(def.woodCost, def.ironCost) : `${def.woodCost} Wood`;
    const bName = I18N ? I18N.buildingName(def.id) : def.name;
    if (isContinuous) {
      elPlacementText.textContent = isTouch
        ? t('touch_place_wall_banner', { name: bName, cost: costLabel })
        : t('placing_wall_banner', { name: bName, cost: costLabel });
    } else {
      elPlacementText.textContent = isTouch
        ? t('touch_place_banner', { name: bName, cost: costLabel })
        : t('placing_banner', { name: bName, cost: costLabel });
    }

    if (btnConfirmPlace) {
      btnConfirmPlace.classList.remove('hidden');
      updateTouchPlaceConfirmState();
    }
    if (btnMultiPlace) {
      if (isContinuous) {
        btnMultiPlace.classList.add('hidden');
      } else {
        btnMultiPlace.classList.remove('hidden');
        btnMultiPlace.classList.remove('active');
        btnMultiPlace.setAttribute('aria-pressed', 'false');
      }
    }
    elPlacementBanner.classList.remove('hidden');
    worldCanvas.style.cursor = 'crosshair';
  }

  function startRelocateBuilding(building) {
    if (!building) return;
    const def = SIM.getBuildingDef(building.type);
    if (!def) return;
    cancelActiveMode();
    SIM.deselectAll(sim);
    hideAllPopups();
    refreshSquadUI();
    closeBuildMenu();
    relocatingBuildingId = building.id;
    placingBuildingType = building.type;
    multiPlaceMode = false;
    const isTouch =
      lastPointerType === 'touch' ||
      (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);

    hoverWorld.x = building.x + def.radius * 2 + 1;
    hoverWorld.y = building.y;
    hoverWorld.valid = true;

    const bName = I18N ? I18N.buildingName(def.id) : def.name;
    elPlacementText.textContent = isTouch
      ? t('touch_move_building_banner', { name: bName })
      : t('move_building_banner', { name: bName });

    if (btnConfirmPlace) {
      btnConfirmPlace.classList.remove('hidden');
      updateTouchPlaceConfirmState();
    }
    if (btnMultiPlace) {
      btnMultiPlace.classList.add('hidden');
    }
    elPlacementBanner.classList.remove('hidden');
    worldCanvas.style.cursor = 'crosshair';
  }

  function startUnitGoMode(u, mode = 'go') {
    cancelActiveMode();
    closeBuildMenu();
    hideAllPopups();
    movingVillagerId = u.id;
    movingCommandMode = mode === 'attack' ? 'attack' : 'go';
    const name =
      u.type === 'villager'
        ? I18N
          ? `${I18N.unitName('villager')} ${u.label.replace(/\D+/g, '') || ''}`.trim()
          : u.label
        : I18N
        ? I18N.unitName(u.type, u.isMountedArcher)
        : UNIT_TYPES[u.type].name;
    if (SIM.isWorkerType(u.type)) {
      elPlacementText.textContent = t('cmd_villager_go', { name });
    } else if (movingCommandMode === 'attack') {
      elPlacementText.textContent = t('cmd_unit_attack', { name });
    } else {
      elPlacementText.textContent = t('cmd_unit_go', { name });
    }
    if (btnConfirmPlace) btnConfirmPlace.classList.add('hidden');
    if (btnMultiPlace) btnMultiPlace.classList.add('hidden');
    elPlacementBanner.classList.remove('hidden');
    worldCanvas.style.cursor = 'crosshair';
  }

  function startSquadGoMode(mode = 'go') {
    placingBuildingType = null;
    movingVillagerId = null;
    boxSelectMode = false;
    if (btnBoxSelect) {
      btnBoxSelect.classList.remove('active');
      btnBoxSelect.setAttribute('aria-pressed', 'false');
    }
    closeBuildMenu();
    movingSquadMode = true;
    movingCommandMode = mode === 'attack' ? 'attack' : 'go';
    const label = sim.activeSquadSlot
      ? t('squad_n', { n: sim.activeSquadSlot })
      : t('n_units', { n: sim.selectedSquadUnitIds.length });
    elPlacementText.textContent =
      movingCommandMode === 'attack'
        ? t('cmd_squad_attack', { label })
        : t('cmd_squad_go', { label });
    if (btnConfirmPlace) btnConfirmPlace.classList.add('hidden');
    if (btnMultiPlace) btnMultiPlace.classList.add('hidden');
    elPlacementBanner.classList.remove('hidden');
    worldCanvas.style.cursor = 'crosshair';
  }

  function cancelActiveMode() {
    if (movingVillagerId && sim) {
      SIM.deselectAll(sim);
    }
    placingBuildingType = null;
    relocatingBuildingId = null;
    multiPlaceMode = false;
    boxSelectMode = false;
    isDraggingBuildGhost = false;
    movingVillagerId = null;
    movingSquadMode = false;
    movingCommandMode = 'go';
    if (btnBoxSelect) {
      btnBoxSelect.classList.remove('active');
      btnBoxSelect.setAttribute('aria-pressed', 'false');
    }
    if (btnConfirmPlace) btnConfirmPlace.classList.add('hidden');
    if (btnMultiPlace) {
      btnMultiPlace.classList.add('hidden');
      btnMultiPlace.classList.remove('active');
      btnMultiPlace.setAttribute('aria-pressed', 'false');
    }
    elPlacementBanner.classList.add('hidden');
    if (worldCanvas) worldCanvas.style.cursor = '';
  }

  function finishRightClickBoxSelect() {
    if (!sim || !world || sim.gameOver) return;
    const rect = worldCanvas.getBoundingClientRect();
    const a = screenToTile(boxStartScreen.x - rect.left, boxStartScreen.y - rect.top);
    const b = screenToTile(boxCurScreen.x - rect.left, boxCurScreen.y - rect.top);
    const minX = Math.min(a.tx, b.tx);
    const maxX = Math.max(a.tx, b.tx);
    const minY = Math.min(a.ty, b.ty);
    const maxY = Math.max(a.ty, b.ty);

    cancelActiveMode();
    hideAllPopups();
    const boxed = SIM.selectUnitsInBox(sim, minX, minY, maxX, maxY, mySlot);
    if (boxed.length === 0) {
      refreshSquadUI();
      return;
    }
    refreshSquadUI();
  }

  function handleSquadKey(slotNum) {
    if (!sim) return;
    const keyLabel = slotNum === 10 ? '0' : String(slotNum);
    // If the user has an unsaved boxed selection, assign it to this squad slot
    if (sim.selectedSquadUnitIds.length > 0 && sim.activeSquadSlot === null) {
      if (SIM.assignSquad(sim, slotNum)) {
        if (window.AOE_AUDIO) window.AOE_AUDIO.play('squad');
        sim.floatingTexts.push({
          x: camera.x,
          y: camera.y - 1.5,
          text: t('squad_created', { n: slotNum, key: keyLabel }),
          color: '#f2d586',
          age: 0,
          duration: 1.4,
        });
        refreshSquadUI();
      }
      return;
    }

    // Otherwise recall an existing squad by its number
    if (SIM.recallSquad(sim, slotNum)) {
      if (window.AOE_AUDIO) window.AOE_AUDIO.play('select');
      cancelActiveMode();
      hideAllPopups();
      refreshSquadUI();
    }
  }

  function refreshSquadUI() {
    if (!sim || !elSquadPanel || !elSquadBar) return;
    SIM.pruneSquads(sim);

    // 1. Render saved Squads hotbar strip (only update DOM when squad membership/selection changes)
    const savedKeys = Object.keys(sim.squads)
      .map(Number)
      .sort((a, b) => a - b);

    const squadBarSig = savedKeys
      .map((num) => `${num}:${sim.squads[num].length}:${sim.activeSquadSlot === num ? 1 : 0}`)
      .join('|');

    if (squadBarSig !== lastSquadBarSig) {
      lastSquadBarSig = squadBarSig;
      if (savedKeys.length === 0) {
        elSquadBar.classList.add('hidden');
        elSquadBar.innerHTML = '';
      } else {
        elSquadBar.classList.remove('hidden');
        elSquadBar.innerHTML = '';
        savedKeys.forEach((num) => {
          const keyLabel = num === 10 ? '0' : String(num);
          const count = sim.squads[num].length;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `squad-pill${sim.activeSquadSlot === num ? ' active' : ''}`;
          btn.title = `Press ${keyLabel} to call Squad ${num} (${count} units)`;
          btn.innerHTML = `<kbd>${keyLabel}</kbd><span>· ${count}</span>`;
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            SIM.recallSquad(sim, num);
            cancelActiveMode();
            hideAllPopups();
            refreshSquadUI();
          });
          elSquadBar.appendChild(btn);
        });
      }
    }

    // 2. Render Squad Command Panel if units are boxed or a squad is recalled
    const selectedIds = sim.selectedSquadUnitIds;
    if (selectedIds.length === 0) {
      elSquadPanel.classList.add('hidden');
      return;
    }

    elSquadPanel.classList.remove('hidden');
    const members = selectedIds.map((id) => SIM.getUnitById(sim, id)).filter(Boolean);
    const mySocId = SIM.getPlayerSocietyId(sim, mySlot);
    const counts = {
      villager: 0,
      miner: 0,
      melee: 0,
      archer: 0,
      cavalry: 0,
      knight: 0,
      chariot: 0,
      spartan: 0,
      elephant_rider: 0,
      priest: 0,
    };
    members.forEach((u) => {
      if (counts[u.type] !== undefined) counts[u.type]++;
    });
    const parts = [];
    const uLbl = (id, isMA = false) => (I18N ? I18N.unitName(id, isMA) : id);
    if (counts.villager) parts.push(`${counts.villager} ${uLbl('villager')}`);
    if (counts.miner) parts.push(`${counts.miner} ${uLbl('miner')}`);
    if (counts.melee) parts.push(`${counts.melee} ${uLbl('melee')}`);
    if (counts.archer) parts.push(`${counts.archer} ${uLbl('archer', mySocId === 'mongolia')}`);
    if (counts.cavalry) parts.push(`${counts.cavalry} ${uLbl('cavalry')}`);
    if (counts.knight) parts.push(`${counts.knight} ${uLbl('knight')}`);
    if (counts.chariot) parts.push(`${counts.chariot} ${uLbl('chariot')}`);
    if (counts.spartan) parts.push(`${counts.spartan} ${uLbl('spartan')}`);
    if (counts.elephant_rider) parts.push(`${counts.elephant_rider} ${uLbl('elephant_rider')}`);
    if (counts.priest) parts.push(`${counts.priest} ${uLbl('priest')}`);

    const isNamed = sim.activeSquadSlot !== null;
    const slotKeyLabel = sim.activeSquadSlot === 10 ? '0' : String(sim.activeSquadSlot);
    elSqTitle.textContent = isNamed
      ? t('squad_key_title', { n: sim.activeSquadSlot, key: slotKeyLabel })
      : members.length === 1
      ? t('unit_boxed')
      : t('units_boxed', { n: members.length });
    elSqCount.textContent = `${members.length} / ${SIM.MAX_SQUAD_SIZE}`;
    elSqSummary.textContent = parts.join(' · ') || t('empty');

    // Show key assignment row when unsaved box draft; ALWAYS keep Disband visible inside the 2x2 command grid
    elSqAssignRow.classList.toggle('hidden', isNamed);
    btnSqDisband.classList.remove('hidden');
    const disbandLabel = btnSqDisband.querySelector('span');
    if (disbandLabel) {
      disbandLabel.textContent = isNamed ? t('disband') : t('disband_clear');
    }
    elSqHint.textContent = isNamed
      ? t('squad_hint_named', { key: slotKeyLabel })
      : t('squad_hint_draft');

    if (!isNamed) {
      const order = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      if (elSqKeyGrid.children.length !== order.length) {
        elSqKeyGrid.innerHTML = '';
        order.forEach((num) => {
          const keyLabel = num === 10 ? '0' : String(num);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'sq-key-btn';
          btn.textContent = keyLabel;
          btn.title = `Assign as Squad ${num} (key ${keyLabel})`;
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            e.currentTarget.blur();
            handleSquadKey(num);
          });
          elSqKeyGrid.appendChild(btn);
        });
      }
      order.forEach((num, idx) => {
        const btn = elSqKeyGrid.children[idx];
        if (btn) btn.classList.toggle('occupied', Boolean(sim.squads[num]));
      });
    }
  }

  function cancelPlacement() {
    cancelActiveMode();
  }

  function handleMapLeftClick(e, isTouch = false) {
    if (!sim || !world || sim.gameOver) return;
    const rect = worldCanvas.getBoundingClientRect();
    const { tx, ty } = screenToTile(e.clientX - rect.left, e.clientY - rect.top);

    // 0a. Squad Go / Attack destination mode
    if (movingSquadMode) {
      let ok = false;
      if (netMode === 'guest') {
        const ids = sim.selectedSquadUnitIds.slice();
        ok = ids.length > 0 && world.terrain[Math.floor(ty) * world.width + Math.floor(tx)] !== TERRAIN.MOUNTAIN;
        if (ok) {
          window.AOE_NET.sendCommand('command_squad_move', {
            unitIds: ids,
            x: tx,
            y: ty,
            mode: movingCommandMode,
          });
        }
      } else {
        ok = SIM.commandSquadMove(sim, tx, ty, movingCommandMode);
      }
      if (ok) {
        if (window.AOE_AUDIO) {
          window.AOE_AUDIO.play('command');
        }
        sim.floatingTexts.push({
          x: tx,
          y: ty - 0.3,
          text: movingCommandMode === 'attack' ? t('ft_squad_atk') : t('ft_squad_go'),
          color: movingCommandMode === 'attack' ? '#ff9b85' : '#f2d586',
          age: 0,
          duration: 1.1,
        });
        movingSquadMode = false;
        movingCommandMode = 'go';
        elPlacementBanner.classList.add('hidden');
        worldCanvas.style.cursor = '';
      } else {
        sim.floatingTexts.push({
          x: tx,
          y: ty - 0.3,
          text: t('ft_impassable'),
          color: '#ff8a7a',
          age: 0,
          duration: 1.1,
        });
      }
      return;
    }

    // 0b. Single-Unit Go / Attack destination mode (works for Villagers AND all Military Troops)
    if (movingVillagerId) {
      const targetUnit = SIM.getUnitById(sim, movingVillagerId);
      let ok = false;
      if (targetUnit) {
        if (netMode === 'guest') {
          ok = world.terrain[Math.floor(ty) * world.width + Math.floor(tx)] !== TERRAIN.MOUNTAIN;
          if (ok) {
            if (targetUnit.type === 'villager') {
              window.AOE_NET.sendCommand('move_villager', { unitId: movingVillagerId, x: tx, y: ty });
            } else if (targetUnit.type === 'miner') {
              window.AOE_NET.sendCommand('move_miner', { unitId: movingVillagerId, x: tx, y: ty });
            } else {
              window.AOE_NET.sendCommand('move_unit', {
                unitId: movingVillagerId,
                x: tx,
                y: ty,
                mode: movingCommandMode,
              });
            }
          }
        } else {
          ok =
            targetUnit.type === 'villager'
              ? SIM.commandVillagerMove(sim, movingVillagerId, tx, ty)
              : targetUnit.type === 'miner'
              ? SIM.commandMinerMove(sim, movingVillagerId, tx, ty)
              : SIM.commandUnitMove(sim, movingVillagerId, tx, ty, movingCommandMode);
        }
      }
      if (ok) {
        const isWorker = targetUnit && SIM.isWorkerType(targetUnit.type);
        const isAttack = targetUnit && !isWorker && movingCommandMode === 'attack';
        sim.floatingTexts.push({
          x: tx,
          y: ty - 0.3,
          text: isAttack ? t('ft_unit_atk') : !isWorker ? t('ft_unit_go') : t('ft_moving_here'),
          color: isAttack ? '#ff9b85' : '#f2d586',
          age: 0,
          duration: 1.0,
        });
        SIM.deselectAll(sim);
        movingVillagerId = null;
        movingCommandMode = 'go';
        elPlacementBanner.classList.add('hidden');
        worldCanvas.style.cursor = '';
      } else {
        sim.floatingTexts.push({
          x: tx,
          y: ty - 0.3,
          text: t('ft_impassable'),
          color: '#ff8a7a',
          age: 0,
          duration: 1.1,
        });
      }
      return;
    }

    // 1. Building placement mode (Desktop: immediate place + Shift multi; Touch: two-step preview -> Confirm button or tap preview again!)
    if (placingBuildingType) {
      if (isTouch) {
        const snappedTap = SIM.snapBuildingPos(placingBuildingType, tx, ty);
        const snappedCur = hoverWorld.valid ? SIM.snapBuildingPos(placingBuildingType, hoverWorld.x, hoverWorld.y) : null;
        // Tapping directly on the already-positioned preview ghost confirms placement; tapping elsewhere moves the preview!
        if (snappedCur && Math.hypot(snappedTap.x - snappedCur.x, snappedTap.y - snappedCur.y) <= 0.85) {
          executePlaceAt(placingBuildingType, snappedCur.x, snappedCur.y, multiPlaceMode);
        } else {
          hoverWorld.x = tx;
          hoverWorld.y = ty;
          hoverWorld.valid = true;
          updateTouchPlaceConfirmState();
        }
        return;
      }
      executePlaceAt(placingBuildingType, tx, ty, Boolean(e.shiftKey || multiPlaceMode));
      return;
    }

    // 2. Click on a Unit (Generous hit radius for touch fingers so 1.0x zoom selection is effortless)
    const hitRadius = isTouch ? Math.max(1.75, 36 / getTilePx()) : Math.max(1.15, 22 / getTilePx());
    const prevSelectedId = sim.selectedUnitId;
    const prevSelectedUnit = prevSelectedId ? SIM.getUnitById(sim, prevSelectedId) : null;

    const unpausePrevIfGuest = (nextId) => {
      if (
        netMode === 'guest' &&
        prevSelectedUnit &&
        SIM.isWorkerType(prevSelectedUnit.type) &&
        prevSelectedUnit.ownerSlot === mySlot &&
        prevSelectedUnit.id !== nextId
      ) {
        window.AOE_NET.sendCommand('pause_villager', { unitId: prevSelectedUnit.id, paused: false });
      }
    };

    const clickedOwnUnit = SIM.findUnitAtWorldPos(sim, tx, ty, mySlot, hitRadius);
    if (clickedOwnUnit) {
      const nowMs = performance.now();
      const isDoubleClick =
        lastOwnUnitClick &&
        nowMs - lastOwnUnitClick.time <= 420 &&
        (lastOwnUnitClick.unitId === clickedOwnUnit.id ||
          (lastOwnUnitClick.unitType === clickedOwnUnit.type &&
            Math.hypot(e.clientX - lastOwnUnitClick.x, e.clientY - lastOwnUnitClick.y) <= 44));

      if (isDoubleClick) {
        lastOwnUnitClick = null;
        unpausePrevIfGuest(null);
        if (netMode === 'guest' && SIM.isWorkerType(clickedOwnUnit.type)) {
          window.AOE_NET.sendCommand('pause_villager', { unitId: clickedOwnUnit.id, paused: false });
        }
        const grouped = SIM.selectSameTypeSquad(sim, clickedOwnUnit.id, mySlot);
        hideAllPopups();
        refreshSquadUI();
        if (grouped.length > 0) {
          if (window.AOE_AUDIO && window.AOE_AUDIO.play) {
            window.AOE_AUDIO.play('click');
          }
          const mySocId = SIM.getPlayerSocietyId(sim, mySlot);
          const uLabel = I18N
            ? I18N.unitName(clickedOwnUnit.type, clickedOwnUnit.type === 'archer' && mySocId === 'mongolia')
            : clickedOwnUnit.label;
          sim.floatingTexts.push({
            x: clickedOwnUnit.x,
            y: clickedOwnUnit.y - 0.9,
            text: t('ft_same_type_grouped', { n: grouped.length, unit: uLabel }),
            color: '#f2d586',
            age: 0,
            duration: 1.5,
          });
        }
        return;
      }

      lastOwnUnitClick = {
        time: nowMs,
        unitId: clickedOwnUnit.id,
        unitType: clickedOwnUnit.type,
        x: e.clientX,
        y: e.clientY,
      };
      unpausePrevIfGuest(clickedOwnUnit.id);
      SIM.selectUnit(sim, clickedOwnUnit.id);
      if (netMode === 'guest' && SIM.isWorkerType(clickedOwnUnit.type)) {
        window.AOE_NET.sendCommand('pause_villager', { unitId: clickedOwnUnit.id, paused: true });
      }
      hideAllPopups();
      refreshSquadUI();
      if (SIM.isWorkerType(clickedOwnUnit.type)) {
        showVillagerPopup(clickedOwnUnit);
      } else {
        showTroopPopup(clickedOwnUnit);
      }
      return;
    }

    lastOwnUnitClick = null;

    const clickedAnyUnit = SIM.findUnitAtWorldPos(sim, tx, ty, null, hitRadius);
    if (clickedAnyUnit) {
      unpausePrevIfGuest(null);
      SIM.selectUnit(sim, clickedAnyUnit.id);
      hideAllPopups();
      refreshSquadUI();
      if (SIM.isWorkerType(clickedAnyUnit.type)) {
        showVillagerPopup(clickedAnyUnit);
      } else {
        showTroopPopup(clickedAnyUnit);
      }
      return;
    }

    // 3. Click on ANY building (displays building type & HP; own Base also offers Add Villager)
    const clickedBuilding = SIM.findBuildingAtWorldPos(sim, tx, ty, null);
    if (clickedBuilding) {
      unpausePrevIfGuest(null);
      SIM.selectBuilding(sim, clickedBuilding.id);
      hideAllPopups();
      refreshSquadUI();
      showBuildingPopup(clickedBuilding);
      return;
    }

    // 4. Clicked off onto empty map -> deselect (unpauses any paused villager!)
    if (sim.selectedUnitId || sim.selectedBuildingId || sim.selectedSquadUnitIds.length > 0) {
      unpausePrevIfGuest(null);
      SIM.deselectAll(sim);
      hideAllPopups();
      refreshSquadUI();
    }
  }

  function handleMapRightClick(e) {
    if (!sim || !world || sim.gameOver) return;
    const rect = worldCanvas.getBoundingClientRect();
    const { tx, ty } = screenToTile(e.clientX - rect.left, e.clientY - rect.top);

    // If a squad is selected, right-click moves the entire squad as 1 unit (Go mode)
    if (sim.selectedSquadUnitIds.length > 0) {
      let ok = false;
      if (netMode === 'guest') {
        ok = world.terrain[Math.floor(ty) * world.width + Math.floor(tx)] !== TERRAIN.MOUNTAIN;
        if (ok) {
          window.AOE_NET.sendCommand('command_squad_move', {
            unitIds: sim.selectedSquadUnitIds.slice(),
            x: tx,
            y: ty,
            mode: 'go',
          });
        }
      } else {
        ok = SIM.commandSquadMove(sim, tx, ty, 'go');
      }
      if (ok) {
        if (window.AOE_AUDIO) {
          window.AOE_AUDIO.play('command');
        }
        sim.floatingTexts.push({
          x: tx,
          y: ty - 0.3,
          text: t('ft_squad_go'),
          color: '#f2d586',
          age: 0,
          duration: 1.0,
        });
      }
      return;
    }

    if (!sim.selectedUnitId) return;
    const u = SIM.getUnitById(sim, sim.selectedUnitId);
    if (!u || u.ownerSlot !== mySlot || SIM.isWorkerType(u.type)) return;

    const enemyUnit = SIM.findEnemyUnitAtWorldPos(sim, tx, ty, mySlot, 1.5);
    if (enemyUnit) {
      if (netMode === 'guest') window.AOE_NET.sendCommand('attack_unit', { unitId: u.id, targetUnitId: enemyUnit.id });
      else SIM.commandUnitAttackUnit(sim, u.id, enemyUnit.id);
      refreshTroopPopup();
      return;
    }
    const enemyBld = SIM.findEnemyBuildingAtWorldPos(sim, tx, ty, mySlot);
    if (enemyBld) {
      if (netMode === 'guest') window.AOE_NET.sendCommand('attack_building', { unitId: u.id, targetBuildingId: enemyBld.id });
      else SIM.commandUnitAttackBuilding(sim, u.id, enemyBld.id);
      refreshTroopPopup();
      return;
    }
    if (netMode === 'guest') window.AOE_NET.sendCommand('move_unit', { unitId: u.id, x: tx, y: ty, mode: 'go' });
    else SIM.commandUnitMove(sim, u.id, tx, ty, 'go');
    refreshTroopPopup();
  }

  function hideAllPopups() {
    elVillagerPopup.classList.add('hidden');
    elBasePopup.classList.add('hidden');
    elTroopPopup.classList.add('hidden');
  }

  function showVillagerPopup(v) {
    if (!sim || !v) return;
    const isOwn = v.ownerSlot === mySlot;
    const isMiner = v.type === 'miner';
    const owner = SIM.getPlayerBySlot(sim, v.ownerSlot);
    const hpPct = Math.max(0, Math.min(100, (v.hp / v.maxHp) * 100));

    if (isMiner) {
      elVpopTitle.textContent = I18N ? I18N.unitName('miner') : 'Miner';
    } else {
      const vNum = (v.label || '').replace(/\D+/g, '');
      elVpopTitle.textContent = I18N ? `${I18N.unitName('villager')}${vNum ? ` ${vNum}` : ''}` : v.label;
    }
    const isAlly = !isOwn && SIM.arePlayersAllied(sim, mySlot, v.ownerSlot);
    elVpopBadge.textContent = isOwn
      ? t('paused')
      : isAlly && owner
      ? `${t('ally')} · T${owner.team}`
      : owner
      ? owner.name
      : t('enemy');
    elVpopHpFill.style.width = `${hpPct}%`;
    elVpopHpFill.style.backgroundColor = hpPct > 40 ? '#48bb78' : '#e53e3e';
    elVpopHp.textContent = `${Math.ceil(v.hp)} / ${v.maxHp}`;
    elVpopStatus.textContent = SIM.getUnitStatusText(v, sim);

    if (!isOwn) {
      elVpopActions.classList.add('hidden');
      elVpopHint.textContent = t('click_off_close');
      elVillagerPopup.classList.remove('hidden');
      positionActivePopup();
      return;
    }

    elVpopActions.classList.remove('hidden');
    elVpopHint.textContent = t('click_off_resume');

    const gLbl = t('res_gold');
    if (isMiner) {
      // Dedicated Miner action view: Go, Mine Gold, Stop
      if (btnVpopMineGold) {
        const hasGold = SIM.hasActiveGoldMine(sim);
        btnVpopMineGold.classList.remove('hidden');
        btnVpopMineGold.disabled = !hasGold;
        btnVpopMineGold.classList.toggle('active', v.assignedTask === 'mine_gold');
        btnVpopMineGold.querySelector('small').textContent = hasGold
          ? `+5 ${gLbl} · 3s`
          : t('no_gold_left');
      }
      [
        btnVpopChop,
        btnVpopBerries,
        btnVpopFarm,
        btnVpopMine,
        elVpopTrainDivider,
        btnVpopTrainMiner,
        btnVpopTrainMelee,
        btnVpopTrainArcher,
        btnVpopTrainCavalry,
        btnVpopTrainKnight,
        btnVpopTrainChariot,
        btnVpopTrainSpartan,
        btnVpopTrainElephant,
        btnVpopTrainPriest,
      ].forEach((el) => {
        if (el) el.classList.add('hidden');
      });
      const hasTask = Boolean(v.assignedTask || v.state !== 'idle');
      btnVpopStop.disabled = !hasTask;
      elVillagerPopup.classList.remove('hidden');
      positionActivePopup();
      return;
    }

    // Standard Villager action view
    if (btnVpopMineGold) btnVpopMineGold.classList.add('hidden');
    [btnVpopChop, btnVpopBerries, btnVpopFarm, btnVpopMine, elVpopTrainDivider, btnVpopTrainMiner, btnVpopTrainArcher, btnVpopTrainCavalry].forEach((el) => {
      if (el) el.classList.remove('hidden');
    });

    const me = SIM.getPlayerBySlot(sim, mySlot);
    const mySocId = SIM.getPlayerSocietyId(sim, mySlot);
    const isChina = mySocId === 'china';
    const isMongolia = mySocId === 'mongolia';
    const iron = me ? me.resources.iron : 0;
    const gold = me ? me.resources.gold || 0 : 0;
    const hasTrees = SIM.hasNearbyResource(sim, v, 'chop');
    const hasBerries = SIM.hasNearbyResource(sim, v, 'berries');
    const hasFarm = SIM.getOwnedBuildings(sim, mySlot, 'farm').length > 0;
    const hasFreeFarm = Boolean(SIM.findNearestAvailableWorkBuilding(sim, mySlot, 'farm', v.x, v.y, v.id));
    const hasMine = SIM.getOwnedBuildings(sim, mySlot, 'mine').length > 0;
    const hasFreeMine = Boolean(SIM.findNearestAvailableWorkBuilding(sim, mySlot, 'mine', v.x, v.y, v.id));
    const hasGoldMine = SIM.getOwnedBuildings(sim, mySlot, 'gold_mine').length > 0;
    const hasFreeGoldMine = Boolean(SIM.findNearestAvailableWorkBuilding(sim, mySlot, 'gold_mine', v.x, v.y, v.id));
    const hasTG = SIM.getOwnedBuildings(sim, mySlot, 'training_grounds').length > 0;
    const hasFreeTG = Boolean(SIM.findNearestAvailableWorkBuilding(sim, mySlot, 'training_grounds', v.x, v.y, v.id));
    const hasAA = SIM.getOwnedBuildings(sim, mySlot, 'archery_academy').length > 0;
    const hasFreeAA = Boolean(SIM.findNearestAvailableWorkBuilding(sim, mySlot, 'archery_academy', v.x, v.y, v.id));
    const hasHF = SIM.getOwnedBuildings(sim, mySlot, 'horse_field').length > 0;
    const hasFreeHF = Boolean(SIM.findNearestAvailableWorkBuilding(sim, mySlot, 'horse_field', v.x, v.y, v.id));

    const pop = SIM.getPlayerPopulation(sim, mySlot);
    const pending = SIM.getPendingVillagerSpawns(sim, mySlot) + SIM.getPendingTrainPopIncrease(sim, mySlot, v.id);
    const cap = SIM.getPlayerPopCap(sim, mySlot);
    const canFitPop = (netGain) => pop + pending + netGain <= cap;
    const wLbl = t('res_wood');
    const fLbl = t('res_food');
    const iLbl = t('res_iron');
    const pLbl = t('pop_short');

    btnVpopChop.disabled = !hasTrees;
    btnVpopChop.classList.toggle('active', v.assignedTask === 'chop');
    btnVpopChop.querySelector('small').textContent = hasTrees ? `+5 ${wLbl} · 3s` : t('none_nearby');

    btnVpopBerries.disabled = !hasBerries;
    btnVpopBerries.classList.toggle('active', v.assignedTask === 'berries');
    btnVpopBerries.querySelector('small').textContent = hasBerries ? `+5 ${fLbl} · 3s` : t('none_nearby');

    btnVpopFarm.disabled = !hasFreeFarm;
    btnVpopFarm.classList.toggle('active', v.assignedTask === 'farm');
    btnVpopFarm.querySelector('small').textContent = !hasFarm
      ? t('build_farm')
      : !hasFreeFarm
      ? t('full_1_farm')
      : isChina
      ? `+10 ${fLbl} / 20s (2×)`
      : `+5 ${fLbl} / 20s`;

    btnVpopMine.disabled = !hasFreeMine;
    btnVpopMine.classList.toggle('active', v.assignedTask === 'mine');
    btnVpopMine.querySelector('small').textContent = !hasMine
      ? t('build_mine')
      : !hasFreeMine
      ? t('full_1_mine')
      : isChina
      ? `+2 ${iLbl} / s (2×)`
      : `+1 ${iLbl} / s`;

    if (btnVpopTrainMiner) {
      btnVpopTrainMiner.disabled = !hasFreeGoldMine;
      btnVpopTrainMiner.classList.toggle('active', v.assignedTask === 'train_miner');
      btnVpopTrainMiner.querySelector('small').textContent = !hasGoldMine
        ? t('need_building', { name: I18N.buildingName('gold_mine') })
        : !hasFreeGoldMine
        ? t('busy_station')
        : `10s · +5 ${gLbl}`;
    }

    // Mongolia cannot buy melee troops
    btnVpopTrainMelee.classList.toggle('hidden', isMongolia);
    if (!isMongolia) {
      btnVpopTrainMelee.disabled = !hasFreeTG || iron < 10;
      btnVpopTrainMelee.classList.toggle('active', v.assignedTask === 'train_melee');
      btnVpopTrainMelee.querySelector('small').textContent = !hasTG
        ? t('need_building', { name: I18N.buildingName('training_grounds') })
        : !hasFreeTG
        ? t('busy_station')
        : `10 ${iLbl} · 10s`;
    }

    btnVpopTrainArcher.querySelector('span').textContent = isMongolia ? t('train_mounted_archer') : t('train_archer');
    btnVpopTrainArcher.disabled = !hasFreeAA || iron < 15;
    btnVpopTrainArcher.classList.toggle('active', v.assignedTask === 'train_archer');
    btnVpopTrainArcher.querySelector('small').textContent = !hasAA
      ? t('need_building', { name: I18N.buildingName('archery_academy') })
      : !hasFreeAA
      ? t('busy_station')
      : `15 ${iLbl} · 15s`;

    const canFitCav = canFitPop(1);
    const cavGold = UNIT_TYPES.cavalry.goldCost || 0;
    btnVpopTrainCavalry.disabled = !hasFreeHF || iron < 15 || gold < cavGold || !canFitCav;
    btnVpopTrainCavalry.classList.toggle('active', v.assignedTask === 'train_cavalry');
    btnVpopTrainCavalry.querySelector('small').textContent = !hasHF
      ? t('need_building', { name: I18N.buildingName('horse_field') })
      : !hasFreeHF
      ? t('busy_station')
      : !canFitCav
      ? t('pop_cap_n', { n: 2 })
      : iron < 15
      ? t('need_iron_short', { n: 15 })
      : gold < cavGold
      ? t('need_gold_short', { n: cavGold })
      : `15 ${iLbl} · ${cavGold} ${gLbl} · 2 ${pLbl}`;

    // Society-exclusive special troop buttons (strictly shown ONLY for matching society)
    const updateSpecialTrainBtn = (btn, reqSoc, taskKey, buildingType, readyLabel) => {
      const visible = mySocId === reqSoc;
      btn.classList.toggle('hidden', !visible);
      if (!visible) return;
      const spec = SIM.TRAIN_TASK_MAP[taskKey];
      const hasBld = SIM.getOwnedBuildings(sim, mySlot, buildingType).length > 0;
      const hasFreeBld = Boolean(SIM.findNearestAvailableWorkBuilding(sim, mySlot, buildingType, v.x, v.y, v.id));
      const netPop = Math.max(0, spec.popCost - 1);
      const fitsPop = canFitPop(netPop);
      const reqGold = spec.goldCost || 0;
      btn.disabled = !hasFreeBld || iron < spec.ironCost || gold < reqGold || !fitsPop;
      btn.classList.toggle('active', v.assignedTask === taskKey);
      btn.querySelector('small').textContent = !hasBld
        ? t('need_building', { name: I18N.buildingName(buildingType) })
        : !hasFreeBld
        ? t('busy_station')
        : !fitsPop
        ? t('pop_cap_n', { n: spec.popCost })
        : readyLabel;
    };

    updateSpecialTrainBtn(btnVpopTrainKnight, 'france', 'train_knight', 'horse_field', `20 ${iLbl} · 20 ${gLbl} · 20s`);
    updateSpecialTrainBtn(btnVpopTrainChariot, 'rome', 'train_chariot', 'cart_grounds', `25 ${iLbl} · 20 ${gLbl} · 30s`);
    updateSpecialTrainBtn(btnVpopTrainSpartan, 'greece', 'train_spartan', 'agoge', `20 ${iLbl} · 20 ${gLbl} · 30s`);
    updateSpecialTrainBtn(btnVpopTrainElephant, 'mali', 'train_elephant', 'elephant_training', `35 ${iLbl} · 20 ${gLbl} · 40s`);
    updateSpecialTrainBtn(btnVpopTrainPriest, 'persia', 'train_priest', 'mosque', `25 ${iLbl} · 20 ${gLbl} · 60s`);

    const hasTask = Boolean(v.assignedTask || v.state !== 'idle');
    btnVpopStop.disabled = !hasTask;

    elVillagerPopup.classList.remove('hidden');
    positionActivePopup();
  }

  function refreshVillagerHp() {
    if (!sim || !sim.selectedUnitId || elVillagerPopup.classList.contains('hidden')) return;
    const v = SIM.getUnitById(sim, sim.selectedUnitId);
    if (!v || !SIM.isWorkerType(v.type)) {
      elVillagerPopup.classList.add('hidden');
      return;
    }
    const hpPct = Math.max(0, Math.min(100, (v.hp / v.maxHp) * 100));
    elVpopHpFill.style.width = `${hpPct}%`;
    elVpopHpFill.style.backgroundColor = hpPct > 40 ? '#48bb78' : '#e53e3e';
    elVpopHp.textContent = `${Math.ceil(v.hp)} / ${v.maxHp}`;
  }

  function showBuildingPopup(building) {
    if (!sim || !building) return;
    elBasePopup.classList.remove('hidden');
    refreshBasePopup();
    positionActivePopup();
  }

  function refreshBasePopup() {
    if (!sim || !sim.selectedBuildingId || elBasePopup.classList.contains('hidden')) return;
    const b = SIM.getBuildingById(sim, sim.selectedBuildingId);
    if (!b) {
      elBasePopup.classList.add('hidden');
      return;
    }

    const def = SIM.getBuildingDef(b.type);
    const owner = SIM.getPlayerBySlot(sim, b.ownerSlot);
    const ownerLabel = owner ? owner.name : t('empire');
    const isOwn = b.ownerSlot === mySlot;
    const isOwnBase = b.type === 'base' && isOwn;
    const isConstructing = Boolean(b.underConstruction);
    const isRelocating = Boolean(b.relocating && !b.underConstruction);
    const isRepairing = Boolean(b.repairerUnitId);

    elBpopTitle.textContent = I18N ? I18N.buildingName(b.type) : def ? def.name : b.type;
    elBpopHp.textContent = `${Math.ceil(b.hp)}/${b.maxHp} HP`;

    if (isConstructing) {
      const dur = b.buildDuration || SIM.BUILDING_CONSTRUCTION_TIME;
      const rem = Math.max(0, dur - (b.buildProgress || 0)).toFixed(1);
      const pct = Math.min(100, Math.round(((b.buildProgress || 0) / dur) * 100));
      elBpopStatus.textContent = b.builderUnitId
        ? t('bpop_building_progress', { owner: ownerLabel, pct, rem })
        : t('bpop_building_stalled', { owner: ownerLabel, pct });
    } else if (isRelocating) {
      elBpopStatus.textContent = t('bpop_relocating', { owner: ownerLabel });
    } else if (isOwnBase) {
      const pop = SIM.getPlayerPopulation(sim, mySlot);
      const pending = SIM.getPendingVillagerSpawns(sim, mySlot) + SIM.getPendingTrainPopIncrease(sim, mySlot);
      const cap = SIM.getPlayerPopCap(sim, mySlot);

      if (b.spawnQueue > 0) {
        const rem = Math.max(0, SIM.BASE_VILLAGER_SPAWN_TIME - b.spawnTimer).toFixed(1);
        elBpopStatus.textContent = t('base_spawning', { owner: ownerLabel, rem, q: b.spawnQueue });
      } else {
        elBpopStatus.textContent = t('base_pop_status', { owner: ownerLabel, pop, cap });
      }
      if (isRepairing) {
        elBpopStatus.textContent += ` · ${t('bpop_repairing_tag')}`;
      }
    } else {
      const ownerSocId = SIM.getPlayerSocietyId(sim, b.ownerSlot);
      let extra = def ? getBuildingSummaryForSociety(def, ownerSocId) : '';
      if (b.type === 'farm' || b.type === 'mine') {
        const occupied = SIM.isWorkBuildingOccupied(sim, b.id, null);
        extra = `${occupied ? t('occupied_worker') : t('vacant_worker')} · ${extra}`;
      } else if (
        b.type === 'gold_mine' ||
        b.type === 'training_grounds' ||
        b.type === 'archery_academy' ||
        b.type === 'horse_field' ||
        b.type === 'cart_grounds' ||
        b.type === 'agoge' ||
        b.type === 'elephant_training' ||
        b.type === 'mosque'
      ) {
        const pendingOrder = SIM.hasPendingSpawnOrderForBuilding ? SIM.hasPendingSpawnOrderForBuilding(sim, b.id) : null;
        const occupied = SIM.isWorkBuildingOccupied(sim, b.id, null);
        const statusTag = pendingOrder
          ? t('bpop_summoning_recruit')
          : occupied
          ? t('training_busy')
          : t('available_station');
        extra = `${statusTag} · ${extra}`;
      } else if (b.type === 'archer_tower') {
        const effRange = SIM.getTowerEffectiveRange(world, b);
        extra = t('tower_stats', { dmg: def.attack, range: effRange.toFixed(1) });
      }
      if (isRepairing) {
        extra = `${t('bpop_repairing_tag')} · ${extra}`;
      }
      elBpopStatus.textContent = `${ownerLabel} · ${extra}`;
    }

    if (isOwn) {
      elBpopActions.classList.remove('hidden');

      // 1. Add Villager (completed Base only)
      if (isOwnBase && !isConstructing && !isRelocating) {
        const pop = SIM.getPlayerPopulation(sim, mySlot);
        const pending = SIM.getPendingVillagerSpawns(sim, mySlot) + SIM.getPendingTrainPopIncrease(sim, mySlot);
        const cap = SIM.getPlayerPopCap(sim, mySlot);
        const atCap = pop + pending + 1 > cap;
        btnBpopAddVillager.classList.remove('hidden');
        btnBpopAddVillager.disabled = atCap;
        btnBpopAddVillager.querySelector('small').textContent = atCap
          ? t('cap_reached', { cap })
          : `5s · 1 ${t('pop_short')}`;
      } else {
        btnBpopAddVillager.classList.add('hidden');
      }

      // 1b. Direct Military / Gold Mine Troop Training (summons villager from Base -> auto-trains!)
      const trainButtons = [btnBpopTrain1, btnBpopTrain2];
      const trainOptions =
        !isOwnBase && !isConstructing && !isRelocating && SIM.getBuildingTrainTasks
          ? SIM.getBuildingTrainTasks(sim, b)
          : [];
      const me = SIM.getPlayerBySlot(sim, mySlot);
      const mySocId = SIM.getPlayerSocietyId(sim, mySlot);
      const myBase = trainOptions.length > 0 ? SIM.findNearestOwnedBuilding(sim, mySlot, 'base', b.x, b.y) : null;
      const stationBusy = trainOptions.length > 0 ? SIM.isWorkBuildingOccupied(sim, b.id, null) : false;
      const curPop = trainOptions.length > 0 ? SIM.getPlayerPopulation(sim, mySlot) : 0;
      const pendPop =
        trainOptions.length > 0
          ? SIM.getPendingVillagerSpawns(sim, mySlot) + SIM.getPendingTrainPopIncrease(sim, mySlot)
          : 0;
      const popCap = trainOptions.length > 0 ? SIM.getPlayerPopCap(sim, mySlot) : 0;
      const myIron = me ? me.resources.iron : 0;
      const myGold = me ? me.resources.gold || 0 : 0;
      const iLbl = t('res_iron');
      const gLbl = t('res_gold');
      const pLbl = t('pop_short');

      trainButtons.forEach((btn, idx) => {
        if (!btn) return;
        const opt = trainOptions[idx];
        if (!opt) {
          btn.classList.add('hidden');
          delete btn.dataset.taskKey;
          return;
        }
        const { taskKey, cfg, def: uDef } = opt;
        const reqIron = uDef.ironCost || 0;
        const reqGold = uDef.goldCost || 0;
        const reqPop = uDef.popCost || 1;
        const fitsPop = curPop + pendPop + reqPop <= popCap;
        const hasRes = myIron >= reqIron && myGold >= reqGold;
        const canTrain = Boolean(myBase) && !stationBusy && fitsPop && hasRes;

        const isMA = cfg.unitType === 'archer' && mySocId === 'mongolia';
        const unitLabel = I18N ? I18N.unitName(cfg.unitType, isMA) : uDef.name;
        btn.dataset.taskKey = taskKey;
        btn.classList.remove('hidden');
        btn.disabled = !canTrain;
        const spanEl = btn.querySelector('span');
        const smallEl = btn.querySelector('small');
        if (spanEl) spanEl.textContent = t('bpop_train_unit', { unit: unitLabel });
        if (smallEl) {
          if (!myBase) {
            smallEl.textContent = t('need_base_short');
          } else if (stationBusy) {
            smallEl.textContent = t('busy_station');
          } else if (!fitsPop) {
            smallEl.textContent = t('pop_cap_n', { n: reqPop });
          } else if (myIron < reqIron) {
            smallEl.textContent = t('need_iron_short', { n: reqIron });
          } else if (myGold < reqGold) {
            smallEl.textContent = t('need_gold_short', { n: reqGold });
          } else {
            const costParts = [];
            if (reqIron > 0) costParts.push(`${reqIron} ${iLbl}`);
            if (reqGold > 0) costParts.push(`${reqGold} ${gLbl}`);
            costParts.push(`${reqPop} ${pLbl}`);
            costParts.push(`5s+${uDef.trainTime}s`);
            smallEl.textContent = costParts.join(' · ');
          }
        }
      });

      // 2. Repair / Resume Build button
      const bindBpopTrainBtn = (btn) => {
      if (!btn || btn.dataset.trainBound === '1') return;
      btn.dataset.trainBound = '1';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!sim || !sim.selectedBuildingId) return;
        const taskKey = btn.dataset.taskKey;
        if (!taskKey) return;
        if (netMode === 'guest') {
          window.AOE_NET.sendCommand('queue_building_train', {
            buildingId: sim.selectedBuildingId,
            task: taskKey,
          });
          return;
        }
        const res = SIM.queueBuildingTrain(sim, mySlot, sim.selectedBuildingId, taskKey);
        if (res.ok) {
          refreshBasePopup();
          updateHudCounters();
        }
      });
    };
    bindBpopTrainBtn(btnBpopTrain1);
    bindBpopTrainBtn(btnBpopTrain2);

    if (btnBpopRepair) {
        const canResume = isConstructing && !b.builderUnitId && !b.selfConstructing;
        const needsRepair = !isConstructing && !isRelocating && b.hp < b.maxHp;
        const showRepair = !isRelocating;
        btnBpopRepair.classList.toggle('hidden', !showRepair);
        const labelSpan = btnBpopRepair.querySelector('span');
        const smallEl = btnBpopRepair.querySelector('small');
        if (canResume) {
          if (labelSpan) labelSpan.textContent = t('resume_build');
          if (smallEl) smallEl.textContent = t('send_villager');
          btnBpopRepair.disabled = false;
        } else if (isConstructing) {
          if (labelSpan) labelSpan.textContent = t('repair_building');
          if (smallEl) smallEl.textContent = t('building_in_progress');
          btnBpopRepair.disabled = true;
        } else if (isRepairing) {
          if (labelSpan) labelSpan.textContent = t('repair_building');
          if (smallEl) smallEl.textContent = t('bpop_repairing_tag');
          btnBpopRepair.disabled = true;
        } else if (needsRepair) {
          if (labelSpan) labelSpan.textContent = t('repair_building');
          if (smallEl) smallEl.textContent = '+10 HP/s';
          btnBpopRepair.disabled = false;
        } else {
          if (labelSpan) labelSpan.textContent = t('repair_building');
          if (smallEl) smallEl.textContent = t('full_hp');
          btnBpopRepair.disabled = true;
        }
      }

      // 3. Move / Relocate Building button (5s rebuild at new spot)
      if (btnBpopMove) {
        btnBpopMove.classList.remove('hidden');
        const canMove = !isConstructing && !isRelocating;
        btnBpopMove.disabled = !canMove;
        const moveSmall = btnBpopMove.querySelector('small');
        if (moveSmall) {
          moveSmall.textContent = isRelocating ? t('relocating_short') : '5s';
        }
      }
    } else {
      elBpopActions.classList.add('hidden');
    }
  }

  function showTroopPopup(u) {
    if (!sim || !u) return;
    elTroopPopup.classList.remove('hidden');
    refreshTroopPopup();
    positionActivePopup();
  }

  function refreshTroopPopup() {
    if (!sim || !sim.selectedUnitId || elTroopPopup.classList.contains('hidden')) return;
    const u = SIM.getUnitById(sim, sim.selectedUnitId);
    if (!u || u.type === 'villager') {
      elTroopPopup.classList.add('hidden');
      return;
    }
    const def = UNIT_TYPES[u.type];
    const owner = SIM.getPlayerBySlot(sim, u.ownerSlot);
    const effRange = SIM.getEffectiveRange(world, u);
    const hpPct = Math.max(0, Math.min(100, (u.hp / u.maxHp) * 100));
    const isOwn = u.ownerSlot === mySlot;
    const ironUpkeep = SIM.getUnitIronUpkeep(sim, u);

    const baseName = I18N ? I18N.unitName(u.type, u.isMountedArcher) : def.name;
    const displayName = u.undead
      ? I18N
        ? I18N.format(I18N.getLang() === 'zh' ? '亡灵木乃伊（{name}）' : I18N.getLang() === 'es' ? 'Momia No-Muerta ({name})' : 'Undead Mummy ({name})', { name: baseName })
        : `Undead Mummy (${def.name})`
      : baseName;

    elTpopTitle.textContent = displayName;
    const isAlly = !isOwn && SIM.arePlayersAllied(sim, mySlot, u.ownerSlot);
    elTpopOwner.textContent =
      isAlly && owner
        ? `${owner.name} (${t('ally')} · T${owner.team})`
        : owner && sim.teamMode && owner.team
        ? `${owner.name} (T${owner.team})`
        : owner
        ? owner.name
        : t('empire');
    elTpopHpFill.style.width = `${hpPct}%`;
    elTpopHpFill.style.backgroundColor = u.undead ? '#d69e2e' : hpPct > 40 ? '#48bb78' : '#e53e3e';
    elTpopHp.textContent = `${Math.ceil(u.hp)} / ${u.maxHp}`;
    elTpopDmg.textContent = String(def.attack);
    elTpopRange.textContent = t('tiles_unit', { n: effRange.toFixed(1) });
    elTpopPop.textContent = String(def.popCost);
    const phalanxNote = u.phalanxActive ? t('phalanx_badge') : '';
    const cNote = I18N ? I18N.unitCounterNote(u.type) : def.counterNote;
    const counterText = cNote ? ` · ${cNote}` : '';
    elTpopStats.textContent = `${SIM.getUnitStatusText(u, sim)}${phalanxNote}${counterText}`;

    elTpopActions.classList.toggle('hidden', !isOwn);
    elTpopHint.textContent = isOwn
      ? t('troop_hint_own', { upkeep: ironUpkeep })
      : t('troop_hint_other', { upkeep: ironUpkeep });
  }

  function positionActivePopup() {
    if (!sim) return;
    let popupEl = null;
    let wx = 0;
    let wy = 0;

    if (!elVillagerPopup.classList.contains('hidden') && sim.selectedUnitId) {
      const u = SIM.getUnitById(sim, sim.selectedUnitId);
      if (u) {
        popupEl = elVillagerPopup;
        wx = u.x;
        wy = u.y;
      }
    } else if (!elTroopPopup.classList.contains('hidden') && sim.selectedUnitId) {
      const u = SIM.getUnitById(sim, sim.selectedUnitId);
      if (u) {
        popupEl = elTroopPopup;
        wx = u.x;
        wy = u.y;
      }
    } else if (!elBasePopup.classList.contains('hidden') && sim.selectedBuildingId) {
      const b = SIM.getBuildingById(sim, sim.selectedBuildingId);
      if (b) {
        popupEl = elBasePopup;
        wx = b.x;
        wy = b.y;
      }
    }

    if (!popupEl) return;

    const pos = tileToScreen(wx, wy);
    const popW = Math.min(popupEl.offsetWidth || 224, window.innerWidth - 24);
    const popH = Math.min(popupEl.offsetHeight || 220, window.innerHeight - 76);
    const pad = 12;
    const minTop = window.innerWidth <= 900 ? 60 : 66;

    let left = pos.x + 26;
    let top = pos.y - popH * 0.45;

    if (left + popW > window.innerWidth - pad) {
      left = pos.x - popW - 26;
    }
    left = Math.max(pad, Math.min(window.innerWidth - popW - pad, left));
    top = Math.max(minTop, Math.min(window.innerHeight - popH - pad, top));

    popupEl.style.left = `${Math.round(left)}px`;
    popupEl.style.top = `${Math.round(top)}px`;
  }

  function getTilePx() {
    return baseTilePx * camera.zoom;
  }

  function tileToScreen(tx, ty) {
    if (window.AOE_VIEWPORT_3D && window.AOE_VIEWPORT_3D.isEnabled()) {
      const p = window.AOE_VIEWPORT_3D.tileToScreen(tx, ty, window.innerWidth, window.innerHeight);
      if (p) return p;
    }
    const tilePx = getTilePx();
    return {
      x: window.innerWidth / 2 + (tx - camera.x) * tilePx,
      y: window.innerHeight / 2 + (ty - camera.y) * tilePx,
    };
  }

  function screenToTile(screenX, screenY) {
    const rect = worldCanvas.getBoundingClientRect();
    if (window.AOE_VIEWPORT_3D && window.AOE_VIEWPORT_3D.isEnabled()) {
      const hit = window.AOE_VIEWPORT_3D.screenToTile(screenX, screenY, rect.width, rect.height);
      if (hit) return hit;
    }
    const tilePx = getTilePx();
    return {
      tx: camera.x + (screenX - rect.width / 2) / tilePx,
      ty: camera.y + (screenY - rect.height / 2) / tilePx,
    };
  }

  function updateZoomButtons() {
    if (!btnZoomOut || !btnZoomIn) return;
    btnZoomOut.disabled = camera.zoom <= MIN_ZOOM + 0.001;
    btnZoomIn.disabled = camera.zoom >= MAX_ZOOM - 0.001;
  }

  function adjustZoom(factor) {
    if (!world) return;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, camera.zoom * factor));
    if (nextZoom === camera.zoom) return;
    camera.zoom = nextZoom;
    clampCamera();
    updateZoomButtons();
    positionActivePopup();
  }

  function jumpToMinimapEvent(e) {
    if (!world) return;
    const rect = minimapCanvas.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    camera.x = nx * world.width;
    camera.y = ny * world.height;
    clampCamera();
    positionActivePopup();
  }

  function clampCamera() {
    if (!world || !worldCanvas) return;
    const rect = worldCanvas.getBoundingClientRect();
    const tilePx = getTilePx();
    const halfViewW = rect.width / (2 * tilePx);
    const halfViewH = rect.height / (2 * tilePx);

    if (halfViewW * 2 >= world.width) {
      camera.x = world.width / 2;
    } else {
      camera.x = Math.max(halfViewW, Math.min(world.width - halfViewW, camera.x));
    }

    if (halfViewH * 2 >= world.height) {
      camera.y = world.height / 2;
    } else {
      camera.y = Math.max(halfViewH, Math.min(world.height - halfViewH, camera.y));
    }
  }

  function resizeCanvas() {
    const baseDpr = Math.min(window.devicePixelRatio || 1, hwProfile.maxDpr);
    const dpr = Math.max(0.7, baseDpr * dynRes.scale);
    const w = window.innerWidth;
    const h = window.innerHeight;
    baseTilePx = Math.sqrt((w * h) / FIXED_VISIBLE_TILE_AREA);
    worldCanvas.width = Math.floor(w * dpr);
    worldCanvas.height = Math.floor(h * dpr);
    worldCanvas.style.width = `${w}px`;
    worldCanvas.style.height = `${h}px`;
    worldCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (window.AOE_VIEWPORT_3D) {
      window.AOE_VIEWPORT_3D.resize(w, h, dynRes.scale);
    }
  }

  function updateFogButton() {
    btnToggleFog.textContent = fogEnabled ? t('fog_on') : t('fog_off');
    btnToggleFog.classList.toggle('active', fogEnabled);
  }

  function updateHudCounters() {
    if (!sim) return;
    const me = SIM.getPlayerBySlot(sim, mySlot);
    if (me) {
      elResWood.textContent = String(me.resources.wood);
      elResIron.textContent = String(me.resources.iron);
      if (elResGold) elResGold.textContent = String(me.resources.gold || 0);
      elResFood.textContent = String(me.resources.food);
      elResPop.textContent = `${SIM.getPlayerPopulation(sim, mySlot)}/${SIM.getPlayerPopCap(sim, mySlot)}`;
    }

    const popHtml = sim.players
      .map((p) => {
        const pop = SIM.getPlayerPopulation(sim, p.slot);
        const cap = SIM.getPlayerPopCap(sim, p.slot);
        const isRevBoss = SIM.isRevolutionBoss && SIM.isRevolutionBoss(sim, p.slot);
        const teamBadge = isRevBoss
          ? `<span class="pop-team-badge rev-boss" title="Revolution Boss (300 Pop · ${sim.revolutionEnemyCount}× Res · ½ Build · +20 Troop HP)">👑</span>`
          : sim.gameMode === 'revolution'
          ? `<span class="pop-team-badge t2">⚔️</span>`
          : sim.teamMode && p.team
          ? `<span class="pop-team-badge t${p.team}">T${p.team}</span>`
          : '';
        return `
          <div class="pop-row${p.slot === mySlot ? ' is-human' : ''}${isRevBoss ? ' is-rev-boss' : ''}${p.eliminated ? ' eliminated' : ''}">
            <div class="pop-row-left">
              <span class="pop-dot" style="background:${p.color.hex}"></span>
              ${teamBadge}
              <span class="pop-name">${escapeHtml(p.name)}</span>
            </div>
            <span class="pop-count">${pop}/${cap}</span>
          </div>
        `;
      })
      .join('');

    if (popHtml !== lastPopBoardHtml) {
      lastPopBoardHtml = popHtml;
      elPopBoardList.innerHTML = popHtml;
    }

    if (!elBuildMenu.classList.contains('hidden')) {
      renderBuildList();
    }
    if (elTributeMenu && !elTributeMenu.classList.contains('hidden')) {
      renderTributePanel();
    }
    syncTributeButtonVisibility();
    checkIncomingTributeNotifications();
    refreshSquadUI();
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function markMinimapDirty(full = false) {
    minimapDirty = true;
    if (full) minimapFullDirty = true;
    if (window.AOE_RENDER_WORLD) window.AOE_RENDER_WORLD.markFogDirty();
  }

  function paintMinimapPixel(data, worldRef, idx) {
    const p = idx << 2;
    if (fogEnabled && worldRef.explored[idx] === 0) {
      data[p] = FOG_RGB[0];
      data[p + 1] = FOG_RGB[1];
      data[p + 2] = FOG_RGB[2];
      data[p + 3] = 255;
      return;
    }
    if (worldRef.goldTileIndex && worldRef.goldTileIndex[idx] >= 0) {
      const gm = worldRef.goldMines[worldRef.goldTileIndex[idx]];
      if (gm && gm.goldRemaining > 0) {
        data[p] = 248;
        data[p + 1] = 204;
        data[p + 2] = 48;
        data[p + 3] = 255;
        return;
      }
    }
    if (worldRef.bushes[idx] > 0) {
      data[p] = 175;
      data[p + 1] = 58;
      data[p + 2] = 66;
      data[p + 3] = 255;
      return;
    }
    const rgb = getTileRgb(worldRef.terrain[idx], worldRef.elevation[idx]);
    let r = rgb[0];
    let g = rgb[1];
    let b = rgb[2];
    if (worldRef.trees[idx] > 0) {
      r = Math.max(0, Math.round(r * 0.56));
      g = Math.max(0, Math.round(g * 0.68));
      b = Math.max(0, Math.round(b * 0.52));
    }
    data[p] = r;
    data[p + 1] = g;
    data[p + 2] = b;
    data[p + 3] = 255;
  }

  function rebuildMinimapBuffer(force = false) {
    if (!world) return;
    const now = performance.now();
    if (!force && now - lastMinimapRebuildTime < MINIMAP_REBUILD_INTERVAL_MS) {
      minimapDirty = true;
      return;
    }
    minimapDirty = false;
    lastMinimapRebuildTime = now;

    const { width, height } = world;
    const needInit =
      !minimapImageData ||
      minimapBuffer.width !== width ||
      minimapBuffer.height !== height;
    if (needInit) {
      minimapBuffer.width = width;
      minimapBuffer.height = height;
      minimapImageData = minimapBufferCtx.createImageData(width, height);
      minimapFullDirty = true;
    }
    const data = minimapImageData.data;

    // Fast incremental dirty-rect update (patches only changed pixels instead of all 193,600 tiles!)
    const dirtyRects = world._dirtyMinimapRects;
    if (!minimapFullDirty && dirtyRects && dirtyRects.length > 0) {
      let uMinX = width;
      let uMinY = height;
      let uMaxX = -1;
      let uMaxY = -1;
      for (let k = 0; k < dirtyRects.length; k++) {
        const rc = dirtyRects[k];
        const x0 = Math.max(0, rc.minX);
        const y0 = Math.max(0, rc.minY);
        const x1 = Math.min(width - 1, rc.maxX);
        const y1 = Math.min(height - 1, rc.maxY);
        if (x0 < uMinX) uMinX = x0;
        if (y0 < uMinY) uMinY = y0;
        if (x1 > uMaxX) uMaxX = x1;
        if (y1 > uMaxY) uMaxY = y1;
        for (let y = y0; y <= y1; y++) {
          const row = y * width;
          for (let x = x0; x <= x1; x++) {
            paintMinimapPixel(data, world, row + x);
          }
        }
      }
      dirtyRects.length = 0;
      if (uMaxX >= uMinX && uMaxY >= uMinY) {
        minimapBufferCtx.putImageData(
          minimapImageData,
          0,
          0,
          uMinX,
          uMinY,
          uMaxX - uMinX + 1,
          uMaxY - uMinY + 1
        );
      }
      return;
    }

    if (!minimapFullDirty) {
      return;
    }

    minimapFullDirty = false;
    if (dirtyRects) dirtyRects.length = 0;
    const total = width * height;
    for (let i = 0; i < total; i++) {
      paintMinimapPixel(data, world, i);
    }
    minimapBufferCtx.putImageData(minimapImageData, 0, 0);
  }

  function updateHoverInspector(e) {
    if (!world || !elHudTileInfo) return;
    const rect = worldCanvas.getBoundingClientRect();
    const { tx, ty } = screenToTile(e.clientX - rect.left, e.clientY - rect.top);
    const gx = Math.floor(tx);
    const gy = Math.floor(ty);
    const info = getTerrainInfo(world, gx, gy);
    if (!info) return;

    if (fogEnabled && !info.explored) {
      elHudTileInfo.innerHTML = `<strong>${escapeHtml(t('unexplored'))}</strong> <span>(${gx}, ${gy})</span>`;
      return;
    }

    const elevLabel = info.elevation === 0 ? t('water_level') : t('altitude_n', { n: info.elevation });
    const tLabel = I18N ? I18N.terrainLabel(info.label) : info.label;
    const tDetail = info.hasGold
      ? t('gold_mtn_detail', { rem: info.goldRemaining, max: info.maxGold })
      : I18N
      ? I18N.terrainDetail(info.detail, info.rangeBonus)
      : info.detail;
    elHudTileInfo.innerHTML = `
      <strong>${escapeHtml(tLabel)}</strong>
      <span class="sep">·</span>
      <span>${escapeHtml(elevLabel)}</span>
      <span class="sep">·</span>
      <span class="muted">${escapeHtml(tDetail)}</span>
      <span class="sep">·</span>
      <span class="coords">(${gx}, ${gy})</span>
    `;
  }

  function showGameOverModal(gameOver) {
    hideAllPopups();
    cancelActiveMode();
    closeBuildMenu();
    refreshSquadUI();

    const isVictory = gameOver.result === 'victory';
    if (window.AOE_AUDIO) {
      window.AOE_AUDIO.play(isVictory ? 'victory' : 'defeat');
    }
    elGameOverCard.classList.toggle('defeat', !isVictory);
    elGameOverEyebrow.textContent = isVictory ? t('empire_triumphant') : t('empire_fallen');
    elGameOverTitle.textContent = isVictory ? t('victory') : t('defeat');
    elGameOverReason.textContent = gameOver.reason;

    if (sim) {
      const me = SIM.getPlayerBySlot(sim, mySlot);
      const pop = SIM.getPlayerPopulation(sim, mySlot);
      const cap = SIM.getPlayerPopCap(sim, mySlot);
      const mins = Math.floor(sim.elapsed / 60);
      const secs = Math.floor(sim.elapsed % 60);
      const timeStr = `${mins}:${String(secs).padStart(2, '0')}`;
      const socName = me && me.society ? (I18N ? I18N.societyName(me.society.id) : me.society.name) : t('empire');
      const bCount = SIM.getOwnedBuildings(sim, mySlot).length;
      elGameOverStats.innerHTML = `
        <span class="summary-chip">${escapeHtml(t('stat_empire'))} <strong>${escapeHtml(me ? me.name : t('player_n', { n: 1 }))} (${escapeHtml(socName)})</strong></span>
        <span class="summary-chip">${escapeHtml(t('stat_time'))} <strong>${timeStr}</strong></span>
        <span class="summary-chip">${escapeHtml(t('stat_pop'))} <strong>${pop}/${cap}</strong></span>
        <span class="summary-chip">${escapeHtml(t('stat_buildings'))} <strong>${bCount}</strong></span>
      `;
    }

    btnGameOverReplay.classList.toggle('hidden', netMode !== 'single');
    elGameOverModal.removeAttribute('inert');
    if (elMatchStatsModal) elMatchStatsModal.removeAttribute('inert');
    elGameOverModal.classList.remove('hidden');
  }

  function openMatchStatsModal() {
    if (!sim || !elMatchStatsModal) return;
    activeStatsTab = 'overview';
    if (elStatsTabs) {
      elStatsTabs.querySelectorAll('.rules-tab').forEach((btn) => {
        const isAct = btn.dataset.stab === 'overview';
        btn.classList.toggle('active', isAct);
        btn.setAttribute('aria-selected', String(isAct));
      });
    }
    renderMatchStatsContent();
    elGameOverModal.classList.add('hidden');
    elMatchStatsModal.removeAttribute('inert');
    elMatchStatsModal.classList.remove('hidden');
  }

  function closeMatchStatsModal() {
    if (elMatchStatsModal) elMatchStatsModal.classList.add('hidden');
    if (sim && sim.gameOver && elGameOverModal) {
      elGameOverModal.removeAttribute('inert');
      elGameOverModal.classList.remove('hidden');
    }
  }

  function renderMatchStatsContent() {
    if (!sim || !elStatsHeroCards || !elStatsBody) return;
    const rows = sim.players.map((p) => {
      const st = p.stats || {};
      const curPop = SIM.getPlayerPopulation(sim, p.slot);
      const cap = SIM.getPlayerPopCap(sim, p.slot);
      const peakPop = Math.max(curPop, st.peakPop || 2);
      const wood = Math.round(st.woodGathered || 0);
      const iron = Math.round(st.ironGathered || 0);
      const gold = Math.round(st.goldGathered || 0);
      const food = Math.round(st.foodGathered || 0);
      const totalRes = wood + iron + gold + food;
      const kills = st.kills || 0;
      const deaths = st.deaths || 0;
      const dmg = Math.round(st.damageDealt || 0);
      const razed = st.buildingsDestroyed || 0;
      const conv = st.conversions || 0;
      const trained = st.unitsTrained || 0;
      const built = st.buildingsBuilt || 0;
      const bAlive = SIM.getOwnedBuildings(sim, p.slot).length;
      const tribSent = Math.round(st.tributeSent || 0);
      const tribRecv = Math.round(st.tributeReceived || 0);
      const isWinner =
        (sim.matchWinningTeam != null && p.team === sim.matchWinningTeam) ||
        (sim.matchWinnerSlot != null && p.slot === sim.matchWinnerSlot);
      const socName = p.society && I18N ? I18N.societyName(p.society.id) : (p.society ? p.society.name : '');
      return {
        slot: p.slot,
        name: p.name,
        socName,
        colorHex: p.color ? p.color.hex : '#888',
        team: p.team,
        eliminated: Boolean(p.eliminated),
        isWinner,
        isLocal: p.slot === mySlot,
        kills,
        deaths,
        dmg,
        razed,
        conv,
        wood,
        iron,
        gold,
        food,
        totalRes,
        curPop,
        cap,
        peakPop,
        trained,
        built,
        bAlive,
        tribSent,
        tribRecv,
      };
    });

    rows.sort((a, b) => {
      if (a.isWinner !== b.isWinner) return a.isWinner ? -1 : 1;
      return (b.kills * 50 + b.dmg + b.totalRes) - (a.kills * 50 + a.dmg + a.totalRes);
    });

    const me = rows.find((r) => r.isLocal) || rows[0];
    const maxKills = Math.max(1, ...rows.map((r) => r.kills));
    const maxDmg = Math.max(1, ...rows.map((r) => r.dmg));
    const maxRes = Math.max(1, ...rows.map((r) => r.totalRes));
    const maxPop = Math.max(1, ...rows.map((r) => r.peakPop));

    if (me) {
      const kdStr = me.deaths > 0 ? (me.kills / me.deaths).toFixed(2) : String(me.kills);
      elStatsHeroCards.innerHTML = `
        <div class="stats-hero-card">
          <div class="stats-hero-label">${escapeHtml(t('stats_kills_losses'))}</div>
          <div class="stats-hero-val">${me.kills} / ${me.deaths}</div>
          <div class="stats-hero-sub">K/D ${kdStr} · ${escapeHtml(t('stats_razed_short'))} ${me.razed}</div>
        </div>
        <div class="stats-hero-card">
          <div class="stats-hero-label">${escapeHtml(t('stats_damage_dealt'))}</div>
          <div class="stats-hero-val">${me.dmg.toLocaleString()}</div>
          <div class="stats-hero-sub">${escapeHtml(t('stats_conv_short'))}: ${me.conv}</div>
        </div>
        <div class="stats-hero-card">
          <div class="stats-hero-label">${escapeHtml(t('stats_peak_pop'))}</div>
          <div class="stats-hero-val">${me.peakPop}</div>
          <div class="stats-hero-sub">${escapeHtml(t('stats_end_pop'))}: ${me.curPop}/${me.cap} · ${escapeHtml(t('stats_trained'))}: ${me.trained}</div>
        </div>
        <div class="stats-hero-card">
          <div class="stats-hero-label">${escapeHtml(t('stats_total_res'))}</div>
          <div class="stats-hero-val">${me.totalRes.toLocaleString()}</div>
          <div class="stats-hero-sub">🪵${me.wood} ⛏️${me.iron} 🪙${me.gold} 🍓${me.food}</div>
        </div>
      `;
    }

    const topKiller = rows.reduce((best, r) => (r.kills > best.kills ? r : best), rows[0]);
    const topDamager = rows.reduce((best, r) => (r.dmg > best.dmg ? r : best), rows[0]);
    const topEcon = rows.reduce((best, r) => (r.totalRes > best.totalRes ? r : best), rows[0]);

    const mvpBar = `
      <div class="stats-mvp-bar">
        <span class="stats-mvp-chip">⚔️ ${escapeHtml(t('stats_mvp_kills'))}: <strong>${escapeHtml(topKiller.name)}</strong> (${topKiller.kills})</span>
        <span class="stats-mvp-chip">💥 ${escapeHtml(t('stats_mvp_dmg'))}: <strong>${escapeHtml(topDamager.name)}</strong> (${topDamager.dmg.toLocaleString()})</span>
        <span class="stats-mvp-chip">💰 ${escapeHtml(t('stats_mvp_econ'))}: <strong>${escapeHtml(topEcon.name)}</strong> (${topEcon.totalRes.toLocaleString()})</span>
      </div>
    `;

    const playerCell = (r) => {
      const tBadge = sim.teamMode && r.team ? `<span class="pop-team-badge team-${r.team}">T${r.team}</span>` : '';
      const crown = r.isWinner ? '👑 ' : '';
      return `<div class="stats-player-cell"><span class="pop-dot" style="background:${r.colorHex}"></span>${tBadge}<span>${crown}${escapeHtml(r.name)}</span><span class="muted" style="font-size:11px;">(${escapeHtml(r.socName)})</span></div>`;
    };

    let headers = [];
    let bodyRows = '';

    if (activeStatsTab === 'military') {
      headers = [
        t('stats_col_empire'),
        t('stats_col_kills'),
        t('stats_col_deaths'),
        t('stats_col_damage'),
        t('stats_col_razed'),
        t('stats_col_conv'),
      ];
      bodyRows = rows
        .map(
          (r) => `<tr class="${r.isLocal ? 'is-local' : ''}${r.isWinner ? ' is-winner' : ''}">
            <td>${playerCell(r)}</td>
            <td class="${r.kills > 0 && r.kills === maxKills ? 'is-top' : ''}">${r.kills}</td>
            <td>${r.deaths}</td>
            <td class="${r.dmg > 0 && r.dmg === maxDmg ? 'is-top' : ''}">${r.dmg.toLocaleString()}</td>
            <td>${r.razed}</td>
            <td>${r.conv}</td>
          </tr>`
        )
        .join('');
    } else if (activeStatsTab === 'economy') {
      headers = [
        t('stats_col_empire'),
        t('res_wood'),
        t('res_iron'),
        t('res_gold'),
        t('res_food'),
        t('stats_col_total_res'),
        t('stats_col_tribute'),
      ];
      bodyRows = rows
        .map(
          (r) => `<tr class="${r.isLocal ? 'is-local' : ''}${r.isWinner ? ' is-winner' : ''}">
            <td>${playerCell(r)}</td>
            <td>${r.wood.toLocaleString()}</td>
            <td>${r.iron.toLocaleString()}</td>
            <td>${r.gold.toLocaleString()}</td>
            <td>${r.food.toLocaleString()}</td>
            <td class="${r.totalRes > 0 && r.totalRes === maxRes ? 'is-top' : ''}">${r.totalRes.toLocaleString()}</td>
            <td>${r.tribSent} / ${r.tribRecv}</td>
          </tr>`
        )
        .join('');
    } else if (activeStatsTab === 'empire') {
      headers = [
        t('stats_col_empire'),
        t('stats_col_peak_pop'),
        t('stats_col_end_pop'),
        t('stats_col_trained'),
        t('stats_col_built'),
        t('stats_col_bldgs_left'),
      ];
      bodyRows = rows
        .map(
          (r) => `<tr class="${r.isLocal ? 'is-local' : ''}${r.isWinner ? ' is-winner' : ''}">
            <td>${playerCell(r)}</td>
            <td class="${r.peakPop === maxPop ? 'is-top' : ''}">${r.peakPop}</td>
            <td>${r.curPop}/${r.cap}</td>
            <td>${r.trained}</td>
            <td>${r.built}</td>
            <td>${r.bAlive}</td>
          </tr>`
        )
        .join('');
    } else {
      headers = [
        t('stats_col_empire'),
        t('stats_col_kills'),
        t('stats_col_damage'),
        t('stats_col_peak_pop'),
        t('stats_col_total_res'),
        t('stats_col_trained'),
        t('stats_col_built'),
      ];
      bodyRows = rows
        .map(
          (r) => `<tr class="${r.isLocal ? 'is-local' : ''}${r.isWinner ? ' is-winner' : ''}">
            <td>${playerCell(r)}</td>
            <td class="${r.kills > 0 && r.kills === maxKills ? 'is-top' : ''}">${r.kills}</td>
            <td class="${r.dmg > 0 && r.dmg === maxDmg ? 'is-top' : ''}">${r.dmg.toLocaleString()}</td>
            <td class="${r.peakPop === maxPop ? 'is-top' : ''}">${r.peakPop}</td>
            <td class="${r.totalRes > 0 && r.totalRes === maxRes ? 'is-top' : ''}">${r.totalRes.toLocaleString()}</td>
            <td>${r.trained}</td>
            <td>${r.built}</td>
          </tr>`
        )
        .join('');
    }

    elStatsBody.innerHTML = `
      ${mvpBar}
      <div class="rules-table-wrap">
        <table class="stats-table">
          <thead><tr>${headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </div>
    `;
  }

  function formatMatchTime(sec) {
    const total = Math.max(0, Math.floor(sec || 0));
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    const mm = String(mins).padStart(2, '0');
    const ss = String(secs).padStart(2, '0');
    return hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
  }

  function updateMatchClockDisplay() {
    if (!elHudMatchClock || !sim) return;
    const sec = Math.max(0, Math.floor(sim.elapsed || 0));
    if (sec !== lastClockSec) {
      lastClockSec = sec;
      elHudMatchClock.textContent = formatMatchTime(sec);
    }
  }

  function updateNetDiagBadge(diag) {
    if (!btnNetDiag || !elNetDiagDot || !elNetDiagLabel) return;
    if (netMode === 'single') {
      btnNetDiag.classList.add('hidden');
      return;
    }
    btnNetDiag.classList.remove('hidden');
    const d = diag || (window.AOE_NET ? window.AOE_NET.getDiagnostics() : null);
    if (!d) return;
    let status = 'ok';
    if (!d.connected || d.reconnecting || d.iceState === 'failed' || d.iceState === 'disconnected') {
      status = 'bad';
    } else if ((d.rttMs !== null && d.rttMs > 180) || d.bufferedAmount > 32768) {
      status = 'warn';
    }
    elNetDiagDot.className = `net-dot ${status}`;
    const tr = (d.transport || 'p2p').toUpperCase();
    elNetDiagLabel.textContent = d.reconnecting
      ? t('reconnecting_short')
      : d.rttMs !== null
      ? `${d.rttMs}ms`
      : tr;
    if (elNetDiagModal && !elNetDiagModal.classList.contains('hidden') && window._aoeRenderNetDiag) {
      window._aoeRenderNetDiag();
    }
  }

  function startLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    if (hostBgInterval) {
      if (typeof hostBgInterval.stop === 'function') hostBgInterval.stop();
      else clearInterval(hostBgInterval);
      hostBgInterval = null;
    }
    lastFrameTime = performance.now();
    lastClockSec = -1;
    updateMatchClockDisplay();
    rafId = requestAnimationFrame(tickFrame);

    // Keep Host simulation & snapshot broadcasts ticking reliably via Web Worker even when Host tab is backgrounded
    if (netMode === 'host') {
      const hostBgTick = () => {
        if (!isActive || !world || !sim || netMode !== 'host') return;
        const now = performance.now();
        if (now - lastFrameTime >= 110) {
          const dt = Math.min(0.25, Math.max(0, (now - lastFrameTime) / 1000));
          lastFrameTime = now;
          SIM.update(sim, dt, {
            onWorldDirty: () => markMinimapDirty(),
            onHudDirty: () => updateHudCounters(),
            onGameOver: (g) => showGameOverModal(g),
          });
          if (window.AOE_NET) {
            lastSnapshotSentAt = now;
            window.AOE_NET.sendState(SIM.createSnapshot(sim));
          }
        }
      };
      try {
        const blob = new Blob([`setInterval(() => postMessage(1), 100);`], { type: 'application/javascript' });
        const url = URL.createObjectURL(blob);
        const w = new Worker(url);
        URL.revokeObjectURL(url);
        w.onmessage = hostBgTick;
        hostBgInterval = {
          stop() {
            try {
              w.terminate();
            } catch (_) {}
          },
        };
      } catch (_) {
        const id = setInterval(hostBgTick, 100);
        hostBgInterval = { stop: () => clearInterval(id) };
      }
    }
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (hostBgInterval) {
      if (typeof hostBgInterval.stop === 'function') hostBgInterval.stop();
      else clearInterval(hostBgInterval);
      hostBgInterval = null;
    }
  }

  function clearNetListeners() {
    netUnsubscribers.forEach((unsub) => {
      try {
        unsub();
      } catch (_) {}
    });
    netUnsubscribers = [];
  }

  function setupNetListeners() {
    clearNetListeners();
    updateNetDiagBadge();
    if (netMode === 'single' || !window.AOE_NET) return;

    if (typeof window.AOE_NET.setMatchTimeProvider === 'function') {
      window.AOE_NET.setMatchTimeProvider(() => formatMatchTime(sim ? sim.elapsed : 0));
    }
    netUnsubscribers.push(
      window.AOE_NET.on('diagnostics', (diag) => {
        updateNetDiagBadge(diag);
      })
    );

    let elReconnectBanner = null;
    function setReconnectBanner(msg) {
      if (!elGameScreen) return;
      if (!msg) {
        if (elReconnectBanner) elReconnectBanner.classList.add('hidden');
        return;
      }
      if (!elReconnectBanner) {
        elReconnectBanner = document.getElementById('net-reconnect-banner');
      }
      if (!elReconnectBanner) {
        elReconnectBanner = document.createElement('div');
        elReconnectBanner.id = 'net-reconnect-banner';
        elReconnectBanner.style.cssText =
          'position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:55;' +
          'padding:8px 16px;border-radius:999px;background:rgba(36,24,12,0.95);' +
          'border:1px solid #f2d586;color:#f2d586;font-size:0.82rem;font-weight:700;' +
          'box-shadow:0 8px 24px rgba(0,0,0,0.6);pointer-events:none;white-space:nowrap;';
        elGameScreen.appendChild(elReconnectBanner);
      }
      elReconnectBanner.textContent = msg;
      elReconnectBanner.classList.remove('hidden');
    }

    if (netMode === 'host') {
      netUnsubscribers.push(
        window.AOE_NET.on('command', (senderSlot, action, payload) => {
          if (!sim || !isActive) return;
          const res = SIM.executeRemoteCommand(sim, senderSlot, action, payload);
          if (res && res.ok) {
            updateHudCounters();
            if (action === 'place_building' || action === 'move_building') markMinimapDirty();
            // Push responsive snapshot with 60ms burst throttle so multi-player clicks never flood SCTP
            const now = performance.now();
            if (now - lastSnapshotSentAt >= 60) {
              lastSnapshotSentAt = now;
              window.AOE_NET.sendState(SIM.createSnapshot(sim));
            }
          }
        })
      );

      netUnsubscribers.push(
        window.AOE_NET.on('playerLeft', (slot) => {
          if (!sim || !isActive) return;
          const p = SIM.getPlayerBySlot(sim, slot);
          SIM.convertPlayerToAi(sim, slot);
          if (p) {
            sim.floatingTexts.push({
              x: camera.x,
              y: camera.y - 2,
              text: t('ft_left_ai', { name: p.name }),
              color: '#f2d586',
              age: 0,
              duration: 2.5,
            });
          }
        })
      );

      netUnsubscribers.push(
        window.AOE_NET.on('playerRejoined', (slot, playerName) => {
          if (!sim || !isActive) return;
          SIM.restorePlayerToHuman(sim, slot);
          const p = SIM.getPlayerBySlot(sim, slot);
          const label = (p && p.name) || playerName || `Player ${slot}`;
          sim.floatingTexts.push({
            x: camera.x,
            y: camera.y - 2,
            text: t('ft_rejoined', { name: label }),
            color: '#9ae6b4',
            age: 0,
            duration: 2.5,
          });
          // Send targeted full-world resync snapshot immediately to the rejoining player
          if (window.AOE_NET && typeof window.AOE_NET.sendStateToSlot === 'function') {
            window.AOE_NET.sendStateToSlot(slot, SIM.createSnapshot(sim, { fullWorld: true }));
          }
        })
      );
    } else if (netMode === 'guest') {
      netUnsubscribers.push(
        window.AOE_NET.on('state', (snap) => {
          if (!sim || !isActive) return;
          setReconnectBanner(null);
          const res = SIM.applySnapshot(sim, snap);
          if (res.worldDirty) markMinimapDirty();
          if (res.hudDirty) updateHudCounters();
          if (res.ended && sim.gameOver) showGameOverModal(sim.gameOver);
        })
      );

      netUnsubscribers.push(
        window.AOE_NET.on('reconnecting', ({ attempt, maxAttempts }) => {
          if (!isActive) return;
          setReconnectBanner(t('net_reconnecting', { a: attempt, m: maxAttempts }));
        })
      );

      netUnsubscribers.push(
        window.AOE_NET.on('reconnected', () => {
          if (!isActive || !sim) return;
          setReconnectBanner(null);
          sim.floatingTexts.push({
            x: camera.x,
            y: camera.y - 1.8,
            text: t('net_reconnected'),
            color: '#9ae6b4',
            age: 0,
            duration: 2.2,
          });
        })
      );

      netUnsubscribers.push(
        window.AOE_NET.on('hostDisconnected', (message) => {
          if (!isActive) return;
          setReconnectBanner(null);
          showGameOverModal({
            result: 'defeat',
            reason: message || 'The host disconnected from the match.',
          });
        })
      );
    }
  }

  function tickFrame(now) {
    if (!isActive || !world || !sim) {
      rafId = null;
      return;
    }
    const _prof = window.AOE_PASS_PROF || null;
    const _tWork0 = performance.now();
    const dt = Math.max(0, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    const _tSim0 = _prof ? performance.now() : 0;
    if (netMode === 'guest') {
      // Smoothly interpolate unit positions between ~12.5Hz Host snapshots
      const alpha = Math.min(1, dt * 16);
      for (const u of sim.units) {
        if (typeof u._netX === 'number' && typeof u._netY === 'number') {
          const dx = (u._netX - u.x) * alpha;
          const dy = (u._netY - u.y) * alpha;
          const step = Math.hypot(dx, dy);
          if (step > 0.002) {
            u.walkPhase = ((u.walkPhase || 0) + step * 3.9) % (Math.PI * 2);
          }
          u.x += dx;
          u.y += dy;
        }
      }
      for (let i = sim.floatingTexts.length - 1; i >= 0; i--) {
        sim.floatingTexts[i].age += Math.min(dt, 0.05);
        if (sim.floatingTexts[i].age >= sim.floatingTexts[i].duration) {
          sim.floatingTexts.splice(i, 1);
        }
      }
    } else {
      SIM.update(sim, dt, {
        onWorldDirty: () => markMinimapDirty(),
        onHudDirty: () => updateHudCounters(),
        onGameOver: (g) => showGameOverModal(g),
      });

      if (netMode === 'host' && window.AOE_NET && now - lastSnapshotSentAt >= SNAPSHOT_INTERVAL_MS) {
        lastSnapshotSentAt = now;
        window.AOE_NET.sendState(SIM.createSnapshot(sim));
      }
    }

    const _tFx0 = _prof ? performance.now() : 0;
    if (_prof) _prof.simMs = _tFx0 - _tSim0;

    // Update pooled FX engine (only emits ambient smoke/fire/dust inside viewport)
    if (window.AOE_RENDER_FX) {
      const tilePxNow = getTilePx();
      const halfTilesW = window.innerWidth / (2 * tilePxNow);
      const halfTilesH = window.innerHeight / (2 * tilePxNow);
      window.AOE_RENDER_FX.update(
        sim,
        dt,
        camera.x - halfTilesW,
        camera.x + halfTilesW,
        camera.y - halfTilesH,
        camera.y + halfTilesH
      );
    }

    if (_prof) _prof.fxUpdateMs = performance.now() - _tFx0;
    const _tHud0 = _prof ? performance.now() : 0;
    if (minimapDirty && now - lastMinimapRebuildTime >= MINIMAP_REBUILD_INTERVAL_MS) {
      rebuildMinimapBuffer(true);
    }

    // Update live upkeep countdown once per second
    const remUpkeep = Math.max(0, Math.ceil(SIM.UPKEEP_INTERVAL - sim.upkeepTimer));
    if (remUpkeep !== lastUpkeepDisplaySec) {
      lastUpkeepDisplaySec = remUpkeep;
      elResUpkeep.textContent = `${remUpkeep}s`;
    }
    updateMatchClockDisplay();

    // Keep open Base/Troop/Villager popups live
    if (!elBasePopup.classList.contains('hidden')) refreshBasePopup();
    if (!elVillagerPopup.classList.contains('hidden')) refreshVillagerHp();
    if (!elTroopPopup.classList.contains('hidden')) {
      refreshTroopPopup();
      positionActivePopup();
    }

    const _tDraw0 = performance.now();
    if (_prof) _prof.hudMinimapRebuildMs = _tDraw0 - _tHud0;
    drawWorld(dt);
    const _tMm0 = _prof ? performance.now() : 0;
    drawMinimap();
    const _tEnd = performance.now();
    if (_prof) _prof.minimapDrawMs = _tEnd - _tMm0;
    const _workMs = _tEnd - _tWork0;
    window.AOE_PERF_LAST_DRAW_MS = _tEnd - _tDraw0;
    window.AOE_PERF_LAST_WORK_MS = _workMs;
    updateDynamicRes(_workMs, dt);

    rafId = requestAnimationFrame(tickFrame);
  }

  function drawWorld(dt = 0.016) {
    const viewW = window.innerWidth;
    const viewH = window.innerHeight;
    const tilePx = getTilePx();

    // Primary WebGL2 3D Engine Path (with transparent 2D overlay for placement tooltip, training bars & box-select)
    if (window.AOE_VIEWPORT_3D && window.AOE_VIEWPORT_3D.isEnabled()) {
      let placementGhost = null;
      const activePlaceType = placingBuildingType || (relocatingBuildingId && SIM.getBuildingById(sim, relocatingBuildingId)?.type);
      if (activePlaceType && hoverWorld && hoverWorld.valid) {
        const snapped = SIM.snapBuildingPos(activePlaceType, hoverWorld.x, hoverWorld.y);
        const check = relocatingBuildingId
          ? SIM.canPlaceBuilding(sim, mySlot, activePlaceType, snapped.x, snapped.y, {
              ignoreBuildingId: relocatingBuildingId,
              skipCostCheck: true,
              skipVillagerCheck: true,
            })
          : SIM.canPlaceBuilding(sim, mySlot, activePlaceType, snapped.x, snapped.y);
        const gx = Math.max(0, Math.min(world.width - 1, Math.floor(snapped.x)));
        const gy = Math.max(0, Math.min(world.height - 1, Math.floor(snapped.y)));
        placementGhost = {
          active: true,
          type: activePlaceType,
          x: snapped.x,
          y: snapped.y,
          valid: Boolean(check && check.ok),
          reason: check && !check.ok ? check.reason || '' : '',
          elev: world.elevation ? world.elevation[gy * world.width + gx] : 1,
        };
      }

      const rendered = window.AOE_VIEWPORT_3D.renderFrame({
        sim,
        world,
        camera,
        fogEnabled,
        mySlot,
        placementGhost,
        dt,
        prof: window.AOE_PASS_PROF || null,
      });

      if (rendered) {
        worldCtx.clearRect(0, 0, viewW, viewH);

        // A. Crisp Training & Villager-Spawn Progress Bars floating over active 3D buildings
        const drawOverlayProgressPill = (wx, wy, yOffsetPx, labelText, pct, fillHex) => {
          const sp = tileToScreen(wx, wy);
          if (!sp || sp.x < -80 || sp.x > viewW + 80 || sp.y < -60 || sp.y > viewH + 60) return;
          const clamped = Math.max(0, Math.min(1, pct));
          const bw = 92;
          const bh = 22;
          const px = Math.round(sp.x - bw * 0.5);
          const py = Math.round(sp.y - yOffsetPx - bh);

          worldCtx.save();
          worldCtx.fillStyle = 'rgba(14, 12, 9, 0.88)';
          worldCtx.strokeStyle = 'rgba(242, 213, 134, 0.52)';
          worldCtx.lineWidth = 1;
          worldCtx.beginPath();
          worldCtx.roundRect(px, py, bw, bh, 5);
          worldCtx.fill();
          worldCtx.stroke();

          worldCtx.font = '600 10px Inter, system-ui, sans-serif';
          worldCtx.textAlign = 'center';
          worldCtx.textBaseline = 'top';
          worldCtx.fillStyle = '#f5efe2';
          worldCtx.fillText(labelText, px + bw * 0.5, py + 2.5);

          // Progress bar track + glowing fill
          const trackX = px + 6;
          const trackY = py + 15;
          const trackW = bw - 12;
          worldCtx.fillStyle = 'rgba(255, 255, 255, 0.16)';
          worldCtx.fillRect(trackX, trackY, trackW, 4);
          worldCtx.fillStyle = fillHex;
          worldCtx.fillRect(trackX, trackY, Math.max(2, trackW * clamped), 4);
          worldCtx.restore();
        };

        const bldgs = sim.buildings || [];
        const units = sim.units || [];
        const baseSpawnT = SIM.BASE_VILLAGER_SPAWN_TIME || 5.0;

        // 1) Bases currently spawning villagers (or recruiting villagers for direct military training)
        for (let i = 0; i < bldgs.length; i++) {
          const b = bldgs[i];
          if (!b || b.hp <= 0 || b.underConstruction) continue;
          if (b.type === 'base' && (b.spawnQueue || 0) > 0) {
            if (fogEnabled && b.ownerSlot !== mySlot) {
              const gx = Math.max(0, Math.min(world.width - 1, Math.floor(b.x)));
              const gy = Math.max(0, Math.min(world.height - 1, Math.floor(b.y)));
              if (!world.explored[gy * world.width + gx]) continue;
            }
            const pct = Math.min(1, (b.spawnTimer || 0) / baseSpawnT);
            const vLbl = I18N ? I18N.unitName('villager') : 'Villager';
            const qSuffix = b.spawnQueue > 1 ? ` ×${b.spawnQueue}` : '';
            drawOverlayProgressPill(
              b.x,
              b.y,
              Math.round(52 * Math.min(1.5, camera.zoom || 1)),
              `${vLbl} ${Math.round(pct * 100)}%${qSuffix}`,
              pct,
              '#f6c954'
            );
          }
        }

        // 2) Military buildings / Gold Mines actively training a villager into a troop or Miner
        for (let i = 0; i < units.length; i++) {
          const u = units[i];
          if (!u || u.hp <= 0 || u.state !== 'training' || !u.targetBuildingId || !(u.trainDuration > 0)) continue;
          const b = SIM.getBuildingById(sim, u.targetBuildingId);
          if (!b || b.hp <= 0) continue;
          if (fogEnabled && b.ownerSlot !== mySlot) {
            const gx = Math.max(0, Math.min(world.width - 1, Math.floor(b.x)));
            const gy = Math.max(0, Math.min(world.height - 1, Math.floor(b.y)));
            if (!world.explored[gy * world.width + gx]) continue;
          }
          const pct = Math.min(1, (u.trainTimer || 0) / u.trainDuration);
          const spec = SIM.TRAIN_TASK_MAP && SIM.TRAIN_TASK_MAP[u.assignedTask];
          const uType = spec ? spec.unitType : 'melee';
          const isMongolArcher = uType === 'archer' && SIM.getPlayerSocietyId(sim, u.ownerSlot) === 'mongolia';
          const uLbl = I18N ? I18N.unitName(uType, isMongolArcher) : (UNIT_TYPES[uType]?.name || 'Troop');
          drawOverlayProgressPill(
            b.x,
            b.y,
            Math.round(38 * Math.min(1.5, camera.zoom || 1)),
            `${uLbl} ${Math.round(pct * 100)}%`,
            pct,
            '#38bdf8'
          );
        }

        // B. Live Building Placement Preview Tooltip (shows exact footprint & flat-altitude status)
        if (placementGhost && placementGhost.active) {
          const sp = tileToScreen(placementGhost.x, placementGhost.y);
          if (sp) {
            const def = SIM.getBuildingDef(placementGhost.type);
            const bName = I18N ? I18N.buildingName(placementGhost.type) : (def ? def.name : placementGhost.type);
            const sizeTag = placementGhost.type === 'base' ? '4×4' : placementGhost.type === 'wall' ? '1×1' : '2×2';
            const tipText = placementGhost.valid
              ? `✓ ${bName} (${sizeTag} · ${t('alt_short', { n: placementGhost.elev })})`
              : `✖ ${placementGhost.reason || t('err_blocked_terrain')}`;
            worldCtx.save();
            worldCtx.font = '600 11.5px Inter, system-ui, sans-serif';
            const tw = Math.ceil(worldCtx.measureText(tipText).width) + 18;
            const th = 24;
            const tx = Math.max(10, Math.min(viewW - tw - 10, Math.round(sp.x - tw * 0.5)));
            const ty = Math.max(10, Math.min(viewH - th - 10, Math.round(sp.y + 30)));
            worldCtx.fillStyle = placementGhost.valid ? 'rgba(13, 38, 25, 0.90)' : 'rgba(56, 16, 16, 0.92)';
            worldCtx.strokeStyle = placementGhost.valid ? '#4ade80' : '#f87171';
            worldCtx.lineWidth = 1.4;
            worldCtx.beginPath();
            worldCtx.roundRect(tx, ty, tw, th, 6);
            worldCtx.fill();
            worldCtx.stroke();
            worldCtx.textAlign = 'center';
            worldCtx.textBaseline = 'middle';
            worldCtx.fillStyle = placementGhost.valid ? '#bbf7d0' : '#fecaca';
            worldCtx.fillText(tipText, tx + tw * 0.5, ty + th * 0.5 + 0.5);
            worldCtx.restore();
          }
        }

        if (isBoxSelecting && boxStartScreen && boxCurScreen) {
          const rect = worldCanvas.getBoundingClientRect();
          const x1 = boxStartScreen.x - rect.left;
          const y1 = boxStartScreen.y - rect.top;
          const x2 = boxCurScreen.x - rect.left;
          const y2 = boxCurScreen.y - rect.top;
          const bx = Math.min(x1, x2);
          const by = Math.min(y1, y2);
          const bw = Math.abs(x2 - x1);
          const bh = Math.abs(y2 - y1);
          worldCtx.save();
          worldCtx.fillStyle = 'rgba(242, 213, 134, 0.16)';
          worldCtx.strokeStyle = '#f2d586';
          worldCtx.lineWidth = 1.6;
          worldCtx.setLineDash([6, 4]);
          worldCtx.fillRect(bx, by, bw, bh);
          worldCtx.strokeRect(bx, by, bw, bh);
          worldCtx.restore();
        }
        return;
      }
    }

    // Fallback 2.5D Chunked + Sprite-Atlas + Pooled-FX World Renderer
    if (window.AOE_RENDER_WORLD) {
      window.AOE_RENDER_WORLD.drawWorld({
        ctx: worldCtx,
        world,
        sim,
        camera,
        tilePx,
        viewW,
        viewH,
        fogEnabled,
        mySlot,
        placingBuildingType,
        relocatingBuildingId,
        hoverWorld,
        isBoxSelecting,
        boxStartScreen,
        boxCurScreen,
        worldCanvas,
      });
      return;
    }

  }

  function drawMinimap() {
    if (!world || !sim || !minimapCtx) return;
    const mw = minimapCanvas.width;
    const mh = minimapCanvas.height;
    const scaleX = mw / world.width;
    const scaleY = mh / world.height;

    minimapCtx.imageSmoothingEnabled = true;
    minimapCtx.clearRect(0, 0, mw, mh);
    minimapCtx.drawImage(minimapBuffer, 0, 0, mw, mh);

    if (!fogEnabled && world.spawnOrigin) {
      const r = (world.initialVisionRadius || 26) * scaleX;
      minimapCtx.save();
      minimapCtx.strokeStyle = 'rgba(242, 213, 134, 0.72)';
      minimapCtx.setLineDash([4, 3]);
      minimapCtx.lineWidth = 1.25;
      minimapCtx.beginPath();
      minimapCtx.arc(world.spawnOrigin.tx * scaleX, world.spawnOrigin.ty * scaleY, r, 0, Math.PI * 2);
      minimapCtx.stroke();
      minimapCtx.restore();
    }

    // Cache player banner colors by slot (O(1) lookup inside 800-unit loop)
    for (let i = 0; i < sim.players.length; i++) {
      const p = sim.players[i];
      minimapSlotColors[p.slot] = p.color ? p.color.hex : '#ffffff';
    }

    // Draw buildings on minimap
    for (let i = 0; i < sim.buildings.length; i++) {
      const b = sim.buildings[i];
      const gx = Math.min(world.width - 1, Math.max(0, Math.floor(b.x)));
      const gy = Math.min(world.height - 1, Math.max(0, Math.floor(b.y)));
      if (fogEnabled && world.explored[gy * world.width + gx] === 0) continue;
      const mx = b.x * scaleX;
      const my = b.y * scaleY;
      const sz = b.type === 'base' ? 6 : 4;
      minimapCtx.fillStyle = minimapSlotColors[b.ownerSlot] || '#ffffff';
      minimapCtx.strokeStyle = b.type === 'base' ? '#ffffff' : 'rgba(0,0,0,0.6)';
      minimapCtx.lineWidth = 1;
      minimapCtx.fillRect(mx - sz / 2, my - sz / 2, sz, sz);
      minimapCtx.strokeRect(mx - sz / 2, my - sz / 2, sz, sz);
    }

    // Draw units on minimap
    for (let i = 0; i < sim.units.length; i++) {
      const u = sim.units[i];
      const gx = Math.min(world.width - 1, Math.max(0, Math.floor(u.x)));
      const gy = Math.min(world.height - 1, Math.max(0, Math.floor(u.y)));
      if (fogEnabled && world.explored[gy * world.width + gx] === 0) continue;
      minimapCtx.fillStyle = minimapSlotColors[u.ownerSlot] || '#ffffff';
      minimapCtx.fillRect(u.x * scaleX - 1.5, u.y * scaleY - 1.5, 3, 3);
    }

    // Viewport box
    const viewW = window.innerWidth;
    const viewH = window.innerHeight;
    const tilePx = getTilePx();
    const tilesVisibleW = viewW / tilePx;
    const tilesVisibleH = viewH / tilePx;

    const left = ((camera.x - tilesVisibleW / 2) / world.width) * mw;
    const top = ((camera.y - tilesVisibleH / 2) / world.height) * mh;
    const boxW = (tilesVisibleW / world.width) * mw;
    const boxH = (tilesVisibleH / world.height) * mh;

    minimapCtx.strokeStyle = '#ffffff';
    minimapCtx.lineWidth = 1.8;
    minimapCtx.strokeRect(left, top, boxW, boxH);
    minimapCtx.strokeStyle = 'rgba(242, 213, 134, 0.85)';
    minimapCtx.lineWidth = 1;
    minimapCtx.strokeRect(left + 1, top + 1, Math.max(0, boxW - 2), Math.max(0, boxH - 2));
  }

  function loadWorld(config, options) {
    const opts = options || {};
    netMode = opts.mode || 'single';
    mySlot = opts.mySlot || 1;
    roomCode = opts.roomCode || null;
    const seed = typeof opts.seed === 'number' ? opts.seed : undefined;

    currentConfig = Object.assign({}, config, { localSlot: mySlot });
    world = generateWorld(currentConfig, seed, mySlot);
    sim = SIM.createSimulation(world, currentConfig);
    window.AOE_ACTIVE_WORLD = world;
    window.AOE_ACTIVE_SIM = sim;
    if (window.AOE_RENDER_WORLD) window.AOE_RENDER_WORLD.resetForWorld(world);

    hideAllPopups();
    cancelPlacement();
    closeBuildMenu();
    if (elTributeMenu) elTributeMenu.classList.add('hidden');
    if (elTributeToast) elTributeToast.classList.add('hidden');
    if (btnOpenTribute) btnOpenTribute.classList.add('hidden');
    elGameOverModal.classList.add('hidden');
    if (elMatchStatsModal) elMatchStatsModal.classList.add('hidden');
    if (btnNewSeed) btnNewSeed.classList.toggle('hidden', netMode !== 'single');
    lastUpkeepDisplaySec = -1;
    lastSquadBarSig = '';
    lastPopBoardHtml = '';
    lastSnapshotSentAt = 0;
    rightDownOnMap = false;
    isBoxSelecting = false;

    function renderHudMapMeta() {
      if (!sim || !currentConfig || !elHudMapMeta) return;
      const me = SIM.getPlayerBySlot(sim, mySlot);
      const mySocId = me && me.society ? me.society.id : null;
      const mySocName = mySocId && I18N ? I18N.societyName(mySocId) : (me && me.society ? me.society.name : t('empire'));
      const mySocPerk = mySocId && I18N ? I18N.societyPerk(mySocId) : '';
      const mapName = I18N ? I18N.mapTypeLabel(currentConfig.mapType) : currentConfig.mapType;
      const sizeName = I18N ? I18N.worldSizeLabel(currentConfig.worldSize) : currentConfig.worldSize;
      const diffName = I18N ? I18N.difficultyLabel(currentConfig.aiDifficulty) : currentConfig.aiDifficulty;
      const roomPrefix = roomCode ? `${escapeHtml(roomCode)} · ` : '';
      const isRev = currentConfig.gameMode === 'revolution';
      const isMeBoss = isRev && SIM.isRevolutionBoss && SIM.isRevolutionBoss(sim, mySlot);
      const revFoes = sim.revolutionEnemyCount || Math.max(1, sim.players.length - 1);
      const teamPrefix = isRev
        ? isMeBoss
          ? `👑 1v${revFoes} (${revFoes}×) · `
          : `⚔️ ${escapeHtml(t('rev_rebel_pill'))} · `
        : sim.teamMode && me && me.team
        ? `T${me.team} · `
        : '';
      const gmPrefix =
        currentConfig.gameMode === 'deathmatch'
          ? `⚔️ ${escapeHtml(I18N && I18N.gameModeLabel ? I18N.gameModeLabel('deathmatch') : 'Deathmatch')} · `
          : isRev
          ? `👑 ${escapeHtml(I18N && I18N.gameModeLabel ? I18N.gameModeLabel('revolution') : 'Revolution')} · `
          : '';
      const modeChipCls =
        currentConfig.gameMode === 'deathmatch'
          ? ' mode-deathmatch'
          : isRev
          ? ' mode-revolution'
          : '';
      elHudMapMeta.innerHTML = `
        <span class="summary-chip${modeChipCls}" title="${escapeHtml(mySocPerk ? `${mySocName}: ${mySocPerk} · ${diffName}` : diffName)}">${roomPrefix}${gmPrefix}${teamPrefix}<strong>${escapeHtml(mySocName)}</strong> · ${escapeHtml(mapName)} · ${escapeHtml(sizeName)}</span>
      `;
    }
    renderHudMapMeta();
    window._aoeRefreshHudMeta = renderHudMapMeta;

    // Reveal allied teammates' starting bases when Team Mode is enabled
    if (sim.teamMode) {
      for (const b of sim.buildings) {
        if (b.type === 'base' && b.ownerSlot !== mySlot && SIM.arePlayersAllied(sim, mySlot, b.ownerSlot)) {
          revealCircle(world, Math.floor(b.x), Math.floor(b.y), world.initialVisionRadius || 26);
        }
      }
    }

    elHudTileInfo.innerHTML = `<span class="muted">${escapeHtml(t('hud_default_tip'))}</span>`;

    camera.x = world.spawnOrigin.tx + 0.5;
    camera.y = world.spawnOrigin.ty + 0.5;
    camera.zoom = MIN_ZOOM;
    lastSeenTributeId = 0;
    tributeTargetSlot = null;
    if (elTributeMenu) elTributeMenu.classList.add('hidden');
    if (elTributeToast) elTributeToast.classList.add('hidden');

    setupNetListeners();
    updateFogButton();
    updateZoomButtons();
    updateHudCounters();
    minimapFullDirty = true;
    rebuildMinimapBuffer(true);
    if (window.AOE_VIEWPORT_3D) {
      window.AOE_VIEWPORT_3D.loadWorld(world);
    }
    resizeCanvas();
    clampCamera();
    startLoop();
  }

  function open(config, options) {
    if (!elGameScreen) init();
    if (document.activeElement && document.activeElement.blur) {
      document.activeElement.blur();
    }
    try {
      history.pushState({ aoeInGame: true }, '');
    } catch (_) {}
    isActive = true;
    activePointers.clear();
    primaryPointerId = null;
    isPinching = false;
    boxSelectMode = false;
    multiPlaceMode = false;
    elMenuScreen.classList.add('hidden');
    const elLobbyScreen = document.getElementById('lobby-screen');
    if (elLobbyScreen) elLobbyScreen.classList.add('hidden');
    elGameScreen.classList.remove('hidden');
    if (window.AOE_FULLSCREEN) window.AOE_FULLSCREEN.setGameplayShield(true);
    if (window.AOE_AUDIO) window.AOE_AUDIO.setScene('battle');
    closeExitModal();
    elGameOverModal.classList.add('hidden');
    loadWorld(config, options);
    if (window.AOE_FULLSCREEN) window.AOE_FULLSCREEN.syncButtons();
    if (window.AOE_AUDIO) window.AOE_AUDIO.syncButtons();
  }

  function openExitModal() {
    elExitModal.classList.remove('hidden');
  }

  function closeExitModal() {
    elExitModal.classList.add('hidden');
  }

  function exitToMainMenu() {
    closeExitModal();
    elGameOverModal.classList.add('hidden');
    if (elMatchStatsModal) elMatchStatsModal.classList.add('hidden');
    hideAllPopups();
    cancelPlacement();
    closeBuildMenu();
    if (elTributeMenu) elTributeMenu.classList.add('hidden');
    if (elTributeToast) elTributeToast.classList.add('hidden');
    if (btnOpenTribute) btnOpenTribute.classList.add('hidden');
    stopLoop();
    if (window.AOE_VIEWPORT_3D) window.AOE_VIEWPORT_3D.dispose();
    clearNetListeners();
    if (netMode !== 'single' && window.AOE_NET) {
      window.AOE_NET.leaveLobby();
    }
    netMode = 'single';
    mySlot = 1;
    roomCode = null;
    isActive = false;
    pointerDownOnMap = false;
    isDraggingMap = false;
    isDraggingMinimap = false;
    isPinching = false;
    activePointers.clear();
    primaryPointerId = null;
    minimapPointerId = null;
    boxSelectMode = false;
    multiPlaceMode = false;
    elGameScreen.classList.add('hidden');
    const elLobbyScreen = document.getElementById('lobby-screen');
    if (elLobbyScreen) elLobbyScreen.classList.add('hidden');
    elMenuScreen.classList.remove('hidden');
    if (window.AOE_FULLSCREEN) window.AOE_FULLSCREEN.setGameplayShield(false);
    if (window.AOE_AUDIO) window.AOE_AUDIO.setScene('menu');
  }

  function revealArea(tx, ty, radius) {
    if (!world) return;
    revealCircle(world, tx, ty, radius);
    rebuildMinimapBuffer();
  }

  function markAllChunksDirty() {
    if (window.AOE_RENDER_WORLD) window.AOE_RENDER_WORLD.markAllChunksDirty();
    if (window.AOE_VIEWPORT_3D) window.AOE_VIEWPORT_3D.markAllDirty();
    markMinimapDirty(true);
  }

  // Live re-render of in-game HUD, Build menu, Popups & Squads when language switches mid-match!
  if (I18N) {
    I18N.subscribe(() => {
      if (!isActive || !sim) return;
      updateFogButton();
      if (window._aoeRefreshHudMeta) window._aoeRefreshHudMeta();
      if (elHudTileInfo && !elHudTileInfo.querySelector('.coords')) {
        elHudTileInfo.innerHTML = `<span class="muted">${escapeHtml(t('hud_default_tip'))}</span>`;
      }
      renderBuildList();
      if (elTributeMenu && !elTributeMenu.classList.contains('hidden')) renderTributePanel();
      refreshSquadUI();
      if (elVillagerPopup && !elVillagerPopup.classList.contains('hidden') && sim.selectedUnitId) {
        const v = SIM.getUnitById(sim, sim.selectedUnitId);
        if (v && v.type === 'villager') showVillagerPopup(v);
      }
      if (elBasePopup && !elBasePopup.classList.contains('hidden')) refreshBasePopup();
      if (elTroopPopup && !elTroopPopup.classList.contains('hidden')) refreshTroopPopup();
      if (elGameOverModal && !elGameOverModal.classList.contains('hidden') && sim.gameOver) {
        showGameOverModal(sim.gameOver);
      }
      if (elMatchStatsModal && !elMatchStatsModal.classList.contains('hidden')) {
        renderMatchStatsContent();
      }
    });
  }

  return {
    open,
    revealArea,
    exitToMainMenu,
    markAllChunksDirty,
    isOpen: () => isActive,
    getCamera: () => ({ ...camera }),
    getWorld: () => world,
    getSim: () => sim,
  };
})();
