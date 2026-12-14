/**
 * Full Internationalization (i18n) System: English (en), Simplified Chinese (zh), Spanish (es)
 * Persists selection in localStorage ('aoe_lang') and supports ?lang=en|zh|es URL override.
 */
window.AOE_I18N = (function () {
  const SUPPORTED = ['en', 'zh', 'es'];
  const STORAGE_KEY = 'aoe_lang';

  function detectInitialLang() {
    try {
      const urlLang = new URLSearchParams(window.location.search).get('lang');
      if (urlLang && SUPPORTED.includes(urlLang.toLowerCase())) {
        return urlLang.toLowerCase();
      }
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && SUPPORTED.includes(saved)) return saved;
    } catch (_) {}
    return 'en';
  }

  let currentLang = detectInitialLang();
  const listeners = new Set();

  const STRINGS = {
    en: {
      page_title: 'Age of Empires 3D — WebGL2 RTS',
      eyebrow_strategy: '3D WebGL2 Strategy',
      game_title: 'AGE OF EMPIRES',
      subtitle_setup: 'Skirmish Setup & Main Menu',
      rules_perks_btn: 'Rules & Perks',
      rules_perks_title: 'View full game rules, units, buildings, terrain, and all 10 clan perks',
      release_notes_btn: 'Release Notes',
      release_notes_title: 'View version history and changelog',
      release_notes_eyebrow: 'Version History',
      release_notes_heading: 'Release Notes & Changelog',
      release_latest: 'Latest',
      release_current_ver: 'Current Build: {ver}',
      fullscreen: 'Fullscreen',
      exit_fullscreen: 'Exit Fullscreen',
      audio_on: 'Sound',
      audio_muted: 'Muted',
      fs_ios_hint: 'Immersive view enabled · On iPad Safari, tap Share → Add to Home Screen for full screen',
      box_select: 'Box Squad',
      tribute: 'Tribute',
      tribute_title_tip: 'Send Wood, Iron, Gold, or Food directly to an allied teammate',
      tribute_header: 'Send Resources',
      tribute_select_ally: 'Select Teammate',
      tribute_amount: 'Amount',
      tribute_half: 'Half',
      tribute_send_now: 'Send Immediately (0% Tax)',
      tribute_no_allies: 'No living allied teammates',
      tribute_sent: 'Sent {amount} {res} to {ally}!',
      tribute_received: '{ally} sent you +{amount} {res}!',
      box_select_title: 'Drag on map to box-select up to 10 units into a squad',
      box_select_banner: 'Box Select Mode · Drag across units to form a squad (up to 10)',
      place_confirm: 'Confirm Place',
      place_multi: 'Multi',
      touch_place_banner: 'Placing {name} ({cost}) · Drag preview or tap map, then tap Confirm',
      touch_place_wall_banner: 'Building {name} ({cost} · 1s, no villager) · Tap tiles continuously · Tap Cancel to exit',
      num_players: 'Number of Players',
      num_players_hint: 'Choose up to 10 empires in this match',
      randomize_ai: 'Randomize AI',
      empires_roster: 'Empires Roster',
      empires_roster_hint: 'Click a player row to pick their society below',
      team_mode: 'Team Mode',
      team_mode_title: 'Assign players & AI to teams — allies never attack each other and win together',
      clans_societies: 'Clans & Societies',
      random_society: 'Random Society',
      game_mode: 'Game Mode',
      game_mode_hint: 'Starting rules & resources',
      select_gamemode_cta: 'Select Mode ▾',
      view_gamemode_cta: 'View Rules',
      gamemode_modal_eyebrow: 'Match Format',
      gamemode_modal_title: 'Select Game Mode',
      selected_badge: 'Selected',
      rev_boss_pill: 'Boss',
      rev_rebel_pill: 'Rebel',
      rev_boss_tip: 'Designated 1 vs {n} Boss · 300 Pop Cap · ½ Build Time · {n}× Resources · +20 Troop HP',
      rev_rebel_tip: 'Click to make this player/AI the 1-vs-All Revolution Boss',
      world_size: 'World Size',
      world_size_hint: 'Scale of the realm',
      ai_difficulty: 'AI Level Difficulty',
      ai_difficulty_hint: 'Opponent strength',
      map_type: 'Type of Map',
      map_type_hint: 'Terrain & landscape',
      reset: 'Reset',
      start_singleplayer: 'Start Game (Singleplayer)',
      create_lobby: 'Create Lobby',
      enter_code: 'Enter Code',

      // Header summary & roster
      chip_gamemode: 'Mode:',
      chip_players: 'Players:',
      chip_world: 'World:',
      chip_ai: 'AI:',
      chip_map: 'Map:',
      chip_mode: 'Mode:',
      chip_teams: 'Teams',
      you: 'You',
      ai: 'AI',
      host: 'Host',
      human: 'Human',
      random: 'Random',
      empire: 'Empire',
      enemy: 'Enemy',
      ally: 'Ally',
      player_n: 'Player {n}',
      team_n: 'Team {n}',
      selecting_for: 'Selecting for: {name}',
      selecting_for_you: 'Selecting for: {name} (You)',
      selecting_for_ai: 'Selecting for: {name} (AI Slot #{slot})',
      placeholder_your_empire: 'Your empire name...',
      placeholder_opponent: 'Opponent {n} name...',
      banner_color_tip: 'Banner color: {color} (click to cycle)',
      solo_exploration: 'Solo exploration',
      ai_count_label: '{n} {diff} AI',
      launch_summary: '<strong>{name}</strong> ({soc}) on a <strong>{size} {map}</strong> map ({ai}){mode}.',
      mode_team_suffix: ' · <strong>Team Mode</strong>',

      // Lobby
      lobby_eyebrow: 'Multiplayer War Room · Up to 10 Players',
      lobby_title: 'MULTIPLAYER LOBBY',
      lobby_subtitle_default: 'Share the join code so friends can enter your match',
      lobby_subtitle_host: 'You are the Host · Share this Join Code with up to 9 friends',
      lobby_subtitle_guest: 'Connected to Host · Pick your name, color, and clan while waiting',
      join_code_label: 'Join Code',
      copy_code: 'Copy Code',
      copied: 'Copied!',
      copy_link: 'Copy Link',
      link_copied: 'Link Copied!',
      leave_lobby: 'Leave Lobby',
      empires_in_lobby: 'Empires in Lobby',
      lobby_roster_hint: 'Edit your name, color, or society live',
      humans_badge: '{cur} / {max} Humans',
      choose_your_clan: 'Choose Your Clan & Society',
      total_empires: 'Total Empires (2–10)',
      fill_open_ai: 'Fill open slots with AI',
      host_controls: 'Host controls settings',
      you_control: 'You control match settings',
      for_ai_slots: 'For AI slots',
      shared_seeded: 'Shared seeded world',
      start_mp_match: 'Start Multiplayer Match',
      waiting_for_host: 'Waiting for the Host to start the match...',
      waiting_for_players: 'Waiting for players...',
      lobby_summary_humans: '{n} Human',
      lobby_summary_humans_pl: '{n} Humans',
      lobby_launch_summary: '<strong>{humans}</strong>{aiPart} on a <strong>{size} {map}</strong> map{mode}.',
      lobby_need_second: ' <em>(Wait for a 2nd player or enable AI fill)</em>',
      err_create_lobby: 'Could not create multiplayer lobby.',
      err_enter_code: 'Please enter a 6-character join code.',
      err_join_lobby: 'Could not join lobby.',

      // Join Modal
      mp_eyebrow: 'Multiplayer',
      enter_lobby_code: 'Enter Lobby Code',
      join_modal_note: 'Join a live lobby with up to 10 simultaneous players.',
      your_name: 'Your Name',
      enter_name_ph: 'Enter your name...',
      join_code_field: '6-Character Join Code',
      join_code_ph: 'E.G. K7M9P2',
      cancel: 'Cancel',
      join_lobby: 'Join Lobby',

      // Exit Modal
      leave_match: 'Leave Match',
      exit_confirm_title: 'Do you really want to exit the game?',
      exit_confirm_note: 'You will return to the main menu homepage.',
      no: 'No',
      yes: 'Yes',

      // Game Over Modal
      empire_triumphant: 'Empire Triumphant',
      empire_fallen: 'Empire Fallen',
      victory: 'Victory!',
      defeat: 'Defeat',
      play_again: 'Play Again',
      return_main: 'Return to Main Screen',
      view_match_stats: 'Match Stats',
      stats_eyebrow: 'Post-Match Chronicle',
      stats_heading: 'Battle Statistics & Scoreboard',
      stats_tab_overview: 'Overview',
      stats_tab_military: 'Military',
      stats_tab_economy: 'Economy',
      stats_tab_empire: 'Empire',
      stats_kills_losses: 'Kills / Losses',
      stats_damage_dealt: 'Damage Dealt',
      stats_peak_pop: 'Peak Population',
      stats_total_res: 'Resources Acquired',
      stats_razed_short: 'Razed:',
      stats_conv_short: 'Conversions',
      stats_end_pop: 'End Pop',
      stats_trained: 'Trained',
      stats_mvp_kills: 'Top Slayer',
      stats_mvp_dmg: 'Top Damage',
      stats_mvp_econ: 'Top Economy',
      stats_col_empire: 'Empire',
      stats_col_kills: 'Kills',
      stats_col_deaths: 'Losses',
      stats_col_damage: 'Damage',
      stats_col_razed: 'Razed',
      stats_col_conv: 'Converted',
      stats_col_total_res: 'Total Res',
      stats_col_tribute: 'Tribute (S/R)',
      stats_col_peak_pop: 'Peak Pop',
      stats_col_end_pop: 'End Pop',
      stats_col_trained: 'Units Trained',
      stats_col_built: 'Bldgs Built',
      stats_col_bldgs_left: 'Bldgs Left',
      stat_empire: 'Empire:',
      stat_time: 'Time:',
      stat_pop: 'Population:',
      stat_buildings: 'Buildings:',
      go_team_win: 'Team {team} stands victorious!',
      go_team_lose: 'Team {team} has conquered the realm!',
      go_pop_lost: 'Your entire population has been lost.',
      go_empire_win: 'Your empire stands victorious!',
      go_rival_win: '{name} has conquered the realm!',
      go_all_teams_elim: 'All rival teams have been eliminated! Team {team} wins!',
      go_all_team_bases: "Every enemy team's bases have been destroyed! Team {team} wins!",
      go_all_rivals_elim: 'All rival troops and villagers have been eliminated!',
      go_all_bases_destroyed: 'Every rival base has been destroyed!',
      go_host_disc: 'The host disconnected from the match.',

      // In-Game HUD
      exit: 'Exit',
      new_seed: 'New Seed',
      build: 'Build',
      back_arrow: '← Back',
      buildings: 'Buildings',
      minimap: 'Minimap',
      click_jump_pov: 'Click to jump POV',
      fog_on: 'Fog: On',
      fog_off: 'Fog: Off',
      altitude_colon: 'Altitude:',
      low: 'Low',
      high: 'High',
      population: 'Population',
      hud_default_tip: 'Click Build to construct · Click Villager/Base/Troop for options',
      unexplored: 'Unexplored',
      water_level: 'Water Level',
      altitude_n: 'Altitude {n}',
      res_wood: 'Wood',
      res_iron: 'Iron',
      res_gold: 'Gold',
      res_food: 'Food',
      res_pop: 'Pop',

      // Build Placement & Commands
      placing_banner: 'Placing {name} ({cost}) · Click map to place',
      placing_wall_banner: 'Building {name} ({cost} · 1s, no villager) · Click tiles continuously · Click Cancel or Esc to exit',
      cmd_villager_go: 'Commanding {name} to Go · Click destination on map',
      cmd_unit_attack: 'Attack: {name} (ignores enemies until destination) · Click destination',
      cmd_unit_go: 'Go: {name} (attacks troops, villagers & buildings on way) · Click destination',
      cmd_squad_attack: 'Attack: {label} (ignores enemies until destination) · Click destination',
      cmd_squad_go: 'Go: {label} (attacks enemies seen on way) · Click destination',
      squad_n: 'Squad {n}',
      n_units: '{n} Units',
      units_boxed: '{n} Units Boxed',
      unit_boxed: '1 Unit Boxed',
      squad_key_title: 'Squad {n} (Key {key})',
      squad_assign_label: 'Squad as key (1–9, 0):',
      squad_hint_named: 'Press {key} anytime to recall · Click Go or right-click to move as 1',
      squad_hint_draft: 'Press 1–9 or 0 (Squad 10) to save squad · Right-click to move',
      squad_created: 'Squad {n} (Key {key}) Created!',
      empty: 'Empty',
      go: 'Go',
      attack: 'Attack',
      stop: 'Stop',
      disband: 'Disband',
      disband_clear: 'Disband / Clear',
      squad_disbanded: 'Squad {n} ({key}) Disbanded',
      fight_on_way: 'Fight on way',
      ignore_to_dest: 'Ignore to dest.',
      move_to_loc: 'Move to location',
      move_attack_seen: 'Move & attack seen',
      ignore_until_dest: 'Ignore all until dest.',

      // Villager Popup
      paused: 'Paused',
      paused_upper: 'PAUSED',
      health: 'Health',
      damage: 'Damage',
      range: 'Range',
      pop_short: 'Pop',
      idle: 'Idle',
      chop_trees: 'Chop Trees',
      collect_berries: 'Collect Berries',
      work_farm: 'Work Farm',
      work_mine: 'Work Iron Mine',
      mine_gold: 'Mine Gold',
      train_military: 'Train Units',
      train_miner: 'Train Miner',
      train_melee: 'Train Melee',
      train_archer: 'Train Archer',
      train_mounted_archer: 'Train Mounted Archer',
      train_cavalry: 'Train Cavalry',
      train_knight: 'Train Knight',
      train_chariot: 'Train Chariot',
      train_spartan: 'Train Spartan',
      train_elephant: 'Train Elephant',
      train_priest: 'Train Priest',
      stop_task: 'Stop Task',
      click_off_resume: 'Click off to resume',
      click_off_close: 'Click off to close',
      none_nearby: 'None nearby',
      no_gold_left: 'No Gold Mountains left',
      build_farm: 'Build Farm',
      build_mine: 'Build Iron Mine',
      full_1_farm: 'Full (1/farm)',
      full_1_mine: 'Full (1/mine)',
      busy_station: 'Busy (1/station)',
      bpop_train_unit: 'Train {unit}',
      bpop_summoning_recruit: 'Summoning recruit at Base...',
      need_base_short: 'Need Base',
      need_iron_short: 'Need {n} Iron',
      need_gold_short: 'Need {n} Gold',
      err_need_base: 'Build a Base to summon recruits',
      ft_recruit_summoned: 'Summoning {name} recruit!',
      need_building: 'Need {name}',
      pop_cap_n: 'Pop cap ({n} Pop)',
      add_villager: 'Add Villager',
      cap_reached: 'Cap {cap} reached',
      base_spawning: '{owner} · Spawning villager ({rem}s) · Queued: {q}',
      base_pop_status: '{owner} · Population: {pop} / {cap}',
      occupied_worker: 'Occupied (1/1 worker)',
      vacant_worker: 'Vacant (0/1 worker)',
      training_busy: 'Training in progress (1/1)',
      available_station: 'Available (0/1)',
      tower_stats: 'Damage: {dmg} · Range: {range} tiles',
      troop_hint_own: 'Auto-attacks enemies within 5 tiles · {upkeep} Iron/min upkeep',
      troop_hint_other: '{upkeep} Iron/min upkeep · Click off to close',
      tiles_unit: '{n} tiles',
      phalanx_badge: ' · Phalanx (+50 HP)',

      // Unit Status Texts
      st_mummy: 'Undead Mummy ({sec}s)',
      st_combat: 'In Combat',
      st_attack_rush: 'Attack Rush (Ignoring Foes)',
      st_go_engage: 'Go (Engaging Sighted Foes)',
      st_guard: 'Standing Guard',
      st_walking: 'Walking to location',
      st_chopping: 'Chopping Wood ({pct}%)',
      st_berries: 'Collecting Berries ({pct}%)',
      st_returning: 'Returning to Base',
      st_to_trees: 'Heading to Trees',
      st_to_berries: 'Heading to Berries',
      st_to_train: 'Heading to Training',
      st_to_farm: 'Heading to Farm',
      st_to_mine: 'Heading to Iron Mine',
      st_to_gold: 'Heading to Gold Mountain',
      st_farming: 'Farming (+{amt} Food · {pct}%)',
      st_mining: 'Mining (+{rate} Iron/sec)',
      st_mining_gold: 'Mining Gold (+5 Gold · {pct}%)',
      st_returning_gold: 'Returning Gold',
      st_training: 'Training {unit} ({rem}s left)',
      st_paused_prefix: 'Paused · ',

      // Floating Texts & Errors
      ft_squad_atk: 'Squad attacking dest.',
      ft_squad_go: 'Squad Go (fighting)',
      ft_same_type_grouped: 'Grouped {n} {unit}',
      ft_unit_atk: 'Attacking dest.',
      ft_unit_go: 'Go (fighting)',
      ft_moving_here: 'Moving here',
      ft_impassable: 'Impassable mountain',
      ft_starvation: 'Starvation! Lost half population',
      ft_food_upkeep: '-{n} Food (Upkeep)',
      ft_iron_upkeep: '-{n} Iron (Troops)',
      ft_low_iron: 'Low Iron! Lost {n} unpaid troop(s)',
      ft_converted: 'Converted!',
      ft_mummy: 'Mummy! (2s)',
      ft_destroyed: '{name} Destroyed!',
      ft_plus_villager: '+1 Villager',
      ft_plus_wood: '+{n} Wood',
      ft_plus_food: '+{n} Food',
      ft_plus_gold: '+{n} Gold',
      ft_gold_depleted: 'Gold Mountain Depleted!',
      ft_gold_depleted_respawn: 'Gold Mountain Depleted — New Gold Mountain Spawned!',
      ft_gold_spawned: 'New Gold Mountain! (500 Gold)',
      gold_mtn_detail: '{rem} / {max} Gold · 4 tiles · Mine with Miner (+5 Gold)',
      ft_unit_ready: '{name} Ready!',
      ft_built: '{name} Built!',
      ft_building_started: 'Building {name} (10s)...',
      ft_moved: '{name} Moved!',
      ft_repaired: '{name} Repaired!',
      ft_repair_dispatched: 'Villager sent to repair (+10 HP/s)',
      ft_move_dispatched: 'Villager sent to move (5s)',
      ft_left_ai: '{name} left (AI took over)',
      ft_rejoined: '{name} reconnected!',
      net_reconnecting: 'Connection interrupted — Reconnecting ({a}/{m})...',
      net_reconnected: 'Reconnected!',
      reconnecting_short: 'Recon...',
      im_ready: "I'm Ready",
      ready_confirmed: "Ready! (Click to Unready)",
      ready_short: '✓ Ready',
      not_ready_short: 'Waiting',
      click_ready_hint: "Click \"I'm Ready\" when you're set",
      waiting_other_ready: 'Ready! Waiting for others ({r}/{total})...',
      waiting_players_ready: 'Waiting for all players to ready ({r}/{total})',
      active_hosts: 'Active Hosts',
      scan_hosts: 'Scan',
      scanning_hosts: 'Scanning for open hosts...',
      no_hosts_found: 'No open hosts discovered yet — enter a 6-char code above',
      host_status_lobby: 'Lobby',
      host_status_ingame: 'In Game',
      join_now: 'Join',
      net_diag_eyebrow: 'Network Telemetry',
      net_diag_title: 'Multiplayer Diagnostics & Flight Log',
      copy_log: 'Copy Log',
      download_log: 'Download JSON',
      clear_log: 'Clear',
      copied: 'Copied!',
      diag_match_time: 'Match Time',
      diag_transport: 'Transport',
      diag_path: 'Network Path',
      diag_ice: 'ICE / Conn',
      diag_rtt: 'Latency (RTT)',
      diag_snap_size: 'Snapshot Size',
      diag_chunk_max: 'Max Frame / SCTP',
      diag_drops: 'Drops / Recons',
      diag_no_events: 'No network events recorded yet.',
      repair_building: 'Repair',
      move_building: 'Move',
      resume_build: 'Resume Build',
      send_villager: '1 Villager',
      building_in_progress: 'Building...',
      full_hp: 'Full HP',
      relocating_short: 'Moving...',
      bpop_building_progress: '{owner} · Constructing ({pct}% · {rem}s)',
      bpop_building_stalled: '{owner} · Construction paused ({pct}%)',
      bpop_relocating: '{owner} · Villager walking to move...',
      bpop_repairing_tag: 'Repairing (+10 HP/s)',
      move_building_banner: 'Moving {name} (5s rebuild) — Click a new spot · Esc to cancel',
      touch_move_building_banner: 'Moving {name} (5s) — Tap/drag new spot then tap Confirm Place',
      st_building: 'Building {name} ({rem}s)',
      st_walking_build: 'Walking to build {name}',
      st_repairing: 'Repairing {name} (+10 HP/s)',
      st_walking_repair: 'Walking to repair {name}',
      st_moving_building: 'Moving {name}',
      err_no_villager: 'No free villager available',
      err_building_busy: 'Building is currently under construction or moving',
      err_full_hp: 'Building is already at full HP',
      err_out_bounds: 'Out of map bounds',
      err_not_avail_soc: 'Not available for your society',
      err_need_wood: 'Need {n} Wood',
      err_need_iron: 'Need {n} Iron',
      err_need_gold: 'Need {n} Gold',
      err_unexplored: 'Unexplored area',
      err_blocked_terrain: 'Cannot build on water or mountain',
      err_uneven_altitude: 'Must build on flat ground (same altitude)',
      alt_short: 'Alt {n}',
      err_blocked_gold: 'Cannot build on a Gold Mountain',
      err_overlap: 'Overlaps another building',
      err_pop_cap_reached: 'Population cap reached ({cap})',

      // Rules Modal
      codex_eyebrow: 'Imperial Codex',
      codex_title: 'Rules, Units, Terrain & Clan Perks',
      tab_gameplay: 'Gameplay & Controls',
      tab_clans: '10 Clans & Perks',
      tab_buildings: 'Buildings',
      tab_units: 'Units & Counters',
      tab_world: 'Maps, Terrain & AI',
      codex_footer_hint: 'Press Esc or click outside to close',
      got_it: 'Got It',
      all_clans: 'All Clans',
      clan_only: '{name} Only',
      no_mongolia: 'No Mongolia',
      size_base: 'Large (Base)',
      size_4tiles: '4 tiles (2×2)',
    },

    zh: {
      page_title: '帝国时代 — 3D WebGL2 战略版',
      eyebrow_strategy: '3D WebGL2 网页即时战略',
      game_title: '帝国时代',
      subtitle_setup: '遭遇战配置与主菜单',
      rules_perks_btn: '规则与文明特性',
      rules_perks_title: '查看完整游戏规则、兵种、建筑、地形及十大文明特性',
      release_notes_btn: '更新日志',
      release_notes_title: '查看当前版本号与历史更新日志',
      release_notes_eyebrow: '版本历史',
      release_notes_heading: '版本说明与更新日志',
      release_latest: '最新',
      release_current_ver: '当前版本：{ver}',
      fullscreen: '全屏',
      exit_fullscreen: '退出全屏',
      audio_on: '音效',
      audio_muted: '静音',
      fs_ios_hint: '已开启沉浸全屏 · iPad Safari 可点“分享 → 添加到主屏幕”获得系统级全屏',
      box_select: '框选编队',
      tribute: '送资源',
      tribute_title_tip: '直接给同队队友输送木材、铁矿、金子或食物',
      tribute_header: '队友输送资源',
      tribute_select_ally: '选择同队队友',
      tribute_amount: '输送数量',
      tribute_half: '一半',
      tribute_send_now: '立即直接送出（免税）',
      tribute_no_allies: '当前无存活的同队队友',
      tribute_sent: '已向 {ally} 送出 {amount} {res}！',
      tribute_received: '队友 {ally} 送给你 +{amount} {res}！',
      box_select_title: '开启后在地图单指拖动即可框选最多 10 个单位编队',
      box_select_banner: '框选模式 · 在地图上拖动框选最多 10 个单位编队',
      place_confirm: '确认放置',
      place_multi: '连续建造',
      touch_place_banner: '正在放置：{name}（{cost}）· 拖动预览或轻点地图后点击“确认放置”',
      touch_place_wall_banner: '连续建墙：{name}（{cost} · 1秒自动建成，无需村民）· 连续点击放置 · 点“取消”退出',
      num_players: '玩家数量',
      num_players_hint: '本局最多可选择 10 个帝国同场竞技',
      randomize_ai: '随机分配 AI',
      empires_roster: '帝国阵容',
      empires_roster_hint: '点击任意玩家行并在下方为其选择文明',
      team_mode: '组队模式',
      team_mode_title: '为玩家和 AI 分配队伍——盟友互不攻击、共享视野并共同获胜',
      clans_societies: '文明与部族',
      random_society: '随机文明',
      game_mode: '游戏模式',
      game_mode_hint: '开局规则与初始资源',
      select_gamemode_cta: '切换模式 ▾',
      view_gamemode_cta: '查看规则',
      gamemode_modal_eyebrow: '对局模式',
      gamemode_modal_title: '选择游戏模式',
      selected_badge: '已选择',
      rev_boss_pill: '霸主',
      rev_rebel_pill: '义军',
      rev_boss_tip: '指定 1 打 {n} 霸主 · 300 人口上限 · 建造耗时减半 · {n} 倍资源获取 · 部队 +20 生命',
      rev_rebel_tip: '点击将此玩家/AI 指定为革命模式 1 打多霸主',
      world_size: '地图尺寸',
      world_size_hint: '疆域规模',
      ai_difficulty: 'AI 难度等级',
      ai_difficulty_hint: '对手强度',
      map_type: '地图类型',
      map_type_hint: '地貌与地形',
      reset: '重置',
      start_singleplayer: '开始单人游戏',
      create_lobby: '创建多人房间',
      enter_code: '输入房间码',

      chip_gamemode: '模式:',
      chip_players: '玩家:',
      chip_world: '地图:',
      chip_ai: 'AI:',
      chip_map: '地形:',
      chip_mode: '模式:',
      chip_teams: '组队',
      you: '你',
      ai: 'AI',
      host: '房主',
      human: '玩家',
      random: '随机',
      empire: '帝国',
      enemy: '敌方',
      ally: '盟友',
      player_n: '玩家 {n}',
      team_n: '第 {n} 队',
      selecting_for: '当前选择对象：{name}',
      selecting_for_you: '当前选择对象：{name}（你）',
      selecting_for_ai: '当前选择对象：{name}（AI 位置 #{slot}）',
      placeholder_your_empire: '输入你的帝国名称...',
      placeholder_opponent: '对手 {n} 名称...',
      banner_color_tip: '阵营色：{color}（点击切换）',
      solo_exploration: '单人探索',
      ai_count_label: '{n} 名{diff} AI',
      launch_summary: '<strong>{name}</strong>（{soc}）将在 <strong>{size} · {map}</strong> 地图开战（{ai}）{mode}。',
      mode_team_suffix: ' · <strong>组队模式</strong>',

      lobby_eyebrow: '多人联机作战室 · 最多支持 10 名玩家',
      lobby_title: '多人联机大厅',
      lobby_subtitle_default: '分享房间码给好友即可加入本局对战',
      lobby_subtitle_host: '你是房主 · 可将房间码分享给最多 9 位好友',
      lobby_subtitle_guest: '已连接到房主 · 等待开局时可自由修改名称、阵营色和文明',
      join_code_label: '房间码',
      copy_code: '复制房间码',
      copied: '已复制！',
      copy_link: '复制邀请链接',
      link_copied: '链接已复制！',
      leave_lobby: '离开房间',
      empires_in_lobby: '房间内帝国',
      lobby_roster_hint: '实时编辑名称、颜色或文明',
      humans_badge: '{cur} / {max} 真人玩家',
      choose_your_clan: '选择你的文明与部族',
      total_empires: '帝国总数（2–10）',
      fill_open_ai: '空位自动补充 AI',
      host_controls: '由房主控制对局设置',
      you_control: '你可以控制本局设置',
      for_ai_slots: '仅作用于 AI',
      shared_seeded: '全员共享同步种子',
      start_mp_match: '开始多人对战',
      waiting_for_host: '正在等待房主开始比赛...',
      waiting_for_players: '正在等待玩家加入...',
      lobby_summary_humans: '{n} 名真人玩家',
      lobby_summary_humans_pl: '{n} 名真人玩家',
      lobby_launch_summary: '<strong>{humans}</strong>{aiPart}，地图：<strong>{size} · {map}</strong>{mode}。',
      lobby_need_second: ' <em>（请等待第 2 名玩家加入或开启 AI 补位）</em>',
      err_create_lobby: '创建多人房间失败。',
      err_enter_code: '请输入 6 位房间码。',
      err_join_lobby: '无法加入该房间。',

      mp_eyebrow: '多人联机',
      enter_lobby_code: '输入房间码加入',
      join_modal_note: '输入好友分享的房间码，最多支持 10 人同时在线对战。',
      your_name: '你的昵称',
      enter_name_ph: '请输入你的名称...',
      join_code_field: '6 位房间码',
      join_code_ph: '例如 K7M9P2',
      cancel: '取消',
      join_lobby: '加入房间',

      leave_match: '退出对局',
      exit_confirm_title: '确定要退出当前游戏吗？',
      exit_confirm_note: '退出后将返回主菜单首页。',
      no: '否',
      yes: '是',

      empire_triumphant: '帝国凯旋',
      empire_fallen: '帝国陨落',
      victory: '胜利！',
      defeat: '战败',
      play_again: '再来一局',
      return_main: '返回主菜单',
      view_match_stats: '战绩统计',
      stats_eyebrow: '战后史册',
      stats_heading: '本局战绩与全帝国统计',
      stats_tab_overview: '总览',
      stats_tab_military: '军事',
      stats_tab_economy: '经济',
      stats_tab_empire: '帝国发展',
      stats_kills_losses: '击杀 / 阵亡',
      stats_damage_dealt: '总造成伤害',
      stats_peak_pop: '最高人口',
      stats_total_res: '累计采集资源',
      stats_razed_short: '摧毁建筑：',
      stats_conv_short: '牧师转化',
      stats_end_pop: '终局人口',
      stats_trained: '训练人数',
      stats_mvp_kills: '最高击杀',
      stats_mvp_dmg: '最高输出',
      stats_mvp_econ: '最强经济',
      stats_col_empire: '帝国',
      stats_col_kills: '击杀',
      stats_col_deaths: '战损',
      stats_col_damage: '总伤害',
      stats_col_razed: '拆毁建筑',
      stats_col_conv: '转化',
      stats_col_total_res: '总资源',
      stats_col_tribute: '送/收资源',
      stats_col_peak_pop: '峰值人口',
      stats_col_end_pop: '终局人口',
      stats_col_trained: '训练单位',
      stats_col_built: '建成建筑',
      stats_col_bldgs_left: '剩余建筑',
      stat_empire: '帝国:',
      stat_time: '用时:',
      stat_pop: '人口:',
      stat_buildings: '建筑:',
      go_team_win: '第 {team} 队获得最终胜利！',
      go_team_lose: '第 {team} 队征服了这片疆土！',
      go_pop_lost: '你的全部人口已阵亡。',
      go_empire_win: '你的帝国赢得了最终胜利！',
      go_rival_win: '{name} 征服了这片疆土！',
      go_all_teams_elim: '所有敌方队伍已被消灭！第 {team} 队获胜！',
      go_all_team_bases: '所有敌方队伍的基地已被摧毁！第 {team} 队获胜！',
      go_all_rivals_elim: '所有敌方军队与村民已被全歼！',
      go_all_bases_destroyed: '所有敌方基地已被摧毁！',
      go_host_disc: '房主已断开连接。',

      exit: '退出',
      new_seed: '重随地图',
      build: '建造',
      back_arrow: '← 返回',
      buildings: '建筑列表',
      minimap: '小地图',
      click_jump_pov: '点击快速跳转视角',
      fog_on: '战争迷雾：开',
      fog_off: '战争迷雾：关',
      altitude_colon: '海拔：',
      low: '低',
      high: '高',
      population: '人口统计',
      hud_default_tip: '点击左侧“建造”兴建建筑 · 左键点击村民/基地/军队下达指令',
      unexplored: '未探索区域',
      water_level: '水面',
      altitude_n: '海拔 {n} 级',
      res_wood: '木材',
      res_iron: '铁矿',
      res_gold: '金子',
      res_food: '食物',
      res_pop: '人口',

      placing_banner: '正在建造：{name}（{cost}）· 点击地图空地放置',
      placing_wall_banner: '连续建墙：{name}（{cost} · 1秒自动建成，无需村民）· 连续点击空地放置 · 点“取消”或按 Esc 退出',
      cmd_villager_go: '指令 {name} 前往 · 请在地图点击目标位置',
      cmd_unit_attack: '强行军（Attack）：{name}（途中无视敌人直达目标）· 点击目的地',
      cmd_unit_go: '行军警戒（Go）：{name}（途中自动攻击可见敌人）· 点击目的地',
      cmd_squad_attack: '编队强行军（Attack）：{label}（途中无视敌人）· 点击目的地',
      cmd_squad_go: '编队行军（Go）：{label}（沿途自动交战）· 点击目的地',
      squad_n: '第 {n} 编队',
      n_units: '{n} 个单位',
      units_boxed: '已框选 {n} 个单位',
      unit_boxed: '已框选 1 个单位',
      squad_key_title: '第 {n} 编队（快捷键 {key}）',
      squad_assign_label: '编为快捷键（1–9、0）：',
      squad_hint_named: '随时按 {key} 召回 · 点击“前往”或右键地图整体移动',
      squad_hint_draft: '按 1–9 或 0（第 10 队）保存编队 · 右键地图直接移动',
      squad_created: '已创建第 {n} 编队（按键 {key}）！',
      empty: '空',
      go: '前往',
      attack: '强攻目标点',
      stop: '停止',
      disband: '解散编队',
      disband_clear: '解散 / 取消',
      squad_disbanded: '第 {n} 编队（按键 {key}）已解散',
      fight_on_way: '沿途交战',
      ignore_to_dest: '直达目标',
      move_to_loc: '移动到指定点',
      move_attack_seen: '沿途遇敌即战',
      ignore_until_dest: '抵达前无视敌人',

      paused: '已暂停',
      paused_upper: '已暂停',
      health: '生命值',
      damage: '攻击力',
      range: '射程',
      pop_short: '人口',
      idle: '空闲',
      chop_trees: '砍伐树木',
      collect_berries: '采集浆果',
      work_farm: '耕种农田',
      work_mine: '开采铁矿',
      mine_gold: '前往金山挖金',
      train_military: '训练单位',
      train_miner: '训练矿工',
      train_melee: '训练近战兵',
      train_archer: '训练弓箭手',
      train_mounted_archer: '训练蒙古骑射手',
      train_cavalry: '训练骑兵',
      train_knight: '训练重甲骑士',
      train_chariot: '训练罗马战车',
      train_spartan: '训练斯巴达战士',
      train_elephant: '训练战象骑手',
      train_priest: '训练波斯牧师',
      stop_task: '停止当前任务',
      click_off_resume: '点击空地继续工作',
      click_off_close: '点击空地关闭',
      none_nearby: '附近无资源',
      no_gold_left: '地图已无剩余金山',
      build_farm: '需先建农田',
      build_mine: '需先建铁矿场',
      full_1_farm: '已满（每田1人）',
      full_1_mine: '已满（每矿1人）',
      busy_station: '训练中（每次1人）',
      bpop_train_unit: '训练{unit}',
      bpop_summoning_recruit: '基地正在召唤新兵...',
      need_base_short: '需要基地',
      need_iron_short: '需 {n} 铁矿',
      need_gold_short: '需 {n} 金子',
      err_need_base: '需要基地才能召唤村民训练',
      ft_recruit_summoned: '基地已召唤{name}新兵！',
      need_building: '需建造{name}',
      pop_cap_n: '人口不足（需{n}人口）',
      add_villager: '生产村民',
      cap_reached: '已达人口上限 {cap}',
      base_spawning: '{owner} · 正在训练村民（{rem}秒）· 队列：{q}',
      base_pop_status: '{owner} · 当前人口：{pop} / {cap}',
      occupied_worker: '已占用（1/1 工人）',
      vacant_worker: '空闲中（0/1 工人）',
      training_busy: '正在训练士兵（1/1）',
      available_station: '可用（0/1）',
      tower_stats: '攻击力：{dmg} · 射程：{range} 格',
      troop_hint_own: '自动攻击 5 格内敌人 · 维护费 {upkeep} 铁/分钟',
      troop_hint_other: '维护费 {upkeep} 铁/分钟 · 点击空地关闭',
      tiles_unit: '{n} 格',
      phalanx_badge: ' · 斯巴达方阵（+50 生命）',

      st_mummy: '亡灵木乃伊（{sec}秒）',
      st_combat: '正在交战',
      st_attack_rush: '强行军（途中无视敌人）',
      st_go_engage: '行军警戒（遇敌自动交战）',
      st_guard: '原地警戒',
      st_walking: '正在前往目标点',
      st_chopping: '正在砍伐树木（{pct}%）',
      st_berries: '正在采集浆果（{pct}%）',
      st_returning: '正在运送资源回基地',
      st_to_trees: '正在前往树林',
      st_to_berries: '正在前往浆果丛',
      st_to_train: '正在前往训练营',
      st_to_farm: '正在前往农田',
      st_to_mine: '正在前往铁矿场',
      st_to_gold: '正在前往金山',
      st_farming: '耕作中（+{amt} 食物 · {pct}%）',
      st_mining: '采铁中（+{rate} 铁/秒）',
      st_mining_gold: '开采金矿中（+5 金 · {pct}%）',
      st_returning_gold: '正在运送金子回营',
      st_training: '训练{unit}中（剩余 {rem}秒）',
      st_paused_prefix: '暂停 · ',

      ft_squad_atk: '编队直冲目标点',
      ft_squad_go: '编队警戒前进',
      ft_same_type_grouped: '已同型编组 {n} 名{unit}',
      ft_unit_atk: '直冲目标点',
      ft_unit_go: '警戒前进',
      ft_moving_here: '正在前往此处',
      ft_impassable: '高山无法通行',
      ft_starvation: '饥荒爆发！损失了一半人口',
      ft_food_upkeep: '-{n} 食物（人口消耗）',
      ft_iron_upkeep: '-{n} 铁矿（军费维护）',
      ft_low_iron: '铁矿不足！{n} 名士兵解散',
      ft_converted: '成功招降转化！',
      ft_mummy: '木乃伊觉醒！(2秒)',
      ft_destroyed: '{name}已被摧毁！',
      ft_plus_villager: '+1 村民',
      ft_plus_wood: '+{n} 木材',
      ft_plus_food: '+{n} 食物',
      ft_plus_gold: '+{n} 金子',
      ft_gold_depleted: '该小金山已采尽！',
      ft_gold_depleted_respawn: '小金山已采尽 — 地图已刷新新金山！',
      ft_gold_spawned: '新小金山刷新！(500 金子)',
      gold_mtn_detail: '剩余 {rem} / {max} 金子 · 占 4 格 · 矿工每次采 5 金',
      ft_unit_ready: '{name}训练完成！',
      ft_built: '{name}建造完成！',
      ft_building_started: '开始建造{name}（10秒）…',
      ft_moved: '{name}搬迁完成！',
      ft_repaired: '{name}修理完成！',
      ft_repair_dispatched: '已派遣村民修理（+10 HP/秒）',
      ft_move_dispatched: '已派遣村民搬迁（5秒重建）',
      ft_left_ai: '{name} 已离线（由 AI 接管）',
      ft_rejoined: '{name} 已重连回到战场！',
      net_reconnecting: '连接波动 — 正在自动重连（{a}/{m}）…',
      net_reconnected: '重连成功！',
      reconnecting_short: '重连中',
      im_ready: '我已准备（I\'m Ready）',
      ready_confirmed: '已准备 ✓（点击取消）',
      ready_short: '✓ 已准备',
      not_ready_short: '未准备',
      click_ready_hint: '选好文明后请点击上方“我已准备”',
      waiting_other_ready: '你已准备！等待其他玩家就绪（{r}/{total}）…',
      waiting_players_ready: '等待所有玩家点击准备（{r}/{total}）',
      active_hosts: '在线主机列表',
      scan_hosts: '刷新扫描',
      scanning_hosts: '正在搜索可加入的主机…',
      no_hosts_found: '暂未扫描到公开主机 — 可在上方输入 6 位房间码加入',
      host_status_lobby: '等待开局',
      host_status_ingame: '对战中',
      join_now: '加入',
      net_diag_eyebrow: '联机底层遥测',
      net_diag_title: '多人网络诊断与黑匣子日志',
      copy_log: '复制日志',
      download_log: '下载 JSON',
      clear_log: '清空',
      copied: '已复制！',
      diag_match_time: '对局时间',
      diag_transport: '传输通道',
      diag_path: '网络路径',
      diag_ice: 'ICE / 连接态',
      diag_rtt: '延迟（RTT）',
      diag_snap_size: '快照体积',
      diag_chunk_max: '最大切片 / SCTP',
      diag_drops: '跳过帧 / 重连',
      diag_no_events: '暂无联机日志记录。',
      repair_building: '修理',
      move_building: '移动建筑',
      resume_build: '继续建造',
      send_villager: '派 1 村民',
      building_in_progress: '建造中…',
      full_hp: '满血',
      relocating_short: '搬迁中…',
      bpop_building_progress: '{owner} · 建造中（{pct}% · 剩 {rem}秒）',
      bpop_building_stalled: '{owner} · 建造暂停（{pct}%）',
      bpop_relocating: '{owner} · 村民正在前往搬迁…',
      bpop_repairing_tag: '修理中（+10 HP/秒）',
      move_building_banner: '移动 {name}（5秒重建）— 点击新位置 · Esc 取消',
      touch_move_building_banner: '移动 {name}（5秒）— 点选/拖动新位置后点击“确认建造”',
      st_building: '正在建造{name}（剩 {rem}秒）',
      st_walking_build: '前往建造{name}',
      st_repairing: '正在修理{name}（+10 HP/秒）',
      st_walking_repair: '前往修理{name}',
      st_moving_building: '前往搬迁{name}',
      err_no_villager: '没有空闲村民可派遣',
      err_building_busy: '建筑正在建造或搬迁中',
      err_full_hp: '建筑已是满血状态',
      err_out_bounds: '超出地图边界',
      err_not_avail_soc: '当前文明无法建造该建筑',
      err_need_wood: '需要 {n} 木材',
      err_need_iron: '需要 {n} 铁矿',
      err_need_gold: '需要 {n} 金子',
      err_unexplored: '未探索区域无法建造',
      err_blocked_terrain: '无法在水域或山脉上建造',
      err_uneven_altitude: '必须在同一海拔平地建造',
      alt_short: '海拔 {n}',
      err_blocked_gold: '无法在金山上建造建筑',
      err_overlap: '与已有建筑重叠',
      err_pop_cap_reached: '已达到人口上限（{cap}）',

      codex_eyebrow: '帝国宝典',
      codex_title: '规则、兵种、地形与十大文明特性',
      tab_gameplay: '玩法与操作',
      tab_clans: '十大文明特性',
      tab_buildings: '建筑图鉴',
      tab_units: '兵种与克制',
      tab_world: '地图、地形与 AI',
      codex_footer_hint: '按 Esc 或点击外部空白处关闭',
      got_it: '知道了',
      all_clans: '所有文明',
      clan_only: '仅限{name}',
      no_mongolia: '蒙古不可用',
      size_base: '大型（基地）',
      size_4tiles: '4 格（2×2）',
    },

    es: {
      page_title: 'Age of Empires 3D — Estrategia WebGL2',
      eyebrow_strategy: 'Estrategia Web 3D WebGL2',
      game_title: 'AGE OF EMPIRES',
      subtitle_setup: 'Configuración de Escaramuza y Menú Principal',
      rules_perks_btn: 'Reglas y Ventajas',
      rules_perks_title: 'Ver todas las reglas, unidades, edificios, terrenos y las 10 civilizaciones',
      release_notes_btn: 'Notas de Versión',
      release_notes_title: 'Ver historial de versiones y novedades',
      release_notes_eyebrow: 'Historial de Versiones',
      release_notes_heading: 'Notas de Versión y Cambios',
      release_latest: 'Actual',
      release_current_ver: 'Versión actual: {ver}',
      fullscreen: 'Pantalla Completa',
      exit_fullscreen: 'Salir Pantalla Comp.',
      audio_on: 'Sonido',
      audio_muted: 'Silencio',
      fs_ios_hint: 'Vista inmersiva activada · En iPad Safari usa Compartir → Añadir a pantalla de inicio',
      box_select: 'Caja Escuadrón',
      tribute: 'Tributo',
      tribute_title_tip: 'Envía Madera, Hierro, Oro o Comida directamente a un aliado',
      tribute_header: 'Enviar Recursos',
      tribute_select_ally: 'Elegir Aliado',
      tribute_amount: 'Cantidad',
      tribute_half: 'Mitad',
      tribute_send_now: 'Enviar Ahora (0% Tasa)',
      tribute_no_allies: 'Sin aliados vivos en tu equipo',
      tribute_sent: '¡Enviaste {amount} {res} a {ally}!',
      tribute_received: '¡{ally} te envió +{amount} {res}!',
      box_select_title: 'Arrastra en el mapa para seleccionar hasta 10 unidades',
      box_select_banner: 'Modo Selección · Arrastra sobre tus unidades para crear un escuadrón (máx. 10)',
      place_confirm: 'Confirmar',
      place_multi: 'Múltiple',
      touch_place_banner: 'Colocando {name} ({cost}) · Arrastra la vista previa y pulsa Confirmar',
      touch_place_wall_banner: 'Construyendo {name} ({cost} · 1s, sin aldeano) · Toca casillas seguido · Pulsa Cancelar para salir',
      num_players: 'Número de Jugadores',
      num_players_hint: 'Elige hasta 10 imperios en esta partida',
      randomize_ai: 'Aleatorizar IA',
      empires_roster: 'Lista de Imperios',
      empires_roster_hint: 'Haz clic en una fila para elegir su civilización abajo',
      team_mode: 'Modo Equipos',
      team_mode_title: 'Asigna equipos a jugadores e IA: los aliados no se atacan y ganan juntos',
      clans_societies: 'Clanes y Civilizaciones',
      random_society: 'Civilización Aleatoria',
      game_mode: 'Modo de Juego',
      game_mode_hint: 'Reglas y recursos iniciales',
      select_gamemode_cta: 'Elegir Modo ▾',
      view_gamemode_cta: 'Ver Reglas',
      gamemode_modal_eyebrow: 'Formato de Partida',
      gamemode_modal_title: 'Seleccionar Modo de Juego',
      selected_badge: 'Activo',
      rev_boss_pill: 'Jefe',
      rev_rebel_pill: 'Rebelde',
      rev_boss_tip: 'Jefe designado 1 vs {n} · Límite 300 Pob. · ½ Tiempo de construcción · {n}× Recursos · +20 HP Tropas',
      rev_rebel_tip: 'Haz clic para designar a este jugador/IA como Jefe de Revolución',
      world_size: 'Tamaño del Mundo',
      world_size_hint: 'Escala del reino',
      ai_difficulty: 'Dificultad de la IA',
      ai_difficulty_hint: 'Fuerza del rival',
      map_type: 'Tipo de Mapa',
      map_type_hint: 'Terreno y paisaje',
      reset: 'Restablecer',
      start_singleplayer: 'Iniciar Partida (Un Jugador)',
      create_lobby: 'Crear Sala',
      enter_code: 'Ingresar Código',

      chip_gamemode: 'Modo:',
      chip_players: 'Jugadores:',
      chip_world: 'Mundo:',
      chip_ai: 'IA:',
      chip_map: 'Mapa:',
      chip_mode: 'Modo:',
      chip_teams: 'Equipos',
      you: 'Tú',
      ai: 'IA',
      host: 'Anfitrión',
      human: 'Humano',
      random: 'Aleatorio',
      empire: 'Imperio',
      enemy: 'Enemigo',
      ally: 'Aliado',
      player_n: 'Jugador {n}',
      team_n: 'Equipo {n}',
      selecting_for: 'Seleccionando para: {name}',
      selecting_for_you: 'Seleccionando para: {name} (Tú)',
      selecting_for_ai: 'Seleccionando para: {name} (IA #{slot})',
      placeholder_your_empire: 'Nombre de tu imperio...',
      placeholder_opponent: 'Nombre del rival {n}...',
      banner_color_tip: 'Color de estandarte: {color} (clic para cambiar)',
      solo_exploration: 'Exploración en solitario',
      ai_count_label: '{n} IA ({diff})',
      launch_summary: '<strong>{name}</strong> ({soc}) en mapa <strong>{size} · {map}</strong> ({ai}){mode}.',
      mode_team_suffix: ' · <strong>Modo Equipos</strong>',

      lobby_eyebrow: 'Sala Multijugador · Hasta 10 Jugadores',
      lobby_title: 'SALA MULTIJUGADOR',
      lobby_subtitle_default: 'Comparte el código para que tus amigos entren a la partida',
      lobby_subtitle_host: 'Eres el Anfitrión · Comparte este código con hasta 9 amigos',
      lobby_subtitle_guest: 'Conectado al Anfitrión · Elige tu nombre, color y civilización',
      join_code_label: 'Código',
      copy_code: 'Copiar Código',
      copied: '¡Copiado!',
      copy_link: 'Copiar Enlace',
      link_copied: '¡Enlace Copiado!',
      leave_lobby: 'Salir de la Sala',
      empires_in_lobby: 'Imperios en la Sala',
      lobby_roster_hint: 'Edita tu nombre, color o civilización en vivo',
      humans_badge: '{cur} / {max} Humanos',
      choose_your_clan: 'Elige tu Clan y Civilización',
      total_empires: 'Imperios Totales (2–10)',
      fill_open_ai: 'Rellenar huecos con IA',
      host_controls: 'El anfitrión controla los ajustes',
      you_control: 'Controlas los ajustes de la partida',
      for_ai_slots: 'Para espacios de IA',
      shared_seeded: 'Mapa sincronizado por semilla',
      start_mp_match: 'Iniciar Partida Multijugador',
      waiting_for_host: 'Esperando a que el anfitrión inicie la partida...',
      waiting_for_players: 'Esperando jugadores...',
      lobby_summary_humans: '{n} Humano',
      lobby_summary_humans_pl: '{n} Humanos',
      lobby_launch_summary: '<strong>{humans}</strong>{aiPart} en mapa <strong>{size} · {map}</strong>{mode}.',
      lobby_need_second: ' <em>(Espera un 2.º jugador o activa relleno con IA)</em>',
      err_create_lobby: 'No se pudo crear la sala multijugador.',
      err_enter_code: 'Ingresa un código de 6 caracteres.',
      err_join_lobby: 'No se pudo entrar a la sala.',

      mp_eyebrow: 'Multijugador',
      enter_lobby_code: 'Ingresar Código de Sala',
      join_modal_note: 'Únete a una sala activa con hasta 10 jugadores simultáneos.',
      your_name: 'Tu Nombre',
      enter_name_ph: 'Escribe tu nombre...',
      join_code_field: 'Código de 6 Caracteres',
      join_code_ph: 'EJ. K7M9P2',
      cancel: 'Cancelar',
      join_lobby: 'Unirse a Sala',

      leave_match: 'Salir de la Partida',
      exit_confirm_title: '¿Seguro que quieres salir del juego?',
      exit_confirm_note: 'Volverás a la pantalla del menú principal.',
      no: 'No',
      yes: 'Sí',

      empire_triumphant: 'Imperio Triunfante',
      empire_fallen: 'Imperio Caído',
      victory: '¡Victoria!',
      defeat: 'Derrota',
      play_again: 'Jugar de Nuevo',
      return_main: 'Volver al Menú Principal',
      view_match_stats: 'Estadísticas',
      stats_eyebrow: 'Crónica de Batalla',
      stats_heading: 'Estadísticas y Marcador Final',
      stats_tab_overview: 'Resumen',
      stats_tab_military: 'Militar',
      stats_tab_economy: 'Economía',
      stats_tab_empire: 'Imperio',
      stats_kills_losses: 'Bajas / Pérdidas',
      stats_damage_dealt: 'Daño Infligido',
      stats_peak_pop: 'Población Máx.',
      stats_total_res: 'Recursos Obtenidos',
      stats_razed_short: 'Destruidos:',
      stats_conv_short: 'Conversiones',
      stats_end_pop: 'Pob. Final',
      stats_trained: 'Entrenados',
      stats_mvp_kills: 'Más Bajas',
      stats_mvp_dmg: 'Más Daño',
      stats_mvp_econ: 'Mejor Economía',
      stats_col_empire: 'Imperio',
      stats_col_kills: 'Bajas',
      stats_col_deaths: 'Pérdidas',
      stats_col_damage: 'Daño',
      stats_col_razed: 'Edif. Destr.',
      stats_col_conv: 'Convertidos',
      stats_col_total_res: 'Rec. Totales',
      stats_col_tribute: 'Tributo (E/R)',
      stats_col_peak_pop: 'Pob. Máx.',
      stats_col_end_pop: 'Pob. Final',
      stats_col_trained: 'Entrenados',
      stats_col_built: 'Construidos',
      stats_col_bldgs_left: 'Restantes',
      stat_empire: 'Imperio:',
      stat_time: 'Tiempo:',
      stat_pop: 'Población:',
      stat_buildings: 'Edificios:',
      go_team_win: '¡El Equipo {team} se alza victorioso!',
      go_team_lose: '¡El Equipo {team} ha conquistado el reino!',
      go_pop_lost: 'Toda tu población ha perecido.',
      go_empire_win: '¡Tu imperio se alza victorioso!',
      go_rival_win: '¡{name} ha conquistado el reino!',
      go_all_teams_elim: '¡Todos los equipos rivales fueron eliminados! ¡Gana el Equipo {team}!',
      go_all_team_bases: '¡Todas las bases enemigas fueron destruidas! ¡Gana el Equipo {team}!',
      go_all_rivals_elim: '¡Todas las tropas y aldeanos rivales fueron eliminados!',
      go_all_bases_destroyed: '¡Todas las bases rivales fueron destruidas!',
      go_host_disc: 'El anfitrión se desconectó de la partida.',

      exit: 'Salir',
      new_seed: 'Nuevo Mapa',
      build: 'Construir',
      back_arrow: '← Volver',
      buildings: 'Edificios',
      minimap: 'Minimapa',
      click_jump_pov: 'Clic para saltar cámara',
      fog_on: 'Niebla: Sí',
      fog_off: 'Niebla: No',
      altitude_colon: 'Altitud:',
      low: 'Baja',
      high: 'Alta',
      population: 'Población',
      hud_default_tip: 'Haz clic en Construir · Selecciona Aldeano, Base o Tropa para dar órdenes',
      unexplored: 'Inexplorado',
      water_level: 'Nivel del Agua',
      altitude_n: 'Altitud {n}',
      res_wood: 'Madera',
      res_iron: 'Hierro',
      res_gold: 'Oro',
      res_food: 'Comida',
      res_pop: 'Pob.',

      placing_banner: 'Colocando {name} ({cost}) · Clic en el mapa para construir',
      placing_wall_banner: 'Construyendo {name} ({cost} · 1s, sin aldeano) · Clic continuo en casillas · Cancelar o Esc para salir',
      cmd_villager_go: 'Ordenando a {name} ir · Haz clic en el destino',
      cmd_unit_attack: 'Atacar: {name} (ignora enemigos hasta llegar) · Clic en destino',
      cmd_unit_go: 'Ir: {name} (ataca enemigos vistos en camino) · Clic en destino',
      cmd_squad_attack: 'Atacar: {label} (ignora enemigos hasta llegar) · Clic en destino',
      cmd_squad_go: 'Ir: {label} (combate en el camino) · Clic en destino',
      squad_n: 'Escuadrón {n}',
      n_units: '{n} Unidades',
      units_boxed: '{n} Unidades Seleccionadas',
      unit_boxed: '1 Unidad Seleccionada',
      squad_key_title: 'Escuadrón {n} (Tecla {key})',
      squad_assign_label: 'Asignar a tecla (1–9, 0):',
      squad_hint_named: 'Pulsa {key} para llamar · Clic en Ir o clic derecho para mover en grupo',
      squad_hint_draft: 'Pulsa 1–9 o 0 (Escuadrón 10) para guardar · Clic derecho para mover',
      squad_created: '¡Escuadrón {n} (Tecla {key}) creado!',
      empty: 'Vacío',
      go: 'Ir',
      attack: 'Atacar',
      stop: 'Detener',
      disband: 'Disolver',
      disband_clear: 'Disolver / Limpiar',
      squad_disbanded: 'Escuadrón {n} ({key}) disuelto',
      fight_on_way: 'Luchar en ruta',
      ignore_to_dest: 'Directo al destino',
      move_to_loc: 'Mover a ubicación',
      move_attack_seen: 'Mover y atacar',
      ignore_until_dest: 'Ignorar hasta llegar',

      paused: 'Pausado',
      paused_upper: 'PAUSADO',
      health: 'Salud',
      damage: 'Daño',
      range: 'Alcance',
      pop_short: 'Pob.',
      idle: 'Inactivo',
      chop_trees: 'Talar Árboles',
      collect_berries: 'Recolectar Bayas',
      work_farm: 'Trabajar Granja',
      work_mine: 'Trabajar Mina de Hierro',
      mine_gold: 'Extraer Oro',
      train_military: 'Entrenar Unidades',
      train_miner: 'Entrenar Minero',
      train_melee: 'Entrenar Infantería',
      train_archer: 'Entrenar Arquero',
      train_mounted_archer: 'Entrenar Arquero Montado',
      train_cavalry: 'Entrenar Caballería',
      train_knight: 'Entrenar Caballero',
      train_chariot: 'Entrenar Carro Romano',
      train_spartan: 'Entrenar Espartano',
      train_elephant: 'Entrenar Elefante',
      train_priest: 'Entrenar Sacerdote',
      stop_task: 'Detener Tarea',
      click_off_resume: 'Clic fuera para reanudar',
      click_off_close: 'Clic fuera para cerrar',
      none_nearby: 'Ninguno cerca',
      no_gold_left: 'Sin Montañas de Oro',
      build_farm: 'Construye Granja',
      build_mine: 'Construye Mina de Hierro',
      full_1_farm: 'Llena (1/granja)',
      full_1_mine: 'Llena (1/mina)',
      busy_station: 'Ocupado (1/edificio)',
      bpop_train_unit: 'Entrenar {unit}',
      bpop_summoning_recruit: 'Reclutando en la Base...',
      need_base_short: 'Necesita Base',
      need_iron_short: 'Falta {n} Hierro',
      need_gold_short: 'Falta {n} Oro',
      err_need_base: 'Necesitas una Base para reclutar',
      ft_recruit_summoned: '¡Reclutando {name}!',
      need_building: 'Requiere {name}',
      pop_cap_n: 'Límite pob. ({n} Pob.)',
      add_villager: 'Crear Aldeano',
      cap_reached: 'Límite {cap} alcanzado',
      base_spawning: '{owner} · Creando aldeano ({rem}s) · En cola: {q}',
      base_pop_status: '{owner} · Población: {pop} / {cap}',
      occupied_worker: 'Ocupado (1/1 obrero)',
      vacant_worker: 'Disponible (0/1 obrero)',
      training_busy: 'Entrenamiento en curso (1/1)',
      available_station: 'Disponible (0/1)',
      tower_stats: 'Daño: {dmg} · Alcance: {range} casillas',
      troop_hint_own: 'Ataca enemigos a 5 casillas · {upkeep} Hierro/min',
      troop_hint_other: '{upkeep} Hierro/min · Clic fuera para cerrar',
      tiles_unit: '{n} casillas',
      phalanx_badge: ' · Falange (+50 Salud)',

      st_mummy: 'Momia No-Muerta ({sec}s)',
      st_combat: 'En Combate',
      st_attack_rush: 'Asalto Directo (Ignorando Rivales)',
      st_go_engage: 'Marcha (Atacando Enemigos)',
      st_guard: 'En Guardia',
      st_walking: 'Caminando al destino',
      st_chopping: 'Talando Madera ({pct}%)',
      st_berries: 'Recolectando Bayas ({pct}%)',
      st_returning: 'Regresando a la Base',
      st_to_trees: 'Yendo a los Árboles',
      st_to_berries: 'Yendo a las Bayas',
      st_to_train: 'Yendo a Entrenar',
      st_to_farm: 'Yendo a la Granja',
      st_to_mine: 'Yendo a la Mina de Hierro',
      st_to_gold: 'Yendo a Montaña de Oro',
      st_farming: 'Cultivando (+{amt} Comida · {pct}%)',
      st_mining: 'Minando (+{rate} Hierro/s)',
      st_mining_gold: 'Extrayendo Oro (+5 Oro · {pct}%)',
      st_returning_gold: 'Llevando Oro a la Base',
      st_training: 'Entrenando {unit} ({rem}s)',
      st_paused_prefix: 'Pausado · ',

      ft_squad_atk: 'Escuadrón al destino',
      ft_squad_go: 'Escuadrón avanzando',
      ft_same_type_grouped: 'Agrupados {n} {unit}',
      ft_unit_atk: 'Directo al destino',
      ft_unit_go: 'Avanzando (combate)',
      ft_moving_here: 'Moviéndose aquí',
      ft_impassable: 'Montaña infranqueable',
      ft_starvation: '¡Hambruna! Perdiste la mitad de tu población',
      ft_food_upkeep: '-{n} Comida (Consumo)',
      ft_iron_upkeep: '-{n} Hierro (Tropas)',
      ft_low_iron: '¡Falta Hierro! {n} tropa(s) disuelta(s)',
      ft_converted: '¡Convertido!',
      ft_mummy: '¡Momia! (2s)',
      ft_destroyed: '¡{name} destruido!',
      ft_plus_villager: '+1 Aldeano',
      ft_plus_wood: '+{n} Madera',
      ft_plus_food: '+{n} Comida',
      ft_plus_gold: '+{n} Oro',
      ft_gold_depleted: '¡Montaña de Oro agotada!',
      ft_gold_depleted_respawn: '¡Agotada — Nueva Montaña de Oro aparecida!',
      ft_gold_spawned: '¡Nueva Montaña de Oro! (500 Oro)',
      gold_mtn_detail: '{rem} / {max} Oro · 4 casillas · Minero extrae +5 Oro',
      ft_unit_ready: '¡{name} listo!',
      ft_built: '¡{name} construido!',
      ft_building_started: 'Construyendo {name} (10s)...',
      ft_moved: '¡{name} reubicado!',
      ft_repaired: '¡{name} reparado!',
      ft_repair_dispatched: 'Aldeano enviado a reparar (+10 HP/s)',
      ft_move_dispatched: 'Aldeano enviado a mover (5s)',
      ft_left_ai: '{name} salió (la IA tomó el control)',
      ft_rejoined: '¡{name} se reconectó!',
      net_reconnecting: 'Conexión perdida — Reconectando ({a}/{m})...',
      net_reconnected: '¡Reconectado!',
      reconnecting_short: 'Recon...',
      im_ready: 'Estoy Listo',
      ready_confirmed: '¡Listo! (Clic para cancelar)',
      ready_short: '✓ Listo',
      not_ready_short: 'Esperando',
      click_ready_hint: 'Pulsa "Estoy Listo" cuando termines de elegir',
      waiting_other_ready: '¡Listo! Esperando a los demás ({r}/{total})...',
      waiting_players_ready: 'Esperando a que todos estén listos ({r}/{total})',
      active_hosts: 'Anfitriones Activos',
      scan_hosts: 'Buscar',
      scanning_hosts: 'Buscando salas activas...',
      no_hosts_found: 'No se encontraron salas — introduce un código de 6 caracteres arriba',
      host_status_lobby: 'En Sala',
      host_status_ingame: 'En Partida',
      join_now: 'Unirse',
      net_diag_eyebrow: 'Telemetría de Red',
      net_diag_title: 'Diagnóstico Multijugador y Registro',
      copy_log: 'Copiar Registro',
      download_log: 'Descargar JSON',
      clear_log: 'Limpiar',
      copied: '¡Copiado!',
      diag_match_time: 'Tiempo de Partida',
      diag_transport: 'Transporte',
      diag_path: 'Ruta de Red',
      diag_ice: 'ICE / Estado',
      diag_rtt: 'Latencia (RTT)',
      diag_snap_size: 'Tamaño Snapshot',
      diag_chunk_max: 'Frame Máx / SCTP',
      diag_drops: 'Saltos / Recon.',
      diag_no_events: 'Aún no hay eventos de red registrados.',
      repair_building: 'Reparar',
      move_building: 'Mover',
      resume_build: 'Reanudar obra',
      send_villager: '1 Aldeano',
      building_in_progress: 'En obra...',
      full_hp: 'HP al máximo',
      relocating_short: 'Moviendo...',
      bpop_building_progress: '{owner} · En construcción ({pct}% · {rem}s)',
      bpop_building_stalled: '{owner} · Obra pausada ({pct}%)',
      bpop_relocating: '{owner} · Aldeano yendo a mover...',
      bpop_repairing_tag: 'Reparando (+10 HP/s)',
      move_building_banner: 'Moviendo {name} (5s) — Haz clic en el nuevo lugar · Esc cancela',
      touch_move_building_banner: 'Moviendo {name} (5s) — Toca/arrastra destino y pulsa Confirmar',
      st_building: 'Construyendo {name} ({rem}s)',
      st_walking_build: 'Yendo a construir {name}',
      st_repairing: 'Reparando {name} (+10 HP/s)',
      st_walking_repair: 'Yendo a reparar {name}',
      st_moving_building: 'Moviendo {name}',
      err_no_villager: 'No hay aldeanos disponibles',
      err_building_busy: 'Edificio en construcción o reubicación',
      err_full_hp: 'El edificio ya tiene la salud al máximo',
      err_out_bounds: 'Fuera de los límites del mapa',
      err_not_avail_soc: 'No disponible para tu civilización',
      err_need_wood: 'Necesitas {n} Madera',
      err_need_iron: 'Necesitas {n} Hierro',
      err_need_gold: 'Necesitas {n} Oro',
      err_unexplored: 'Zona inexplorada',
      err_blocked_terrain: 'No se puede construir en agua o montaña',
      err_uneven_altitude: 'Debe construirse al mismo nivel de altitud',
      alt_short: 'Alt. {n}',
      err_blocked_gold: 'No se puede construir sobre Montaña de Oro',
      err_overlap: 'Se superpone con otro edificio',
      err_pop_cap_reached: 'Límite de población alcanzado ({cap})',

      codex_eyebrow: 'Códice Imperial',
      codex_title: 'Reglas, Unidades, Terreno y Ventajas de Civilización',
      tab_gameplay: 'Jugabilidad y Controles',
      tab_clans: '10 Civilizaciones',
      tab_buildings: 'Edificios',
      tab_units: 'Unidades y Contras',
      tab_world: 'Mapas, Terreno e IA',
      codex_footer_hint: 'Pulsa Esc o haz clic fuera para cerrar',
      got_it: 'Entendido',
      all_clans: 'Todas',
      clan_only: 'Solo {name}',
      no_mongolia: 'No Mongolia',
      size_base: 'Grande (Base)',
      size_4tiles: '4 casillas (2×2)',
    },
  };

  // --- Domain Data Dictionaries ---
  const DOMAIN = {
    gameModes: {
      classic: {
        en: {
          label: 'Classic',
          desc: '1 Base · 2 Villagers · 50 Food',
          tag: 'Standard Start',
          summary: 'Build your empire from humble beginnings — gather wood, berries, iron, and gold from scratch.',
          specs: [
            '🏰 <strong>1 Base</strong>',
            '👷 <strong>2 Villagers</strong> (2/5 Pop)',
            '🍖 <strong>50 Food</strong>',
            '🪵 <strong>0W · 0I · 0G</strong>',
          ],
        },
        zh: {
          label: '经典模式',
          desc: '1 基地 · 2 村民 · 50 食物',
          tag: '标准开局',
          summary: '白手起家发展帝国：从伐木、采果、采铁与挖金开始稳步壮大军力。',
          specs: [
            '🏰 <strong>1 座基地</strong>',
            '👷 <strong>2 名村民</strong>（2/5 人口）',
            '🍖 <strong>50 食物</strong>',
            '🪵 <strong>0 木 · 0 铁 · 0 金</strong>',
          ],
        },
        es: {
          label: 'Clásico',
          desc: '1 Base · 2 Aldeanos · 50 Comida',
          tag: 'Inicio Estándar',
          summary: 'Construye tu imperio desde cero recolectando madera, comida, hierro y oro.',
          specs: [
            '🏰 <strong>1 Base</strong>',
            '👷 <strong>2 Aldeanos</strong> (2/5 Pob.)',
            '🍖 <strong>50 Comida</strong>',
            '🪵 <strong>0M · 0H · 0O</strong>',
          ],
        },
      },
      deathmatch: {
        en: {
          label: 'Deathmatch',
          desc: '10 Huts · 10 Villagers · 1000W · 2000I · 1000F · 500G',
          tag: 'Instant War',
          summary: 'Every player and AI starts with a booming town and a massive war chest for immediate large-scale battles.',
          specs: [
            '🏘️ <strong>10 Huts</strong> (55 Pop / India 75)',
            '👷 <strong>10 Villagers</strong> + 1 Base',
            '🪵 <strong>1,000 Wood</strong> · 🍖 <strong>1,000 Food</strong>',
            '⛏️ <strong>2,000 Iron</strong> · 🪙 <strong>500 Gold</strong>',
          ],
        },
        zh: {
          label: '死斗模式',
          desc: '10 小屋 · 10 村民 · 1000木 · 2000铁 · 1000粮 · 500金',
          tag: '极速决战',
          summary: '所有玩家与 AI 开局即拥有完整小镇与海量战略物资，立刻爆发大规模帝国战争！',
          specs: [
            '🏘️ <strong>10 座小屋</strong>（55 人口上限 / 印度 75）',
            '👷 <strong>10 名村民</strong> + 1 基地',
            '🪵 <strong>1,000 木材</strong> · 🍖 <strong>1,000 食物</strong>',
            '⛏️ <strong>2,000 铁矿</strong> · 🪙 <strong>500 金子</strong>',
          ],
        },
        es: {
          label: 'Deathmatch',
          desc: '10 Cabañas · 10 Aldeanos · 1000M · 2000H · 1000C · 500O',
          tag: 'Guerra Total',
          summary: 'Todos los jugadores e IA inician con un pueblo próspero y enormes reservas para combatir al instante.',
          specs: [
            '🏘️ <strong>10 Cabañas</strong> (55 Pob. / India 75)',
            '👷 <strong>10 Aldeanos</strong> + 1 Base',
            '🪵 <strong>1,000 Madera</strong> · 🍖 <strong>1,000 Comida</strong>',
            '⛏️ <strong>2,000 Hierro</strong> · 🪙 <strong>500 Oro</strong>',
          ],
        },
      },
      revolution: {
        en: {
          label: 'Revolution',
          desc: '1 vs All · Boss: 300 Pop · ½ Build Time · N× Res · +20 Troop HP',
          tag: '1 vs All Boss',
          summary: 'All players & AI unite to overthrow one designated Boss empire (pick any player/AI in the roster). The Boss gains massive asymmetric power scaling with enemy count.',
          specs: [
            '👑 <strong>1 vs All</strong> (Pick Boss in Roster)',
            '👥 <strong>300 Pop Cap</strong> for Boss',
            '⚡ <strong>½ Build Time</strong> on all buildings',
            '💰 <strong>N× Resources</strong> · 🛡️ <strong>+20 Troop HP</strong>',
          ],
        },
        zh: {
          label: '革命模式',
          desc: '1 打多 · 霸主 300 人口 · 建造减半 · N 倍资源 · 部队 +20 血',
          tag: '1 打多霸主战',
          summary: '所有其他玩家与 AI 结成义军联军讨伐 1 名指定霸主（可在阵容栏任意点选玩家或 AI）。霸主获得随对手数量倍增的超强帝国加成！',
          specs: [
            '👑 <strong>全员围攻 1 人</strong>（阵容栏点选霸主）',
            '👥 霸主专属 <strong>300 人口上限</strong>',
            '⚡ 全部建筑 <strong>建造耗时减半</strong>',
            '💰 <strong>N 倍资源获取</strong> · 🛡️ <strong>部队 +20 生命</strong>',
          ],
        },
        es: {
          label: 'Revolución',
          desc: '1 vs Todos · Jefe: 300 Pob. · ½ Construcción · N× Rec. · +20 HP',
          tag: 'Jefe 1 vs Todos',
          summary: 'Todos los demás jugadores e IA se alían contra un único Jefe designado (elige cualquiera en la lista), quien recibe mejoras masivas según el número de rivales.',
          specs: [
            '👑 <strong>1 vs Todos</strong> (Elige Jefe en lista)',
            '👥 <strong>300 Límite de Pob.</strong> para el Jefe',
            '⚡ <strong>½ Tiempo</strong> en todos los edificios',
            '💰 <strong>N× Recursos</strong> · 🛡️ <strong>+20 HP Tropas</strong>',
          ],
        },
      },
    },
    worldSizes: {
      small: {
        en: ['Small', '240 × 240 tiles'],
        zh: ['小型', '240 × 240 格'],
        es: ['Pequeño', '240 × 240 casillas'],
      },
      medium: {
        en: ['Medium', '336 × 336 tiles'],
        zh: ['中型', '336 × 336 格'],
        es: ['Mediano', '336 × 336 casillas'],
      },
      big: {
        en: ['Big', '440 × 440 tiles'],
        zh: ['大型', '440 × 440 格'],
        es: ['Grande', '440 × 440 casillas'],
      },
    },
    difficulties: {
      easy: {
        en: ['Easy', 'Relaxed pace'],
        zh: ['简单', '轻松节奏'],
        es: ['Fácil', 'Ritmo relajado'],
      },
      medium: {
        en: ['Medium', 'Standard challenge'],
        zh: ['中等', '标准挑战'],
        es: ['Media', 'Desafío estándar'],
      },
      hard: {
        en: ['Hard', 'Relentless foe'],
        zh: ['困难', '强劲劲敌'],
        es: ['Difícil', 'Rival implacable'],
      },
    },
    mapTypes: {
      hills: {
        en: ['Hills', 'Rolling elevations and open valleys'],
        zh: ['丘陵', '起伏高地与开阔山谷'],
        es: ['Colinas', 'Elevaciones suaves y valles abiertos'],
      },
      mountain: {
        en: ['Mountain', 'Towering peaks and narrow passes'],
        zh: ['山脉', '巍峨险峰与狭窄关隘'],
        es: ['Montaña', 'Picos elevados y pasos estrechos'],
      },
      forest: {
        en: ['Forest', 'Dense timberlands and hidden glades'],
        zh: ['森林', '茂密林海与林间空地'],
        es: ['Bosque', 'Bosques densos y claros ocultos'],
      },
      rivers: {
        en: ['Rivers', 'Winding waterways and fertile banks'],
        zh: ['河流', '蜿蜒水系与肥沃河岸'],
        es: ['Ríos', 'Ríos sinuosos y riberas fértiles'],
      },
      swamps: {
        en: ['Swamps', 'Misty marshes and murky shallows'],
        zh: ['沼泽', '迷雾湿地与泥泞浅滩'],
        es: ['Pantanos', 'Ciénagas brumosas y aguas lentas'],
      },
      plains: {
        en: ['Plains', 'Open grasslands and gentle terrain'],
        zh: ['平原', '开阔草原与平缓地形'],
        es: ['Llanuras', 'Praderas abiertas y terreno equilibrado'],
      },
    },
    colors: {
      blue: { en: 'Royal Blue', zh: '皇家蓝', es: 'Azul Real' },
      red: { en: 'Crimson', zh: '绯红', es: 'Carmesí' },
      green: { en: 'Emerald', zh: '翡翠绿', es: 'Esmeralda' },
      gold: { en: 'Imperial Gold', zh: '帝国金', es: 'Oro Imperial' },
      teal: { en: 'Aegean Teal', zh: '爱琴青', es: 'Turquesa Egeo' },
      purple: { en: 'Tyrian Purple', zh: '推罗紫', es: 'Púrpura Imperial' },
      orange: { en: 'Saffron', zh: '藏红橙', es: 'Azafrán' },
      silver: { en: 'Iron Silver', zh: '铁银灰', es: 'Plata Hierro' },
      rose: { en: 'Rose Crimson', zh: '玫瑰红', es: 'Rosa Carmesí' },
      azure: { en: 'Sky Azure', zh: '天蔚蓝', es: 'Azul Celeste' },
    },
    societies: {
      china: {
        en: ['China', 'East Asia', 'Farms & Mines produce 2× resources'],
        zh: ['中国', '东亚', '农田与矿场资源产量翻倍（2×）'],
        es: ['China', 'Asia Oriental', 'Granjas y Minas producen 2× recursos'],
      },
      france: {
        en: ['France', 'Western Europe', 'Unique unit: Armored Knight (250 HP)'],
        zh: ['法兰西', '西欧', '特色兵种：重甲骑士（250 生命）'],
        es: ['Francia', 'Europa Occidental', 'Unidad única: Caballero Blindado (250 HP)'],
      },
      england: {
        en: ['England', 'British Isles', 'No movement slowdown in water'],
        zh: ['英格兰', '不列颠群岛', '水域移动不受减速影响'],
        es: ['Inglaterra', 'Islas Británicas', 'Sin penalización de velocidad en agua'],
      },
      india: {
        en: ['India', 'South Asia', 'Huts grant +7 pop · 170 max pop cap'],
        zh: ['印度', '南亚', '小屋 +7 人口 · 最高人口上限 170'],
        es: ['India', 'Asia del Sur', 'Cabañas dan +7 pob. · Límite máx. 170'],
      },
      egypt: {
        en: ['Egypt', 'North Africa', 'Slain troops fight 2s extra as Mummies'],
        zh: ['埃及', '北非', '阵亡士兵化身木乃伊续战 2 秒'],
        es: ['Egipto', 'Norte de África', 'Tropas caídas luchan 2s extra como Momias'],
      },
      rome: {
        en: ['Rome', 'Mediterranean', 'Cart Grounds · Fast 300 HP Chariots'],
        zh: ['罗马', '地中海', '战车场 · 高速 300 血双马战车'],
        es: ['Roma', 'Mediterráneo', 'Taller de Carros · Carros rápidos (300 HP)'],
      },
      greece: {
        en: ['Greece', 'Aegean', 'Agoge · Spartans (+50 HP when 8+)'],
        zh: ['希腊', '爱琴海', '演武场 · 斯巴达（8 名以上 +50 生命）'],
        es: ['Grecia', 'Egeo', 'Agogé · Espartanos (+50 HP con 8+)'],
      },
      mali: {
        en: ['Mali', 'West Africa', 'Elephant Training · 400 HP Elephant Riders'],
        zh: ['马里', '西非', '象训场 · 400 血重装战象骑手'],
        es: ['Malí', 'África Occidental', 'Campo de Elefantes · Elefantes de 400 HP'],
      },
      mongolia: {
        en: ['Mongolia', 'Eurasian Steppe', 'No Melee · Mounted Archers · -5 Cav upkeep'],
        zh: ['蒙古', '欧亚草原', '无近战 · 高速骑射手 · 骑兵维护 -5 铁'],
        es: ['Mongolia', 'Estepa Euroasiática', 'Sin Infantería · Arqueros Montados · -5 mantenimiento Cab.'],
      },
      persia: {
        en: ['Persia', 'Near East', 'Mosque · Priests convert slain enemies'],
        zh: ['波斯', '近东', '清真寺 · 牧师可转化 30 秒内阵亡的敌人'],
        es: ['Persia', 'Cercano Oriente', 'Mezquita · Sacerdotes convierten enemigos caídos'],
      },
    },
    buildings: {
      hut: {
        en: ['Hut', '+5 Max Population (cap 150)'],
        zh: ['小屋', '+5 人口上限（最高 150）'],
        es: ['Cabaña', '+5 Población máx. (límite 150)'],
      },
      farm: {
        en: ['Farm', 'Villager produces 5 Food / 20s'],
        zh: ['农田', '村民每 20 秒产出 5 食物'],
        es: ['Granja', 'Aldeano produce 5 Comida / 20s'],
      },
      mine: {
        en: ['Iron Mine', 'Villager generates 1 Iron / sec'],
        zh: ['铁矿场', '村民每秒产出 1 铁矿'],
        es: ['Mina de Hierro', 'Aldeano genera 1 Hierro / s'],
      },
      gold_mine: {
        en: ['Gold Mine', 'Trains Miner (10s · Mines Gold Mountains)'],
        zh: ['金矿场', '训练矿工（10秒 · 前往金山每次挖 5 金）'],
        es: ['Mina de Oro', 'Entrena Minero (10s · Extrae 5 Oro/viaje)'],
      },
      base: {
        en: ['Base', 'Spawns villagers (5s each)'],
        zh: ['基地', '生产村民（每名 5 秒）'],
        es: ['Base', 'Genera aldeanos (5s cada uno)'],
      },
      training_grounds: {
        en: ['Training Grounds', 'Trains Melee troop (10s · 10 Iron)'],
        zh: ['训练场', '训练近战兵（10秒 · 10 铁）'],
        es: ['Cuartel', 'Entrena Infantería (10s · 10 Hierro)'],
      },
      archery_academy: {
        en: ['Archery Academy', 'Trains Archer (15s · 15 Iron)'],
        zh: ['箭术学院', '训练弓箭手（15秒 · 15 铁）'],
        es: ['Galería de Tiro', 'Entrena Arquero (15s · 15 Hierro)'],
      },
      horse_field: {
        en: ['Horse Field', 'Trains Cavalry (15s · 15 Iron · 20 Gold · 2 Pop)'],
        zh: ['马场', '训练骑兵（15秒 · 15 铁 · 20 金 · 2 人口）'],
        es: ['Establo', 'Entrena Caballería (15s · 15 Hierro · 20 Oro · 2 Pob.)'],
      },
      archer_tower: {
        en: ['Archer Tower', 'Defense tower (4.5 Dmg · 5-tile range)'],
        zh: ['箭塔', '防御塔（4.5 攻击 · 5 格射程）'],
        es: ['Torre de Arqueros', 'Torre defensiva (4.5 Daño · alcance 5)'],
      },
      wall: {
        en: ['Wall', '1-tile stone wall (1s · No villager · 100 HP)'],
        zh: ['城墙', '1 格石墙（1秒自动建成 · 无需村民 · 100 生命 · 连续建造）'],
        es: ['Muro', 'Muro de piedra de 1 casilla (1s · Sin aldeano · 100 HP)'],
      },
      cart_grounds: {
        en: ['Cart Grounds', 'Rome · Trains Chariot (30s · 20 Gold · 3 Pop)'],
        zh: ['战车场', '罗马专属 · 训练战车（30秒 · 20 金 · 3 人口）'],
        es: ['Taller de Carros', 'Roma · Entrena Carro (30s · 20 Oro · 3 Pob.)'],
      },
      agoge: {
        en: ['Agoge', 'Greece · Trains Spartan (30s · 20 Gold · 2 Pop)'],
        zh: ['斯巴达演武场', '希腊专属 · 训练斯巴达（30秒 · 20 金 · 2 人口）'],
        es: ['Agogé', 'Grecia · Entrena Espartano (30s · 20 Oro · 2 Pob.)'],
      },
      elephant_training: {
        en: ['Elephant Training', 'Mali · Trains Elephant Rider (40s · 20 Gold · 5 Pop)'],
        zh: ['象训场', '马里专属 · 训练战象（40秒 · 20 金 · 5 人口）'],
        es: ['Campo de Elefantes', 'Malí · Entrena Elefante (40s · 20 Oro · 5 Pob.)'],
      },
      mosque: {
        en: ['Mosque', 'Persia · Trains Priest (60s · 20 Gold · Converts slain)'],
        zh: ['清真寺', '波斯专属 · 训练牧师（60秒 · 20 金 · 转化敌军）'],
        es: ['Mezquita', 'Persia · Entrena Sacerdote (60s · 20 Oro · Convierte)'],
      },
    },
    units: {
      villager: { en: ['Villager', ''], zh: ['村民', ''], es: ['Aldeano', ''] },
      miner: {
        en: ['Miner', 'Mines Gold Mountains (+5 Gold / trip)'],
        zh: ['矿工', '专采小金山（每次开采 5 金子）'],
        es: ['Minero', 'Extrae oro en Montañas de Oro (+5 Oro/viaje)'],
      },
      melee: {
        en: ['Melee Troop', '+2.5 dmg vs Archers'],
        zh: ['近战兵', '对弓箭手伤害 +2.5'],
        es: ['Infantería', '+2.5 daño vs Arqueros'],
      },
      archer: {
        en: ['Archer', '+2.5 dmg vs Cavalry'],
        zh: ['弓箭手', '对骑兵系伤害 +2.5'],
        es: ['Arquero', '+2.5 daño vs Caballería'],
      },
      mounted_archer: {
        en: ['Mounted Archer', '+2.5 dmg vs Cavalry · Fast'],
        zh: ['蒙古骑射手', '对骑兵系伤害 +2.5 · 高速移动'],
        es: ['Arquero Montado', '+2.5 daño vs Caballería · Rápido'],
      },
      cavalry: {
        en: ['Cavalry', '+2.5 dmg vs Melee & Villagers'],
        zh: ['骑兵', '对近战与村民伤害 +2.5'],
        es: ['Caballería', '+2.5 daño vs Infantería y Aldeanos'],
      },
      knight: {
        en: ['Knight', 'Armored · +2.5 vs Melee & Villagers'],
        zh: ['重甲骑士', '重甲防护 · 对近战与村民 +2.5'],
        es: ['Caballero', 'Blindado · +2.5 vs Infantería y Aldeanos'],
      },
      chariot: {
        en: ['Chariot', '+6 dmg vs Melee · +2.5 vs Villagers'],
        zh: ['罗马战车', '对近战 +6 · 对村民 +2.5'],
        es: ['Carro Romano', '+6 daño vs Infantería · +2.5 vs Aldeanos'],
      },
      spartan: {
        en: ['Spartan', '+2.5 vs Archers · +50 HP at 8+ Spartans'],
        zh: ['斯巴达战士', '对弓手 +2.5 · 8 名以上 +50 生命'],
        es: ['Espartano', '+2.5 vs Arqueros · +50 HP con 8+'],
      },
      elephant_rider: {
        en: ['Elephant Rider', '2× Cav HP & Dmg · +2.5 vs Melee'],
        zh: ['战象骑手', '双倍骑兵血攻 · 对近战 +2.5'],
        es: ['Jinete de Elefante', '2× HP y Daño de Cab. · +2.5 vs Infantería'],
      },
      priest: {
        en: ['Priest', 'Converts slain enemies damaged within 30s'],
        zh: ['波斯牧师', '转化 30 秒内阵亡的受击敌兵'],
        es: ['Sacerdote', 'Convierte enemigos caídos en 30s'],
      },
      mummy_prefix: {
        en: 'Undead Mummy ({name})',
        zh: '亡灵木乃伊（{name}）',
        es: 'Momia No-Muerta ({name})',
      },
    },
    terrain: {
      'Gold Mountain': { zh: '小金山', es: 'Montaña de Oro' },
      Hill: { zh: '丘陵', es: 'Colina' },
      Mountain: { zh: '山脉', es: 'Montaña' },
      'Dense Forest': { zh: '密林', es: 'Bosque Denso' },
      'River Water': { zh: '河流水域', es: 'Agua de Río' },
      'Swamp Water': { zh: '沼泽水域', es: 'Agua de Pantano' },
      'Swamp Marsh': { zh: '泥泞湿地', es: 'Ciénaga' },
      Riverbank: { zh: '河岸浅滩', es: 'Ribera' },
      Woodland: { zh: '林地', es: 'Arboleda' },
      Plains: { zh: '平原', es: 'Llanura' },
    },
    terrainDetail: {
      'Impassable terrain': { zh: '不可通行地形', es: 'Terreno infranqueable' },
      'Heavy woodland cover': { zh: '茂密树林覆盖', es: 'Cobertura boscosa densa' },
      'Slow crossing · Drowning risk': { zh: '涉水减速 · 有溺水风险', es: 'Cruce lento · Riesgo de ahogarse' },
      'Slow water crossing': { zh: '水域涉行减速', es: 'Cruce de agua lento' },
      'Boggy ground · Slow movement': { zh: '泥沼地带 · 移动减速', es: 'Terreno pantanoso · Movimiento lento' },
      'Shallow shoreline': { zh: '浅水河岸', es: 'Orilla poco profunda' },
      'Normal ground': { zh: '平地地形', es: 'Terreno normal' },
    },
  };

  function format(template, vars) {
    if (!vars) return template;
    return String(template).replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
  }

  function t(key, vars) {
    const dict = STRINGS[currentLang] || STRINGS.en;
    const raw = dict[key] !== undefined ? dict[key] : STRINGS.en[key] !== undefined ? STRINGS.en[key] : key;
    return format(raw, vars);
  }

  function getLang() {
    return currentLang;
  }

  function setLang(lang) {
    if (!SUPPORTED.includes(lang) || lang === currentLang) return;
    currentLang = lang;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch (_) {}
    applyDom();
    listeners.forEach((fn) => {
      try {
        fn(currentLang);
      } catch (_) {}
    });
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function applyDom() {
    document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : currentLang;
    document.title = t('page_title');

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });
    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.getAttribute('data-i18n-title');
      if (key) el.setAttribute('title', t(key));
    });
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      const isAct = btn.dataset.lang === currentLang;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-pressed', String(isAct));
    });
  }

  // Domain helpers
  function gameModeLabel(id) {
    const entry = DOMAIN.gameModes[id] || DOMAIN.gameModes.classic;
    return (entry[currentLang] || entry.en).label;
  }
  function gameModeDesc(id) {
    const entry = DOMAIN.gameModes[id] || DOMAIN.gameModes.classic;
    return (entry[currentLang] || entry.en).desc;
  }
  function gameModeTag(id) {
    const entry = DOMAIN.gameModes[id] || DOMAIN.gameModes.classic;
    return (entry[currentLang] || entry.en).tag;
  }
  function gameModeSummary(id) {
    const entry = DOMAIN.gameModes[id] || DOMAIN.gameModes.classic;
    return (entry[currentLang] || entry.en).summary;
  }
  function gameModeSpecs(id) {
    const entry = DOMAIN.gameModes[id] || DOMAIN.gameModes.classic;
    return (entry[currentLang] || entry.en).specs || [];
  }
  function worldSizeLabel(id) {
    return (DOMAIN.worldSizes[id]?.[currentLang] || DOMAIN.worldSizes[id]?.en || [id, ''])[0];
  }
  function worldSizeDesc(id) {
    return (DOMAIN.worldSizes[id]?.[currentLang] || DOMAIN.worldSizes[id]?.en || [id, ''])[1];
  }
  function difficultyLabel(id) {
    return (DOMAIN.difficulties[id]?.[currentLang] || DOMAIN.difficulties[id]?.en || [id, ''])[0];
  }
  function difficultyDesc(id) {
    return (DOMAIN.difficulties[id]?.[currentLang] || DOMAIN.difficulties[id]?.en || [id, ''])[1];
  }
  function mapTypeLabel(id) {
    return (DOMAIN.mapTypes[id]?.[currentLang] || DOMAIN.mapTypes[id]?.en || [id, ''])[0];
  }
  function mapTypeDesc(id) {
    return (DOMAIN.mapTypes[id]?.[currentLang] || DOMAIN.mapTypes[id]?.en || [id, ''])[1];
  }
  function colorName(id) {
    return DOMAIN.colors[id]?.[currentLang] || DOMAIN.colors[id]?.en || id;
  }
  function societyName(id) {
    if (id === 'random') return t('random');
    return (DOMAIN.societies[id]?.[currentLang] || DOMAIN.societies[id]?.en || [id, '', ''])[0];
  }
  function societyRegion(id) {
    return (DOMAIN.societies[id]?.[currentLang] || DOMAIN.societies[id]?.en || ['', '', ''])[1];
  }
  function societyPerk(id) {
    return (DOMAIN.societies[id]?.[currentLang] || DOMAIN.societies[id]?.en || ['', '', ''])[2];
  }
  function buildingName(id) {
    return (DOMAIN.buildings[id]?.[currentLang] || DOMAIN.buildings[id]?.en || [id, ''])[0];
  }
  function buildingSummary(id, socId) {
    if (id === 'hut' && socId === 'india') {
      return currentLang === 'zh'
        ? '+7 人口上限（最高 170）'
        : currentLang === 'es'
        ? '+7 Población máx. (límite 170)'
        : '+7 Max Population (cap 170)';
    }
    if (id === 'farm' && socId === 'china') {
      return currentLang === 'zh'
        ? '10 食物 / 20秒（中国 2× 加成）'
        : currentLang === 'es'
        ? '10 Comida / 20s (bono 2× China)'
        : '10 Food / 20s (2× China bonus)';
    }
    if (id === 'mine' && socId === 'china') {
      return currentLang === 'zh'
        ? '2 铁矿 / 秒（中国 2× 加成）'
        : currentLang === 'es'
        ? '2 Hierro / s (bono 2× China)'
        : '2 Iron / sec (2× China bonus)';
    }
    if (id === 'archery_academy' && socId === 'mongolia') {
      return currentLang === 'zh'
        ? '训练高速蒙古骑射手（15 铁）'
        : currentLang === 'es'
        ? 'Arqueros Montados (rápidos · 15 Hierro)'
        : 'Mounted Archers (fast · 15 Iron)';
    }
    if (id === 'horse_field' && socId === 'france') {
      return currentLang === 'zh'
        ? '训练骑兵与法兰西重甲骑士'
        : currentLang === 'es'
        ? 'Caballería y Caballeros Blindados'
        : 'Cavalry & Armored Knights';
    }
    if (id === 'horse_field' && socId === 'mongolia') {
      return currentLang === 'zh'
        ? '训练骑兵（维护费 -5 铁/分钟）'
        : currentLang === 'es'
        ? 'Caballería (-5 Hierro/min mant.)'
        : 'Cavalry (-5 Iron/min upkeep)';
    }
    return (DOMAIN.buildings[id]?.[currentLang] || DOMAIN.buildings[id]?.en || [id, ''])[1];
  }
  function unitName(id, isMountedArcher = false) {
    const key = id === 'archer' && isMountedArcher ? 'mounted_archer' : id;
    return (DOMAIN.units[key]?.[currentLang] || DOMAIN.units[key]?.en || [id, ''])[0];
  }
  function unitCounterNote(id) {
    return (DOMAIN.units[id]?.[currentLang] || DOMAIN.units[id]?.en || ['', ''])[1];
  }
  function costText(woodCost, ironCost) {
    const w = `${woodCost} ${t('res_wood')}`;
    if (ironCost && ironCost > 0) return `${w} · ${ironCost} ${t('res_iron')}`;
    return w;
  }
  function terrainLabel(enLabel) {
    if (currentLang === 'en') return enLabel;
    return DOMAIN.terrain[enLabel]?.[currentLang] || enLabel;
  }
  function terrainDetail(enDetail, rangeBonus) {
    if (currentLang === 'en') return enDetail;
    if (rangeBonus && rangeBonus > 0 && enDetail.startsWith('Slower movement')) {
      return currentLang === 'zh'
        ? `上坡减速 · +${rangeBonus} 射程加成`
        : `Movimiento lento · +${rangeBonus} alcance`;
    }
    return DOMAIN.terrainDetail[enDetail]?.[currentLang] || enDetail;
  }

  // Localized Codex / Rules & Perks detailed content
  function getClanDetailedPerks(id) {
    const PERKS = {
      en: {
        china: [
          '<strong>2× Farm Food:</strong> Each Farm produces <strong>10 Food / 20s</strong> (30 Food / min) instead of 5 Food / 20s.',
          '<strong>2× Mine Iron:</strong> Each Mine generates <strong>2 Iron / sec</strong> instead of 1 (120 Iron / min per miner).',
        ],
        france: [
          '<strong>Special Unit — Armored Knight:</strong> Trained at any <strong>Horse Field</strong> (villager popup offers both <em>Train Cavalry</em> and <em>Train Knight</em>).',
          '<strong>Stats:</strong> <strong>250 HP</strong>, <strong>12 Dmg</strong>, speed between Melee &amp; Cavalry, <strong>2 Pop</strong>, <strong>20s</strong> train, <strong>20 Iron · 20 Gold</strong>, <strong>25 Iron/min</strong> upkeep.',
        ],
        england: [
          '<strong>Water Mobility:</strong> English villagers and military troops suffer <strong>no movement slowdown</strong> when crossing rivers, swamps, or marshes.',
        ],
        india: [
          '<strong>Larger Huts:</strong> Each Hut supports <strong>+7 Population</strong> instead of +5.',
          '<strong>Higher Max Cap:</strong> Total population cap is <strong>170</strong> instead of 150.',
        ],
        egypt: [
          '<strong>Undead Mummy Mode:</strong> Slain Egyptian military troops turn into <strong>Undead Mummies</strong> and keep fighting for an extra <strong>2 seconds</strong> before falling.',
        ],
        rome: [
          '<strong>Special Building — Cart Grounds:</strong> Costs <strong>200 Wood · 50 Iron</strong> (600 HP, 4 tiles, 1 villager at a time).',
          '<strong>Special Unit — Chariot:</strong> Two horses pulling a war chariot. <strong>300 HP</strong>, <strong>12.5 Dmg</strong>, faster than Cavalry, <strong>+6 bonus dmg vs Melee</strong> (+2.5 vs Villagers), <strong>3 Pop</strong>, <strong>30s</strong> train, <strong>40 Iron/min</strong> upkeep.',
        ],
        greece: [
          '<strong>Special Building — Agoge:</strong> Costs <strong>200 Wood · 50 Iron</strong> (600 HP, 4 tiles, 1 villager at a time).',
          '<strong>Special Unit — Spartan:</strong> <strong>200 HP</strong>, <strong>11 Dmg</strong> (+2.5 vs Archers), <strong>2 Pop</strong>, <strong>30s</strong> train, <strong>20 Iron/min</strong> upkeep.',
          '<strong>Phalanx Bonus:</strong> Having <strong>8+ Spartans</strong> alive grants every Spartan <strong>+50 HP</strong> (<strong>250 HP</strong> total).',
        ],
        mali: [
          '<strong>Special Building — Elephant Training:</strong> Costs <strong>200 Wood · 50 Iron</strong> (600 HP, 4 tiles).',
          '<strong>Special Unit — Elephant Rider:</strong> Very slow juggernaut with <strong>400 HP</strong> &amp; <strong>20 Dmg</strong> (+2.5 vs Melee/Villagers), <strong>5 Pop</strong>, <strong>40s</strong> train, <strong>50 Iron/min</strong> upkeep.',
        ],
        mongolia: [
          '<strong>No Melee Infantry:</strong> Cannot build <strong>Training Grounds</strong> or train Melee troops.',
          '<strong>Mounted Archers:</strong> Archers ride horses (speed 5.0 vs 4.1).',
          '<strong>Cheaper Cavalry Upkeep:</strong> Cavalry costs <strong>5 Iron/min</strong> instead of 10.',
        ],
        persia: [
          '<strong>Special Building — Mosque:</strong> Costs <strong>200 Wood · 50 Iron</strong> (600 HP, 4 tiles).',
          '<strong>Special Unit — Priest:</strong> <strong>50 HP</strong>, <strong>0.5 Dmg</strong>, <strong>4.0</strong> range, <strong>1 Pop</strong>, <strong>60s</strong> train, <strong>30 Iron/min</strong> upkeep.',
          '<strong>Conversion:</strong> Any enemy troop damaged by a Persian Priest that dies within <strong>30s</strong> converts to Persia (if pop is not capped).',
        ],
      },
      zh: {
        china: [
          '<strong>双倍农田产粮：</strong>每座农田每 20 秒产出 <strong>10 食物</strong>（每分钟 30 食物），为常规文明的 2 倍。',
          '<strong>双倍矿场产铁：</strong>每座矿场每秒产出 <strong>2 铁矿</strong>（每分钟 120 铁），经济爆发极强。',
        ],
        france: [
          '<strong>特色兵种 — 重甲骑士：</strong>在<strong>马场</strong>训练（村民面板可同时选择训练骑兵或重甲骑士）。',
          '<strong>属性：</strong><strong>250 生命</strong>、<strong>12 攻击</strong>、移速介于步兵与骑兵之间，占 <strong>2 人口</strong>，训练 <strong>20 秒</strong>、<strong>20 铁 · 20 金</strong>，维护费 <strong>25 铁/分钟</strong>（额外 +15）。',
        ],
        england: [
          '<strong>水上机动：</strong>英格兰所有村民与军队在穿越河流、沼泽水域和湿地时<strong>完全不受减速影响</strong>。',
        ],
        india: [
          '<strong>大型小屋：</strong>每座小屋提供 <strong>+7 人口上限</strong>（常规为 +5）。',
          '<strong>更高人口天花板：</strong>总人口上限高达 <strong>170</strong>（常规为 150）。',
        ],
        egypt: [
          '<strong>亡灵木乃伊模式：</strong>任何埃及军事单位阵亡时不会立刻倒下，而是化为<strong>亡灵木乃伊</strong>继续战斗 <strong>2 秒</strong>。',
        ],
        rome: [
          '<strong>专属建筑 — 战车场：</strong>造价 <strong>200 木 · 50 铁</strong>（600 生命，占 4 格，每次训练 1 人）。',
          '<strong>特色兵种 — 罗马战车：</strong>双马牵引重型战车，<strong>300 生命</strong>、<strong>12.5 攻击</strong>、速度快于骑兵，对近战额外 <strong>+6 伤害</strong>（对村民 +2.5），占 <strong>3 人口</strong>，训练 <strong>30 秒</strong>，维护费 <strong>40 铁/分钟</strong>。',
        ],
        greece: [
          '<strong>专属建筑 — 斯巴达演武场：</strong>造价 <strong>200 木 · 50 铁</strong>（600 生命，占 4 格）。',
          '<strong>特色兵种 — 斯巴达战士：</strong>基础 <strong>200 生命</strong>、<strong>11 攻击</strong>（对弓手 +2.5），占 <strong>2 人口</strong>，训练 <strong>30 秒</strong>，维护费 <strong>20 铁/分钟</strong>。',
          '<strong>方阵加成：</strong>同时存活 <strong>8 名及以上</strong>斯巴达时，所有斯巴达获得 <strong>+50 生命</strong>（总计 <strong>250 生命</strong>）。',
        ],
        mali: [
          '<strong>专属建筑 — 象训场：</strong>造价 <strong>200 木 · 50 铁</strong>（600 生命，占 4 格）。',
          '<strong>特色兵种 — 战象骑手：</strong>移动缓慢但拥有<strong>双倍骑兵血量与攻击</strong>（<strong>400 生命</strong>、<strong>20 攻击</strong>，对近战/村民 +2.5），占 <strong>5 人口</strong>，训练 <strong>40 秒</strong>，维护费 <strong>50 铁/分钟</strong>。',
        ],
        mongolia: [
          '<strong>无近战步兵：</strong>无法建造<strong>训练场</strong>或训练普通近战兵。',
          '<strong>蒙古骑射手：</strong>所有弓箭手均为骑马弓手，移速大幅提升（5.0 对比 4.1）。',
          '<strong>骑兵维护减免：</strong>每名骑兵维护费减少 5 铁（仅需 <strong>5 铁/分钟</strong>）。',
        ],
        persia: [
          '<strong>专属建筑 — 清真寺：</strong>造价 <strong>200 木 · 50 铁</strong>（600 生命，占 4 格）。',
          '<strong>特色兵种 — 波斯牧师：</strong><strong>50 生命</strong>、<strong>0.5 攻击</strong>、<strong>4.0 射程</strong>、占 <strong>1 人口</strong>，训练 <strong>60 秒</strong>，维护费 <strong>30 铁/分钟</strong>。',
          '<strong>战阵转化：</strong>被波斯牧师攻击过的敌方士兵若在 <strong>30 秒内阵亡</strong>，只要人口未达上限将立即转化为波斯己方部队。',
        ],
      },
      es: {
        china: [
          '<strong>2× Comida en Granjas:</strong> Cada Granja produce <strong>10 Comida / 20s</strong> en lugar de 5.',
          '<strong>2× Hierro en Minas:</strong> Cada Mina genera <strong>2 Hierro / s</strong> en lugar de 1.',
        ],
        france: [
          '<strong>Unidad Única — Caballero Blindado:</strong> Entrenado en el <strong>Establo</strong> (junto con Caballería).',
          '<strong>Estadísticas:</strong> <strong>250 HP</strong>, <strong>12 Daño</strong>, <strong>2 Pob.</strong>, <strong>20s</strong> entrenamiento, <strong>20 Hierro</strong>, <strong>25 Hierro/min</strong> mantenimiento.',
        ],
        england: [
          '<strong>Movilidad Acuática:</strong> Los aldeanos y tropas inglesas <strong>no sufren ralentización</strong> en ríos, pantanos ni ciénagas.',
        ],
        india: [
          '<strong>Cabañas Amplias:</strong> Cada Cabaña otorga <strong>+7 Población</strong> en vez de +5.',
          '<strong>Mayor Límite:</strong> Límite máximo de población de <strong>170</strong> en lugar de 150.',
        ],
        egypt: [
          '<strong>Modo Momia No-Muerta:</strong> Al morir en combate, cada tropa egipcia se transforma en <strong>Momia</strong> y sigue luchando <strong>2 segundos</strong> extra.',
        ],
        rome: [
          '<strong>Edificio Único — Taller de Carros:</strong> Cuesta <strong>200 Madera · 50 Hierro</strong> (600 HP, 4 casillas).',
          '<strong>Unidad Única — Carro Romano:</strong> <strong>300 HP</strong>, <strong>12.5 Daño</strong>, más rápido que la Caballería, <strong>+6 daño vs Infantería</strong> (+2.5 vs Aldeanos), <strong>3 Pob.</strong>, <strong>30s</strong>, <strong>40 Hierro/min</strong>.',
        ],
        greece: [
          '<strong>Edificio Único — Agogé:</strong> Cuesta <strong>200 Madera · 50 Hierro</strong> (600 HP, 4 casillas).',
          '<strong>Unidad Única — Espartano:</strong> <strong>200 HP</strong>, <strong>11 Daño</strong> (+2.5 vs Arqueros), <strong>2 Pob.</strong>, <strong>30s</strong>, <strong>20 Hierro/min</strong>.',
          '<strong>Bono de Falange:</strong> Con <strong>8 o más Espartanos</strong> vivos, todos ganan <strong>+50 HP</strong> (<strong>250 HP</strong>).',
        ],
        mali: [
          '<strong>Edificio Único — Campo de Elefantes:</strong> Cuesta <strong>200 Madera · 50 Hierro</strong> (600 HP, 4 casillas).',
          '<strong>Unidad Única — Jinete de Elefante:</strong> Muy lento pero con <strong>400 HP</strong> y <strong>20 Daño</strong> (+2.5 vs Infantería), <strong>5 Pob.</strong>, <strong>40s</strong>, <strong>50 Hierro/min</strong>.',
        ],
        mongolia: [
          '<strong>Sin Infantería:</strong> No puede construir <strong>Cuartel</strong> ni entrenar Infantería.',
          '<strong>Arqueros Montados:</strong> Sus arqueros cabalgan a gran velocidad (5.0 vs 4.1).',
          '<strong>Caballería Económica:</strong> Cada unidad de Caballería cuesta <strong>5 Hierro/min</strong> en vez de 10.',
        ],
        persia: [
          '<strong>Edificio Único — Mezquita:</strong> Cuesta <strong>200 Madera · 50 Hierro</strong> (600 HP, 4 casillas).',
          '<strong>Unidad Única — Sacerdote:</strong> <strong>50 HP</strong>, <strong>0.5 Daño</strong>, alcance <strong>4.0</strong>, <strong>1 Pob.</strong>, <strong>60s</strong>, <strong>30 Hierro/min</strong>.',
          '<strong>Conversión:</strong> Toda tropa enemiga dañada por un Sacerdote que muera en los siguientes <strong>30s</strong> se une a Persia (si hay población disponible).',
        ],
      },
    };
    return (PERKS[currentLang] || PERKS.en)[id] || [];
  }

  function getRulesHtml(tabId, SOCIETIES, BUILDINGS, UNIT_TYPES, escapeHtml) {
    if (tabId === 'gameplay') {
      if (currentLang === 'zh') {
        return `
          <div class="rules-intro-banner">
            <strong>胜利目标：</strong>从 1 座基地与 2 名村民白手起家，采集木材、食物、铁矿与<strong>金子</strong>，训练常规与高级特色军队，<strong>全歼所有敌方人口</strong>或<strong>摧毁所有敌方基地</strong>即可获胜。
          </div>
          <div class="rules-grid">
            <section class="rules-card">
              <h3>初始配置与资源采集（含金矿系统）</h3>
              <ul class="rules-list">
                <li><strong>开局模式（经典 / 死斗）：</strong><strong>经典模式</strong>开局拥有 <strong>1 基地</strong>、<strong>2 村民</strong>（45 生命）、<strong>50 食物</strong>（2/5 人口）；<strong>死斗模式</strong>每名玩家与 AI 开局即获 <strong>1 基地 + 10 小屋</strong>（55 人口上限，印度 75）、<strong>10 村民</strong>、<strong>1000 木材</strong>、<strong>2000 铁矿</strong>、<strong>1000 食物</strong>、<strong>500 金子</strong>！</li>
                <li><strong>出生资源保障：</strong>每个出生点附近均保证生成<strong>树林群</strong>（10 棵一组）、<strong>浆果丛</strong>以及 <strong>1 座 4 格小金山</strong>。</li>
                <li><strong>木材与食物：</strong>每棵树产 <strong>+5 木材</strong>，每丛浆果产 <strong>+5 食物</strong>（耗时 3 秒）。地图定期再生树群，确保资源不断档。</li>
                <li><strong>金矿与矿工：</strong>建造<strong>金矿场</strong>（<strong>50 木材</strong>）可将村民训练为<strong>矿工</strong>（<strong>10 秒</strong>）。矿工专门前往地图上的 <strong>4 格小金山</strong>（每座储量 <strong>500 金子</strong>）挖金，每次开采 <strong>+5 金子</strong>并运回基地或金矿场；<strong>每采完一座小金山，地图会自动刷新一座新的 500 金小金山</strong>！</li>
                <li><strong>高级特种兵用金规则：</strong>除<strong>村民、矿工、近战兵（步兵）、弓箭手</strong>外，<strong>所有高级与文明特色兵种</strong>（骑兵、重甲骑士、罗马战车、斯巴达、战象、波斯牧师）均额外需要 <strong>20 金子</strong>作为基础训练费用！</li>
              </ul>
            </section>
            <section class="rules-card">
              <h3>每分钟消耗、饥荒与胜负</h3>
              <ul class="rules-list">
                <li><strong>食物消耗（60秒）：</strong>每分钟扣除等同于<strong>当前人口数</strong>的食物；若扣除前食物不足，将立刻触发饥荒并<strong>损失一半人口</strong>（小屋上限不变）。</li>
                <li><strong>军费维护（60秒）：</strong>每名士兵每分钟消耗铁矿（常规 <strong>10 铁/分钟</strong>，详见兵种页）；铁矿不足时未支付的士兵将解散。</li>
                <li><strong>基地被毁：</strong>可花费 <strong>1000 木材</strong>重建基地，但无基地期间无法训练新村民。</li>
                <li><strong>组队模式与队友送资源：</strong>开启组队模式后，同队盟友互不攻击、共享迷雾视野，且可点击左侧<strong>「送资源」</strong>按钮直接免税赠送木材、铁矿、金子或食物给同队队友；摧毁全部敌方队伍基地或消灭全部敌队即可共同获胜。</li>
              </ul>
            </section>
            <section class="rules-card">
              <h3>单位、建筑与视角控制</h3>
              <ul class="rules-list">
                <li><strong>村民操作：</strong>左键点击村民会暂停其行动并打开菜单（前往、砍树、采浆果、农田/矿场、训练兵种、停止），点击空地自动恢复。</li>
                <li><strong>军队双行军模式：</strong><strong>前往（Go）</strong>会行军至目标点并自动攻击沿途 5 格内的一切敌方军队、村民与建筑；<strong>强攻目标点（Attack）</strong>会在抵达前无视途中一切敌人。</li>
                <li><strong>建造建筑：</strong>点击左侧<strong>建造</strong>（或按 <span class="rules-kbd">B</span>）选建筑，按住 <span class="rules-kbd">Shift</span> 可连续建造。点击任意建筑可查看类型与血量（点击基地可训练村民）。</li>
                <li><strong>视角与小地图：</strong>左键拖动平移地图，滚轮缩放（最远缩至出生视野）；点击/拖动右上角小地图可瞬移视角，随时开关战争迷雾。</li>
              </ul>
            </section>
            <section class="rules-card">
              <h3>编队系统（1–10 队）与快捷键</h3>
              <ul class="rules-list">
                <li><strong>右键框选：</strong>按住<strong>鼠标右键拖动</strong>最多可框选 <strong>10 个单位</strong>（军队或村民）。</li>
                <li><strong>保存编队：</strong>按键盘 <span class="rules-kbd">1</span>–<span class="rules-kbd">9</span> 或 <span class="rules-kbd">0</span>（第 10 队）即可编队保存。</li>
                <li><strong>召回与解散：</strong>随时按对应数字键一键召回，右键地图整队协同移动；在底部编队面板点击<strong>解散编队</strong>即可解除编号。</li>
              </ul>
            </section>
          </div>
        `;
      }
      if (currentLang === 'es') {
        return `
          <div class="rules-intro-banner">
            <strong>Objetivo:</strong> Construye tu imperio desde 1 Base y 2 Aldeanos, reúne Madera, Comida, Hierro y <strong>Oro</strong>, entrena ejércitos y <strong>elimina toda la población rival</strong> o <strong>destruye todas sus Bases</strong> para ganar.
          </div>
          <div class="rules-grid">
            <section class="rules-card">
              <h3>Inicio, Recursos y Minería de Oro</h3>
              <ul class="rules-list">
                <li><strong>Modos de Juego (Clásico / Deathmatch):</strong> En <strong>Clásico</strong> empiezas con <strong>1 Base</strong>, <strong>2 Aldeanos</strong> y <strong>50 Comida</strong> (2/5 Pob.). En <strong>Deathmatch</strong> cada jugador e IA inicia con <strong>1 Base + 10 Cabañas</strong> (55 Pob., India 75), <strong>10 Aldeanos</strong>, <strong>1000 Madera</strong>, <strong>2000 Hierro</strong>, <strong>1000 Comida</strong> y <strong>500 Oro</strong>.</li>
                <li><strong>Madera y Comida:</strong> Cada árbol da <strong>+5 Madera</strong> y cada arbusto da <strong>+5 Comida</strong> (3s). Los árboles se regeneran en grupos de 10.</li>
                <li><strong>Oro y Mineros:</strong> Construye una <strong>Mina de Oro</strong> (<strong>50 Madera</strong>) para entrenar <strong>Mineros</strong> (<strong>10s</strong>). Los Mineros extraen <strong>+5 Oro</strong> por viaje de las <strong>Montañas de Oro de 4 casillas</strong> (<strong>500 Oro</strong> cada una); <strong>al agotarse una, aparece una nueva automáticamente</strong>.</li>
                <li><strong>Tropas Avanzadas (20 Oro):</strong> Todas las tropas salvo Aldeano, Minero, Infantería y Arquero requieren <strong>20 Oro</strong> base además de su costo en Hierro.</li>
              </ul>
            </section>
            <section class="rules-card">
              <h3>Mantenimiento, Hambruna y Victoria</h3>
              <ul class="rules-list">
                <li><strong>Comida (60s):</strong> Cada minuto se resta 1 Comida por habitante. Si no alcanza antes de restar, <strong>pierdes la mitad de tu población</strong>.</li>
                <li><strong>Hierro (60s):</strong> Cada tropa consume Hierro/min (<strong>10 Hierro/min</strong> estándar). Las tropas impagas se disuelven.</li>
                <li><strong>Modo Equipos:</strong> Los aliados nunca se atacan entre sí, comparten visión de niebla y ganan juntos al destruir todas las Bases enemigas.</li>
              </ul>
            </section>
            <section class="rules-card">
              <h3>Controles y Órdenes</h3>
              <ul class="rules-list">
                <li><strong>Aldeanos:</strong> Clic izquierdo pausa al aldeano y abre sus tareas; clic fuera reanuda.</li>
                <li><strong>Dos Modos de Tropa:</strong> En <strong>Ir</strong> marchan y atacan cualquier enemigo visto (5 casillas); en <strong>Atacar</strong> ignoran todo hasta llegar al destino.</li>
                <li><strong>Construcción y Cámara:</strong> Pulsa <span class="rules-kbd">B</span> para abrir Construir (<span class="rules-kbd">Shift</span> para colocar varios). Arrastra para mover cámara y haz clic en el Minimapa para saltar.</li>
              </ul>
            </section>
            <section class="rules-card">
              <h3>Escuadrones (1–10)</h3>
              <ul class="rules-list">
                <li><strong>Selección por Caja:</strong> Mantén <strong>Clic Derecho y arrastra</strong> para seleccionar hasta <strong>10 unidades</strong>.</li>
                <li><strong>Guardar y Llamar:</strong> Pulsa <span class="rules-kbd">1</span>–<span class="rules-kbd">9</span> o <span class="rules-kbd">0</span> para guardar o llamar un escuadrón; pulsa <strong>Disolver</strong> en el panel inferior para deshacerlo.</li>
              </ul>
            </section>
          </div>
        `;
      }
      // English default
      return `
        <div class="rules-intro-banner">
          <strong>Objective:</strong> Build your empire from a single Base and 2 Villagers, gather Wood, Food, Iron, and <strong>Gold</strong>, train standard and elite armies, and <strong>eliminate every rival's population</strong> or <strong>destroy every rival Base</strong> to claim Victory.
        </div>
        <div class="rules-grid">
          <section class="rules-card">
            <h3>Starting Setup, Resources &amp; Gold Mining</h3>
            <ul class="rules-list">
              <li><strong>Game Modes (Classic &amp; Deathmatch):</strong> In <strong>Classic</strong>, every empire starts with <strong>1 Base</strong>, <strong>2 Villagers</strong> (45 HP), and <strong>50 Food</strong> (2/5 Pop). In <strong>Deathmatch</strong>, every player &amp; AI starts with <strong>1 Base + 10 Huts</strong> (55 Pop Cap, India 75), <strong>10 Villagers</strong>, <strong>1,000 Wood</strong>, <strong>2,000 Iron</strong>, <strong>1,000 Food</strong>, and <strong>500 Gold</strong>!</li>
              <li><strong>Wood &amp; Food:</strong> Each tree gives <strong>+5 Wood</strong> and each berry bush gives <strong>+5 Food</strong> (3s). Trees periodically regrow in groups of 10.</li>
              <li><strong>Gold Mountains &amp; Miners:</strong> Every map spawns multiple <strong>4-tile (2×2) Gold Mountains</strong> holding <strong>500 Gold</strong> each (1 guaranteed near every Base). Build a <strong>Gold Mine</strong> (<strong>50 Wood</strong>) to train <strong>Miners</strong> (<strong>10s</strong>) who mine <strong>+5 Gold per trip</strong> and carry it back to your Base or Gold Mine. <strong>Whenever a Gold Mountain is depleted, a new 500-Gold Mountain automatically spawns on the map!</strong></li>
              <li><strong>20-Gold Elite Troop Rule:</strong> All advanced &amp; special troops (every unit except Villagers, Miners, Melee Troops, and Archers — i.e., Cavalry, Knight, Chariot, Spartan, Elephant Rider, and Priest) require <strong>20 Gold</strong> in addition to their Iron training cost!</li>
            </ul>
          </section>
          <section class="rules-card">
            <h3>Upkeep, Starvation &amp; Victory</h3>
            <ul class="rules-list">
              <li><strong>60s Food Upkeep:</strong> Every minute, Food decreases by your <strong>current population</strong>. If you do not have enough Food <em>before subtracting</em>, you immediately <strong>lose half your population</strong>.</li>
              <li><strong>60s Iron Upkeep:</strong> Every military troop costs Iron per minute (<strong>10 Iron/min</strong> standard; unpaid troops disband).</li>
              <li><strong>Defeat &amp; Victory &amp; Allied Tribute:</strong> Lose if your entire population dies. Win by eliminating all rivals or destroying all rival Bases. In <strong>Team Mode</strong>, allies share vision, never attack each other, can send Wood/Iron/Gold/Food directly to teammates with 0% tax via the <strong>Tribute</strong> button, and win together.</li>
            </ul>
          </section>
          <section class="rules-card">
            <h3>Unit, Building &amp; Camera Controls</h3>
            <ul class="rules-list">
              <li><strong>Villagers:</strong> Left-click to pause and assign tasks (Go, Chop, Berries, Farm/Mine, Train, Stop). Click off to resume.</li>
              <li><strong>Troops (Two Modes):</strong> On <strong>Go</strong>, troops march and engage any enemy within 5 tiles. On <strong>Attack</strong>, troops ignore everything until reaching their destination.</li>
              <li><strong>Buildings &amp; Camera:</strong> Press <span class="rules-kbd">B</span> for Build (<span class="rules-kbd">Shift</span>+click to multi-place). Left-drag to pan, scroll to zoom, click top-right Minimap to jump POV.</li>
            </ul>
          </section>
          <section class="rules-card">
            <h3>Squads (1–10) &amp; Hotkeys</h3>
            <ul class="rules-list">
              <li><strong>Box Select &amp; Double-Click:</strong> Hold <strong>Right-Click &amp; Drag</strong> to box up to <strong>10 units</strong>, or <strong>Double-Click / Double-Tap</strong> an unsquaded unit to instantly group up to <strong>10 unsquaded units of the same type</strong> without stealing from existing squads.</li>
              <li><strong>Assign &amp; Recall:</strong> Press <span class="rules-kbd">1</span>–<span class="rules-kbd">9</span> or <span class="rules-kbd">0</span> (Squad 10) to save/recall, then move as 1 unit or click <strong>Disband</strong>.</li>
            </ul>
          </section>
        </div>
      `;
    }

    if (tabId === 'clans') {
      const banner =
        currentLang === 'zh'
          ? '<strong>文明特性独立生效：</strong>每位玩家与 AI 仅享有自身所选文明的特性、专属建筑与特色兵种。所有文明专属训练建筑均需 <strong>200 木材 · 50 铁矿</strong>，且每次限训练 <strong>1 名村民</strong>。'
          : currentLang === 'es'
          ? '<strong>Aislamiento de Civilización:</strong> Cada jugador e IA solo recibe las ventajas, edificios y unidades exclusivas de su propia civilización. Todos los edificios exclusivos cuestan <strong>200 Madera y 50 Hierro</strong>.'
          : '<strong>Strict Clan Isolation:</strong> Every human player and AI opponent only receives the perks, special buildings, and unique units of their own chosen clan/society. All society-exclusive buildings cost <strong>200 Wood &amp; 50 Iron</strong> and train <strong>1 villager at a time</strong>.';

      const cards = SOCIETIES.map((soc) => {
        const bullets = getClanDetailedPerks(soc.id)
          .map((item) => `<li>${item}</li>`)
          .join('');
        return `
          <article class="clan-perk-card" style="border-left-color: ${soc.accent};">
            <div class="clan-perk-emblem">${soc.emblem}</div>
            <div class="clan-perk-content">
              <div class="clan-perk-head">
                <span class="clan-perk-name">${escapeHtml(societyName(soc.id))}</span>
                <span class="clan-perk-region">${escapeHtml(societyRegion(soc.id))}</span>
              </div>
              <ul class="clan-perk-bullets">${bullets}</ul>
            </div>
          </article>
        `;
      }).join('');
      return `<div class="rules-intro-banner">${banner}</div><div class="clan-perks-grid">${cards}</div>`;
    }

    if (tabId === 'buildings') {
      const headers =
        currentLang === 'zh'
          ? ['建筑', '可用文明', '造价', '生命值', '占地', '功能与特性说明']
          : currentLang === 'es'
          ? ['Edificio', 'Disponibilidad', 'Costo', 'Salud', 'Tamaño', 'Función y Notas']
          : ['Building', 'Availability', 'Cost', 'HP', 'Size', 'Function & Society Notes'];
      const intro =
        currentLang === 'zh'
          ? '<strong>建筑规则：</strong>普通建筑占 <strong>4 格（2×2）</strong>且需 1 名村民耗时 10 秒建造；<strong>城墙</strong>仅占 <strong>1 格</strong>（5 木 · 5 铁 · 100 生命），<strong>1 秒自动建成无需村民</strong>，点击城墙后可连续建墙直至点击取消。每座农田/矿场或军事训练建筑同时仅允许 <strong>1 名村民</strong>工作或训练。'
          : currentLang === 'es'
          ? '<strong>Reglas de Edificios:</strong> Los edificios normales ocupan <strong>4 casillas (2×2)</strong> y requieren 1 aldeano (10s); los <strong>Muros</strong> ocupan <strong>1 casilla</strong> (5 Madera · 5 Hierro · 100 HP), se construyen solos en <strong>1s sin aldeano</strong> y permanecen activos para colocar en serie hasta pulsar Cancelar.'
          : '<strong>Building Rules:</strong> Standard buildings occupy <strong>4 tiles (2×2)</strong> and take 1 villager (10s); <strong>Walls</strong> cover <strong>1 tile</strong> (5 Wood · 5 Iron · 100 HP), self-build in <strong>1s with no villager</strong>, and stay in continuous wall-building mode until you click Cancel. Only <strong>1 villager</strong> can work a Farm/Mine or train at any military station at a time.';

      const rows = BUILDINGS.map((b) => {
        const cost = costText(b.woodCost, b.ironCost);
        const sz =
          b.id === 'base'
            ? t('size_base')
            : b.id === 'wall'
            ? currentLang === 'zh'
              ? '1 格 (1×1)'
              : currentLang === 'es'
              ? '1 casilla (1×1)'
              : '1 tile (1×1)'
            : t('size_4tiles');
        const ownerTag = b.societyId
          ? `<span class="rules-tag">${escapeHtml(t('clan_only', { name: societyName(b.societyId) }))}</span>`
          : b.id === 'training_grounds'
          ? `<span class="rules-tag">${escapeHtml(t('no_mongolia'))}</span>`
          : escapeHtml(t('all_clans'));
        return `
          <tr>
            <td><strong>${escapeHtml(buildingName(b.id))}</strong></td>
            <td>${ownerTag}</td>
            <td>${escapeHtml(cost)}</td>
            <td><strong>${b.maxHp}</strong></td>
            <td>${escapeHtml(sz)}</td>
            <td>${escapeHtml(buildingSummary(b.id, b.societyId || null))}</td>
          </tr>
        `;
      }).join('');

      return `
        <div class="rules-intro-banner">${intro}</div>
        <div class="rules-table-wrap">
          <table class="rules-table">
            <thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    }

    if (tabId === 'units') {
      const unitOrder = ['villager', 'miner', 'melee', 'archer', 'cavalry', 'knight', 'chariot', 'spartan', 'elephant_rider', 'priest'];
      const headers =
        currentLang === 'zh'
          ? ['兵种', '文明', '生命', '攻击', '射程', '人口', '训练成本', '每分钟维护', '克制与特性']
          : currentLang === 'es'
          ? ['Unidad', 'Clan', 'Salud', 'Daño', 'Alcance', 'Pob.', 'Entrenamiento', 'Mantenimiento', 'Especial / Contra']
          : ['Unit', 'Clan', 'HP', 'Dmg', 'Range', 'Pop', 'Training', 'Upkeep', 'Special / Counter'];
      const goldBanner =
        currentLang === 'zh'
          ? '<strong>金子训练规则：</strong>矿工在<strong>金矿场</strong>训练（10秒，免费，前往小金山每次挖 5 金）。除村民、矿工、近战兵与弓箭手外，<strong>所有高级与特色兵种均需额外消耗 20 金子</strong>！'
          : currentLang === 'es'
          ? '<strong>Regla de Oro:</strong> Los Mineros se entrenan en la <strong>Mina de Oro</strong> (10s, +5 Oro/viaje). Todas las tropas avanzadas (salvo Aldeano, Minero, Infantería y Arquero) requieren <strong>20 Oro</strong> base.'
          : '<strong>Gold Training Rule:</strong> Miners train at a <strong>Gold Mine</strong> (10s, mine +5 Gold/trip from 500-Gold Mountains). Every advanced/special troop (all units except Villager, Miner, Melee, and Archer) requires <strong>20 Gold</strong> in addition to Iron.';

      const counters =
        currentLang === 'zh'
          ? [
              ['骑兵克制近战', '骑兵、重甲骑士、战象对近战和村民造成 <strong>+2.5 额外伤害</strong>；罗马<strong>战车</strong>对近战高达 <strong>+6 伤害</strong>！'],
              ['弓手克制骑乘', '弓箭手在 <strong>3.0+ 格</strong>外对骑兵、骑士、战车、战象造成 <strong>+2.5 额外伤害</strong>（站高地更远）。'],
              ['近战克制弓手', '近战兵与希腊斯巴达近身后对弓箭手造成 <strong>+2.5 额外伤害</strong>。'],
            ]
          : currentLang === 'es'
          ? [
              ['Caballería vence a Infantería', 'Caballería, Caballeros y Elefantes infligen <strong>+2.5 daño</strong> vs Infantería/Aldeanos; los <strong>Carros</strong> infligen <strong>+6</strong>.'],
              ['Arqueros vencen a Montados', 'Arqueros infligen <strong>+2.5 daño</strong> contra Caballería, Caballeros, Carros y Elefantes desde <strong>3.0+ casillas</strong>.'],
              ['Infantería vence a Arqueros', 'Infantería y Espartanos infligen <strong>+2.5 daño</strong> extra contra Arqueros cuerpo a cuerpo.'],
            ]
          : [
              ['Cavalry Counters Melee', 'Cavalry, Knights, and Elephants deal <strong>+2.5 bonus dmg</strong> to Melee &amp; Villagers. Roman <strong>Chariots</strong> deal <strong>+6 bonus dmg</strong> to Melee!'],
              ['Archers Counter Mounted', 'Archers deal <strong>+2.5 bonus dmg</strong> to Cavalry, Knights, Chariots, and Elephant Riders from <strong>3.0+ tiles</strong> away.'],
              ['Melee Counters Archers', 'Melee Troops and Greek Spartans deal <strong>+2.5 bonus dmg</strong> to Archers once they close the distance.'],
            ];

      const rows = unitOrder
        .map((id) => UNIT_TYPES[id])
        .filter(Boolean)
        .map((u) => {
          const clanCell = u.societyId
            ? `<span class="rules-tag">${escapeHtml(t('clan_only', { name: societyName(u.societyId) }))}</span>`
            : u.id === 'melee'
            ? `<span class="rules-tag">${escapeHtml(t('no_mongolia'))}</span>`
            : escapeHtml(t('all_clans'));
          const trainCell =
            u.id === 'villager'
              ? `${buildingName('base')} · 5s`
              : u.id === 'miner'
              ? `${buildingName('gold_mine')} · ${u.trainTime}s`
              : u.goldCost > 0
              ? `${u.ironCost} ${t('res_iron')} · ${u.goldCost} ${t('res_gold')} · ${u.trainTime}s`
              : `${u.ironCost} ${t('res_iron')} · ${u.trainTime}s`;
          const upkeepCell = u.ironUpkeep > 0 ? `${u.ironUpkeep} ${t('res_iron')}/min` : '—';
          const hpCell = u.id === 'spartan' ? '200 (250)' : String(u.maxHp);
          const note = unitCounterNote(u.id) || '—';
          return `
            <tr>
              <td><strong>${escapeHtml(unitName(u.id))}</strong></td>
              <td>${clanCell}</td>
              <td><strong>${hpCell}</strong></td>
              <td>${u.attack}</td>
              <td>${u.range > 0 ? u.range.toFixed(1) : '—'}</td>
              <td>${u.popCost}</td>
              <td>${escapeHtml(trainCell)}</td>
              <td>${escapeHtml(upkeepCell)}</td>
              <td>${escapeHtml(note)}</td>
            </tr>
          `;
        })
        .join('');

      return `
        <div class="rules-intro-banner">${goldBanner}</div>
        <div class="counter-strip">
          ${counters.map(([title, body]) => `<div class="counter-box"><strong>${title}</strong>${body}</div>`).join('')}
        </div>
        <div class="rules-table-wrap">
          <table class="rules-table">
            <thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      `;
    }

    // World tab
    if (currentLang === 'zh') {
      return `
        <div class="rules-grid">
          <section class="rules-card">
            <h3>地图规模与海拔机制</h3>
            <ul class="rules-list">
              <li><strong>三种尺寸：</strong><strong>小型</strong>（240×240）、<strong>中型</strong>（336×336）、<strong>大型</strong>（440×440）。</li>
              <li><strong>海拔深浅：</strong>共 6 级海拔，<strong>颜色越深代表海拔越高</strong>，并配有立体高地阴影带。</li>
              <li><strong>上坡减速与高地射程：</strong>从低海拔走向高海拔会减速；弓手、牧师与箭塔在高地上可获得<strong>额外射程加成</strong>。</li>
              <li><strong>随机 4 格小金山（采完自动刷新）：</strong>每张地图随机生成多座占 <strong>4 格（2×2）</strong>的小金山（含每位玩家出生点附近保底 1 座 + 野外争夺金矿），每座储量 <strong>500 金子</strong>，专供矿工采集（小地图显示金色标记）。<strong>每当一座小金山开采完毕，地图空地上会自动刷新一座新的 500 金小金山。</strong></li>
            </ul>
          </section>
          <section class="rules-card">
            <h3>AI 难度与 10 人联机</h3>
            <ul class="rules-list">
              <li><strong>完整文明建设：</strong>AI 会独立建造基地、小屋、农田、矿场、箭塔及本文明专属建筑与特色兵种。</li>
              <li><strong>波次递增进攻：</strong>简单 AI 开局等待 <strong>3 分钟</strong>后再出兵，中等（2 分钟）与困难（75 秒）节奏更快，进攻波次从 3–4 人逐步壮大至 5–10+ 人。</li>
              <li><strong>多人联机：</strong>点击<strong>创建多人房间</strong>生成 6 位房间码，最多支持 <strong>10 人同局</strong>与组队模式。</li>
            </ul>
          </section>
          <section class="rules-card full-span">
            <h3>6 种地图类型</h3>
            <ul class="rules-list">
              <li><strong>平原：</strong>开阔草地与均衡树林，经典正面战场。</li>
              <li><strong>丘陵：</strong>分布中小圆形高地，攀登减速但赋予高地射程优势。</li>
              <li><strong>山脉：</strong>大型不可通行圆形高峰，形成天然关隘与隘口。</li>
              <li><strong>森林：</strong>密集林海覆盖全图，仅基地周边留有开阔空地。</li>
              <li><strong>河流：</strong>蜿蜒水系，涉水减速且有溺水风险（英格兰免疫减速）。</li>
              <li><strong>沼泽：</strong>密集湖泊、池塘与泥沼，极大拖慢部队机动。</li>
            </ul>
          </section>
        </div>
      `;
    }
    if (currentLang === 'es') {
      return `
        <div class="rules-grid">
          <section class="rules-card">
            <h3>Tamaños y Altitud</h3>
            <ul class="rules-list">
              <li><strong>Escalas:</strong> <strong>Pequeño</strong> (240×240), <strong>Mediano</strong> (336×336) y <strong>Grande</strong> (440×440).</li>
              <li><strong>Altitud:</strong> 6 niveles — <strong>cuanto más oscuro el tono, mayor la altitud</strong>.</li>
              <li><strong>Colinas:</strong> Subir ralentiza el paso, pero otorga <strong>alcance adicional</strong> a arqueros, sacerdotes y torres.</li>
              <li><strong>Montañas de Oro (4 casillas, regeneración):</strong> Cada mapa genera múltiples Montañas de Oro de <strong>4 casillas (2×2)</strong> con <strong>500 Oro</strong> cada una; al agotarse una, <strong>aparece otra nueva automáticamente</strong> en terreno libre.</li>
            </ul>
          </section>
          <section class="rules-card">
            <h3>Rivales IA y Multijugador (hasta 10)</h3>
            <ul class="rules-list">
              <li><strong>Simulación Completa:</strong> La IA construye su economía, defensas y unidades exclusivas de su civilización.</li>
              <li><strong>Oleadas Progresivas:</strong> La IA Fácil espera <strong>3 minutos</strong> antes de atacar; Media y Difícil escalan oleadas de 3–4 a 5–10+ tropas.</li>
              <li><strong>Salas con Código:</strong> Crea una sala de hasta <strong>10 jugadores</strong> con código de 6 caracteres y Modo Equipos.</li>
            </ul>
          </section>
          <section class="rules-card full-span">
            <h3>6 Tipos de Mapa</h3>
            <ul class="rules-list">
              <li><strong>Llanuras:</strong> Praderas abiertas equilibradas.</li>
              <li><strong>Colinas:</strong> Elevaciones circulares que premian la ventaja de altura.</li>
              <li><strong>Montaña:</strong> Picos infranqueables que crean cuellos de botella estratégicos.</li>
              <li><strong>Bosque:</strong> Arboleda densa con claros alrededor de cada Base.</li>
              <li><strong>Ríos:</strong> Cruces lentos con riesgo de ahogamiento (Inglaterra ignora la ralentización).</li>
              <li><strong>Pantanos:</strong> Abundantes lagos, charcas y ciénagas que frenan el avance.</li>
            </ul>
          </section>
        </div>
      `;
    }
    return `
      <div class="rules-grid">
        <section class="rules-card">
          <h3>World Sizes &amp; Altitude</h3>
          <ul class="rules-list">
            <li><strong>Map Scales:</strong> <strong>Small</strong> (240×240), <strong>Medium</strong> (336×336), and <strong>Big</strong> (440×440 tiles).</li>
            <li><strong>Elevation Shading:</strong> 6 altitude levels — <strong>darker shades mean higher elevation</strong>.</li>
            <li><strong>Uphill &amp; High Ground:</strong> Climbing slows movement while granting extra attack range to ranged units and Archer Towers.</li>
            <li><strong>4-Tile Gold Mountains (500 Gold, Auto-Respawn):</strong> Every map spawns multiple <strong>4-tile (2×2) Gold Mountains</strong> holding <strong>500 Gold</strong> each (1 guaranteed near every starting Base + contested deposits across the map, marked in gold on the Minimap). <strong>Whenever a Gold Mountain runs out, a fresh 500-Gold Mountain automatically spawns on open land.</strong></li>
          </ul>
        </section>
        <section class="rules-card">
          <h3>AI Opponents &amp; 10-Player Multiplayer</h3>
          <ul class="rules-list">
            <li><strong>Full Empire AI:</strong> AI empires develop full economies, defenses, and their own clan's unique units and buildings.</li>
            <li><strong>Escalating Waves:</strong> Easy AI waits <strong>3 minutes</strong> before attacking; Medium (2m) and Hard (75s) ramp faster from 3–4 troops up to 5–10+ waves.</li>
            <li><strong>Multiplayer Lobbies:</strong> Create a 6-character join code for up to <strong>10 simultaneous players</strong> with full Team Mode support.</li>
          </ul>
        </section>
        <section class="rules-card full-span">
          <h3>6 Map Types</h3>
          <ul class="rules-list">
            <li><strong>Plains:</strong> Open grasslands and balanced elevation.</li>
            <li><strong>Hills:</strong> Circular hills that slow climbing while granting range bonuses.</li>
            <li><strong>Mountain:</strong> Massive impassable peaks creating strategic chokepoints.</li>
            <li><strong>Forest:</strong> Dense woodland covering nearly the whole map with starting clearings.</li>
            <li><strong>Rivers:</strong> Waterways that slow crossing and risk drowning (England ignores water slowdown).</li>
            <li><strong>Swamps:</strong> Numerous lakes, ponds, and marshes that slow troop movement.</li>
          </ul>
        </section>
      </div>
    `;
  }

  // Localized Release Notes & Version History
  function getReleaseNotesHtml(escapeHtml) {
    const RELEASES = [
      {
        version: 'v3.6.0',
        date: '2026-12-13',
        latest: true,
        tag: { en: 'New Mode · Revolution', zh: '全新模式 · 革命模式', es: 'Nuevo Modo · Revolución' },
        title: {
          en: 'New Game Mode: Revolution (1 vs All Boss — 300 Pop Cap, ½ Build Time, N× Resources & +20 Troop HP)',
          zh: '全新游戏模式：革命模式（1 打多霸主战 — 300 人口上限、建造耗时减半、N 倍资源与部队 +20 生命）',
          es: 'Nuevo Modo de Juego: Revolución (Jefe 1 vs Todos — 300 Pob., ½ Construcción, N× Recursos y +20 HP)',
        },
        items: {
          en: [
            '<strong>Revolution 1-vs-All Game Mode</strong>: Added <strong>Revolution</strong> to the Game Mode picker (Singleplayer &amp; 10-Player Multiplayer). Click the <strong>👑 Boss / ⚔️ Rebel</strong> pill on any player or AI row in the roster to designate the one-man Boss team while all other players &amp; AI unite as allied Rebels.',
            '<strong>Boss Asymmetric Buffs</strong>: The designated Boss receives a <strong>300 Population Cap</strong>, <strong>½ build time</strong> on all buildings (5s standard, 0.5s walls, 2.5s relocations), <strong>N× resource gain</strong> scaled to the exact number of opponents (1v2 = 2×, 1v3 = 3×, 1v9 = 9× across Wood, Berries, Farms, Iron Mines &amp; Gold Mines), and <strong>+20 extra HP</strong> on all military troops.',
          ],
          zh: [
            '<strong>全新「革命模式」1 打多玩法</strong>：在游戏模式选择弹窗中新增<strong>革命模式</strong>（支持单人与 10 人多人联机）。在阵容列表任意点击玩家或 AI 的<strong>「👑 霸主 / ⚔️ 义军」</strong>按钮即可指定单人霸主，其余全部玩家与 AI 自动结盟共同讨伐。',
            '<strong>霸主专属非对称强化</strong>：指定霸主直接拥有 <strong>300 人口上限</strong>、所有建筑<strong>建造时间减半</strong>（常规 5 秒 / 城墙 0.5 秒 / 搬迁 2.5 秒）、全来源资源按对手数量<strong>倍增</strong>（1v2 双倍、1v3 三倍、1v9 九倍，覆盖伐木/采果/农田/铁矿/金矿），以及所有战斗兵种额外获得 <strong>+20 生命值</strong>！',
          ],
          es: [
            '<strong>Nuevo Modo Revolución (1 vs Todos)</strong>: Disponible en Un Jugador y Multijugador hasta 10 jugadores. Haz clic en <strong>👑 Jefe / ⚔️ Rebelde</strong> en la lista para elegir al Jefe solitario mientras todos los demás luchan aliados.',
            '<strong>Ventajas del Jefe</strong>: <strong>300 de Población</strong>, <strong>½ tiempo de construcción</strong> en todos los edificios, <strong>N× ganancia de recursos</strong> según el número de oponentes (1v2 = 2×, 1v3 = 3×) y <strong>+20 HP extra</strong> en todas las tropas militares.',
          ],
        },
      },
      {
        version: 'v3.5.1',
        date: '2026-12-13',
        latest: false,
        tag: { en: 'Wall Pathfinding Fix', zh: '城墙自动绕路优化', es: 'Rutas alrededor de Muros' },
        title: {
          en: 'Automatic A* Pathfinding Around Walls — Villagers & Troops Never Get Stuck',
          zh: '修复村民与军队卡墙问题：新增 8 向 A* 自动绕墙寻路与路径平滑',
          es: 'Búsqueda de Rutas A* Automática Alrededor de Muros para Aldeanos y Tropas',
        },
        items: {
          en: [
            '<strong>Smart 8-Directional A* Wall Pathfinding</strong>: Villagers, Miners, and all Military Troops now proactively detect walls ahead and automatically route around wall lines, corners, L/U fortifications, and through 1-tile gate gaps using zero-GC grid A* with strict no-corner-cutting and line-of-sight smoothing.',
            '<strong>Clean Perimeter &amp; Breach Handling</strong>: Cached waypoints auto-invalidate whenever walls are built or destroyed, workers never vibrate against sealed friendly walls, and enemy armies automatically breach completely closed enemy wall rings.',
          ],
          zh: [
            '<strong>智能 8 向 A* 自动绕墙寻路</strong>：村民、矿工与全体军事部队行进遇到城墙时会自动规划绕行路线，顺畅绕过长墙、拐角、L/U 型防线及 1 格城门通道，杜绝贴墙卡死或来回抖动。',
            '<strong>动态城墙刷新与破墙机制</strong>：城墙新建或被摧毁时自动刷新缓存路径；遇封闭己方围墙时在墙外平稳停步，遇封闭敌方围墙时自动集火攻破。',
          ],
          es: [
            '<strong>Rutas A* Automáticas Alrededor de Muros</strong>: Aldeanos, Mineros y todas las Tropas detectan muros al frente y rodean murallas, esquinas y puertas de 1 casilla con suavizado de línea de visión sin atascarse.',
            '<strong>Actualización Dinámica</strong>: Las rutas se recalibran al construir o destruir muros; las tropas atacan automáticamente recintos enemigos sellados.',
          ],
        },
      },
      {
        version: 'v3.5.0',
        date: '2026-12-13',
        latest: false,
        tag: { en: 'Stone Walls · Continuous Build', zh: '石砌城墙 · 连续建墙', es: 'Muros de Piedra · Modo Continuo' },
        title: {
          en: '1-Tile Stone Walls (1s Auto-Build, No Villager, 100 HP) & Persistent Continuous Wall-Building Mode',
          zh: '新增 1 格石砌城墙（1 秒自动建成 · 无需村民 · 100 生命值）与连续建墙模式',
          es: 'Muros de Piedra de 1 Casilla (1s Sin Aldeano · 100 HP) y Modo Continuo de Construcción',
        },
        items: {
          en: [
            '<strong>1-Tile Stone Walls (<code>5 Wood · 5 Iron · 100 HP</code>)</strong>: Available to all 10 civilizations with a sculpted 3D crenellated ashlar-stone wall model (full PBR stone masonry &amp; Sobel normal relief) and crisp 1×1 placement preview.',
            '<strong>1-Second Self-Construction (No Villager Required)</strong>: Walls automatically construct themselves over <code>1.0s</code> without pulling or requiring any villager, blocking movement and forcing enemy armies to breach them.',
            '<strong>Persistent Wall-Building Mode</strong>: Unlike other buildings that exit placement after each build, selecting <strong>Wall</strong> keeps wall-building mode active continuously so you can place an entire wall line tile by tile until you click <strong>Cancel</strong> (or press <code>Esc</code>).',
          ],
          zh: [
            '<strong>1 格石砌城墙（<code>5 木 · 5 铁 · 100 生命</code>）</strong>：全 10 文明通用，配备精雕 3D 雉堞灰浆石墙模型（完整 PBR 砖石纹理与法线凹凸）及精确 1×1 占格预览。',
            '<strong>1 秒自动建成（无需村民）</strong>：城墙放置后无需派遣村民，1 秒内自动拔地而起并拥有 100 生命值；可阻挡单位通行，迫使敌军先攻破城墙。',
            '<strong>连续建墙模式</strong>：区别于其他建筑每放一座就退出建造，选中<strong>城墙</strong>后将持续保持建造状态，可连续点击铺设整段防线，直到点击<strong>取消</strong>或按 <code>Esc</code> 才退出。',
          ],
          es: [
            '<strong>Muros de Piedra de 1 Casilla (<code>5 Madera · 5 Hierro · 100 HP</code>)</strong>: Disponibles para las 10 civilizaciones con modelo 3D almenado PBR y vista previa 1×1.',
            '<strong>Autoconstrucción en 1s (Sin Aldeano)</strong>: Los muros se levantan solos en <code>1.0s</code> sin ocupar aldeanos, bloquean el paso y obligan a los enemigos a derribarlos.',
            '<strong>Modo Continuo Persistente</strong>: Al elegir <strong>Muro</strong>, el modo de colocación permanece activo tras cada clic para construir murallas completas hasta pulsar <strong>Cancelar</strong> o <code>Esc</code>.',
          ],
        },
      },
      {
        version: 'v3.4.0',
        date: '2026-12-13',
        latest: false,
        tag: { en: 'Training Bars · 3D Preview · Flat Build', zh: '训练进度条 · 3D 预览 · 平地建造', es: 'Progreso · Vista Previa 3D · Altitud' },
        title: {
          en: 'Live Villager/Troop Training Progress Bars, Full 3D Building Placement Preview & Same-Altitude Building Rule',
          zh: '新增村民/兵种训练进度条、全 3D 建筑选址实体预览与同海拔平地建造规则',
          es: 'Barras de Entrenamiento en Vivo, Vista Previa 3D de Edificios y Regla de Misma Altitud',
        },
        items: {
          en: [
            '<strong>Villager &amp; Troop Training Progress Bars</strong>: Bases spawning villagers display a crisp gold progress bar (<code>Villager 64%</code> + queue count) and military buildings / Gold Mines training troops or Miners display a bright cyan progress bar (e.g., <code>Knight 48%</code>, <code>Melee 75%</code>) right above the building in both 3D and 2D modes.',
            '<strong>Full 3D Building Placement Preview</strong>: Fixed the 3D placement snap coordinates and upgraded the preview to render the exact translucent 3D model silhouette of the selected building + a crisp 2×2 / 4×4 tile footprint grid and live status tooltip (green when valid, red with exact reason when blocked).',
            '<strong>Same-Altitude Building Rule</strong>: Buildings can now only be placed on flat terrain where every tile in the building footprint shares the exact same elevation level (both human players and AI follow this rule cleanly).',
          ],
          zh: [
            '<strong>村民与兵种训练进度条</strong>：基地训练村民时上方实时显示金色进度条（含百分比与排队数量），兵营/马场/箭术学院/金矿场等训练士兵或矿工时上方实时显示亮青色进度条与兵种名称（3D 与 2D 模式全覆盖）。',
            '<strong>全 3D 建筑选址实体预览</strong>：修复了 3D 建造网格对齐问题，选址时实时显示该建筑的真实半透明 3D 模型轮廓、精确 2×2 / 4×4 占格边框及浮动提示条（绿色可建 / 红色标明不可建原因）。',
            '<strong>同海拔平地建造规则</strong>：所有建筑占地范围内的每一个格子必须处于同一海拔高度（斜坡或跨海拔无法建造，玩家与 AI 均统一遵守）。',
          ],
          es: [
            '<strong>Barras de Progreso de Entrenamiento</strong>: Muestra barras en vivo con nombre y porcentaje sobre Bases (aldeanos en dorado) y edificios militares/minas de oro (tropas en cian) en 3D y 2D.',
            '<strong>Vista Previa 3D Real del Edificio</strong>: Silueta 3D translúcida exacta del edificio elegido + cuadrícula 2×2 / 4×4 en el terreno y etiqueta de estado (verde válido / rojo bloqueado).',
            '<strong>Construcción a la Misma Altitud</strong>: Todas las casillas de un edificio deben compartir exactamente la misma elevación.',
          ],
        },
      },
      {
        version: 'v3.3.0',
        date: '2026-12-13',
        latest: false,
        tag: { en: 'Age of Empires PBR Textures', zh: '帝国时代 PBR 材质贴图', es: 'Texturas PBR Age of Empires' },
        title: {
          en: 'Procedural Age of Empires PBR Texture & Normal-Map Pipeline Across Terrain, Water, All 13 Buildings, 12 Units & Foliage',
          zh: '全场景帝国时代风格 PBR 材质与法线贴图系统：地形混合地表、水岸浪花、13 种建筑砖石瓦木、12 种兵种质感与松针树林',
          es: 'Sistema de Texturas PBR y Mapas de Normales estilo Age of Empires para Terreno, Agua, 13 Edificios, 12 Unidades y Bosques',
        },
        items: {
          en: [
            '<strong>Zero-Download Procedural PBR Texture &amp; Normal Atlases (<code>textures3d.js</code>)</strong>: Baked once at boot with mipmaps &amp; anisotropic filtering — zero external asset latency and 0 extra draw calls.',
            '<strong>Age of Empires Multi-Layer Terrain &amp; Water Foam</strong>: Replaced flat ground with sunlit meadow grass turf, earthy forest loam, stratified cliff rock with Sobel normal relief, wet riverbank sand, and animated water caustics &amp; shoreline foam.',
            '<strong>8-Surface Medieval Architecture &amp; Unit Atlas (Zero Texture Sliding)</strong>: Every building &amp; unit now renders dressed ashlar castle stone with dark mortar, oak timber planks &amp; iron studs, woven golden thatch, overlapping fish-scale roof shingles, veined classical marble, woven linen cloth, hammered steel/bronze armor, and fractured ore rock — locked to pre-animation object space so textures stay crisp while troops march and banners flutter.',
            '<strong>Textured Evergreen Pine Canopies</strong>: Added layered conifer bough &amp; needle detail to all 3D trees so forests blend organically with the medieval terrain.',
          ],
          zh: [
            '<strong>零外部下载程序化 PBR 纹理与法线图集（<code>textures3d.js</code>）</strong>：启动瞬间离线烘焙并开启 Mipmap 与各向异性过滤，不增加任何网络加载与额外 Draw Call。',
            '<strong>帝国时代多图层地表混合 &amp; 水岸浪花</strong>：以日光草坪、林地泥土、带 Sobel 法线凹凸的层理崖岩、河岸湿沙取代平涂地形，并加入水波焦散与岸边浪花。',
            '<strong>8 种中世纪建筑与兵种表面材质（骨骼动画零滑动）</strong>：全面覆盖城堡灰浆砌石、橡木板与铁钉、编织茅草屋顶、鱼鳞瓦片、古典纹理大理石、亚麻战旗布纹、锻打钢甲/青铜与矿石岩面，锁定在骨骼动画前的模型空间，行军挥砍与飘旗均不滑移。',
            '<strong>松针层次树林贴图</strong>：为全图 3D 针叶林注入松枝与针叶纹理细节，告别纯色几何锥体。',
          ],
          es: [
            '<strong>Atlas Procedural PBR y Normales (<code>textures3d.js</code>)</strong>: Texturas con mipmaps y filtrado anisotrópico generadas al iniciar con 0 draw calls adicionales.',
            '<strong>Terreno Multicapa y Espuma de Agua</strong>: Pradera soleada, tierra de bosque, roca estratificada con relieve normal, arena húmeda y cáusticas/espuma en ríos.',
            '<strong>8 Materiales Medievales en Edificios y Unidades</strong>: Mampostería de castillo, tablones de roble, paja tejida, tejas superpuestas, mármol veteado, lino tejido, acero forjado y roca mineral sin deslizamiento durante la animación GPU.',
          ],
        },
      },
      {
        version: 'v3.2.1',
        date: '2026-12-13',
        latest: false,
        tag: { en: 'Realistic 3D Gold Mines', zh: '写实 3D 金矿升级', es: 'Minas de Oro 3D Realistas' },
        title: {
          en: 'Redesigned Realistic 3D Gold Mine Building & Granite-and-Quartz Gold Mountain Outcrops',
          zh: '全面重塑写实 3D 金矿场建筑与花岗岩脉小金山地貌',
          es: 'Rediseño Realista de la Mina de Oro 3D y Montañas de Oro de Granito y Cuarzo',
        },
        items: {
          en: [
            '<strong>Realistic 3D Gold Mine Building</strong>: Rebuilt as a deep-shaft mining camp featuring an excavated gold-veined granite cut, heavy timber-braced mine tunnel with a warm glowing hanging lantern, steel rail track with an ore-laden minecart full of gold nuggets, a glowing stone assay smelter with rising chimney smoke, refined bullion pallet, and waving team pennant.',
            '<strong>Realistic 4-Tile 3D Gold Mountains</strong>: Replaced smooth round lumps with craggy interlocking granite &amp; dark slate boulders, pale quartz host-rock bands, and faceted metallic gold ore seams using per-vertex PBR masking (<code>aGoldMask</code>) so granite stays matte while exposed gold veins shimmer naturally in sunlight.',
          ],
          zh: [
            '<strong>写实 3D 金矿场建筑</strong>：重构为深井淘金营地——带嵌金花岗岩矿壁、粗木支护矿洞与暖光矿灯、铁轨与满载金块的矿车、火光跃动的石砌冶金熔炉与袅袅炊烟、精炼金锭木托盘及迎风旗帜。',
            '<strong>写实 4 格 3D 小金山矿脉</strong>：以嶙峋交错的花岗岩与板岩巨石、乳白石英母岩带和棱面金属金矿脉取代原有圆球锥体，并采用逐顶点 <code>aGoldMask</code> PBR 着色让岩石保持粗粝哑光、裸露金脉在日光下自然闪烁。',
          ],
          es: [
            '<strong>Mina de Oro 3D Realista</strong>: Reconstruida con boca de túnel entibada con farol encendido, raíles con vagoneta cargada de pepitas de oro, horno de fundición con humo y lingotes refinados.',
            '<strong>Montañas de Oro 3D Realistas</strong>: Afloramientos de granito y cuarzo con vetas metálicas de oro que brillan al sol mediante sombreado PBR por vértice (<code>aGoldMask</code>).',
          ],
        },
      },
      {
        version: 'v3.2.0',
        date: '2026-12-13',
        latest: false,
        tag: { en: 'Living 3D Diorama · GPU Rigging', zh: '灵动 3D 战场 · GPU 骨骼动画', es: '3D Vivo · Animación GPU' },
        title: {
          en: 'GPU Vertex-Rigged Troops & Buildings, Per-Vertex PBR/AO Materials, Dual-LOD Units, Biome Micro-Life & Pooled 3D Combat VFX',
          zh: '全面升级 3D 美术与生机：GPU 顶点骨骼动画、逐顶点 PBR/AO 质感、双级兵种 LOD、微生态草丛与池化 3D 战斗特效',
          es: 'Tropas y Edificios Animados en GPU, PBR/AO por Vértice, LOD Dual, Micro-Flora y VFX 3D',
        },
        items: {
          en: [
            '<strong>GPU Vertex-Shader Rigging (0 Extra Draw Calls)</strong>: Every troop now strides, gallops, chops trees, mines gold, swings swords/lances, and rolls spoked chariot wheels in the GPU vertex shader — while Base/Tower banners flutter in the wind and Farm windmill sails spin continuously!',
            '<strong>Per-Vertex PBR Materials &amp; Baked Contact AO</strong>: Stone and thatch stay matte, steel armor/weapons and gold ingots gleam specularly under a new cool-sky rim light, and Hut windows, Gold Mine furnaces, Priest violet-gold orbs, and Mummy eyes emit warm/mystical glow.',
            '<strong>Sculpted 13 Buildings &amp; Dual-LOD 12 Units</strong>: Upgraded silhouettes across every building and unit (keep crenellations, timber framing, minecart rails, crossed swords, plumes, flared elephant ears, quivered archers) paired with automatic <code>LOD0 / LOD1</code> distance switching to hold 60 FPS in 600-unit clashes.',
            '<strong>Living Biome Micro-Life &amp; Pooled 3D Combat VFX</strong>: Added swaying grass tufts, wildflowers, meadow pebbles, and shoreline reeds inside 32×32 distance-culled chunks, plus pooled melee slash arcs, marching footstep dust, impact sparks, arrow trail streaks, Priest conversion light pillars, Mummy spectral auras, and gentle Hut/Smelter chimney smoke.',
          ],
          zh: [
            '<strong>GPU 顶点着色器骨骼动画（0 额外 Draw Call）</strong>：所有步兵/骑兵/战象均实现迈腿奔跑、砍树挥镐、挥剑突刺、罗马战车滚轮转动，主城/箭塔旗帜迎风飘扬，农田风车持续转动！',
            '<strong>逐顶点 PBR 质感与烘焙环境光遮蔽（AO）</strong>：石材与茅草保持柔和哑光，重甲钢剑与金锭在新增冷色轮廓光下闪烁金属高光，小屋暖窗、金矿熔炉、牧师法球与木乃伊双眼自发光。',
            '<strong>精雕 13 种建筑 &amp; 双级 LOD 12 种兵种</strong>：全面细化城垛、木梁、矿轨矿车、交叉双剑、头盔羽饰、象耳与箭袋，并引入近景 <code>LOD0</code> / 远景 <code>LOD1</code> 自动切换，600 单位混战依然稳健流畅。',
            '<strong>微生态草地生机 &amp; 池化 3D 战斗特效</strong>：在 32×32 区块内新增随风摇曳的草丛、野花、卵石与水岸芦苇；新增近战刀光弧、行军尘土、受击火星、箭矢流光、牧师紫金转化光柱、木乃伊青金灵气与小屋袅袅炊烟。',
          ],
          es: [
            '<strong>Animación en Vertex Shader GPU (0 Draw Calls Extra)</strong>: Tropas que marchan, galopan, talan, minan y atacan, carros con ruedas giratorias, estandartes al viento y molinos girando.',
            '<strong>Materiales PBR/AO por Vértice</strong>: Acero y oro brillantes, piedra mate y ventanas/hornos/orbes emisivos con luz de contorno.',
            '<strong>13 Edificios Detallados, LOD Dual y VFX 3D</strong>: Micro-flora en 32×32 (hierba, flores, juncos) más arcos de corte, polvo de marcha, chispas, pilares de conversión, auras de momia y humo de chimeneas.',
          ],
        },
      },
      {
        version: 'v3.1.0',
        date: '2026-12-13',
        latest: false,
        tag: { en: 'Astro 3D · Full Parity', zh: 'Astro 3D · 全面同步', es: 'Astro 3D · Paridad Total' },
        title: {
          en: 'Deathmatch Mode, Game Mode Picker, Direct Building Training, Match Stats, Double-Click Squads & Allied Tribute in 3D',
          zh: '3D 版全面同步：死斗模式与模式选择弹窗、建筑直接征兵、战绩统计页、双击编队、队友免税送资源与全局半伤平衡',
          es: 'Modo Deathmatch, Selector de Modo, Entrenamiento Directo, Estadísticas, Doble Clic y Tributo Aliado en 3D',
        },
        items: {
          en: [
            '<strong>Game Mode Selection Button &amp; Deathmatch Mode</strong>: Added the dedicated <strong>Game Mode</strong> button &amp; picker modal in Main Menu &amp; Multiplayer Lobby (<strong>Classic</strong> vs <strong>Deathmatch</strong>: 1 Base + 10 Huts, 10 Villagers, 1,000 Wood, 2,000 Iron, 1,000 Food, 500 Gold for every player &amp; AI, with 300-Hut 3D instancing headroom).',
            '<strong>Direct Military Building Training &amp; Unlimited Per-Type Scaling</strong>: Click any owned 3D military building to summon a villager straight from your nearest Base who marches over and trains automatically, with clear missing-resource indicators and zero per-unit-type caps.',
            '<strong>Post-Game Match Statistics &amp; Return-to-Menu Fix</strong>: Added the 4-tab All-Empires Match Stats modal (Overview / Military / Economy / Empire + MVPs) and fixed the unclickable end-of-game Return to Main Screen button.',
            '<strong>Unsquaded-First Double-Click Auto-Squadding</strong>: Double-click or double-tap any 3D unit to group up to 10 unsquaded same-type units without stealing from existing squads.',
            '<strong>Allied Resource Tribute (0% Tax) &amp; 50% Global Damage Balance</strong>: Team Mode allies can send Wood, Iron, Gold, or Food directly via the Tribute drawer, and all unit/tower damage is balanced to 50% for longer 3D tactical battles.',
          ],
          zh: [
            '<strong>游戏模式选择按钮 &amp; 死斗模式（Deathmatch）</strong>：主菜单与 10 人联机大厅新增<strong>「游戏模式」</strong>弹窗（经典模式 vs 死斗模式：每名玩家与 AI 开局即获 1 基地 + 10 小屋、10 村民、1000 木、2000 铁、1000 粮、500 金，3D 小屋实例化上限同步扩容至 300）。',
            '<strong>点击 3D 军事建筑直接征兵</strong>：点击任意己方军事建筑即可由最近基地自动召唤村民奔赴训练，无单兵种数量上限，并清晰提示缺失的铁/金/人口。',
            '<strong>战后全帝国战绩统计 &amp; 修复返回主菜单按钮</strong>：结算弹窗新增 4 标签页战绩统计与 MVP 榜单，并彻底修复终局无法点击返回主菜单的问题。',
            '<strong>未编队优先双击自动编队</strong>：双击任意 3D 单位自动集结最多 10 名同类型未编队单位，连续双击可干净拆分 20 人的军团。',
            '<strong>队友免税直接送资源 &amp; 全局伤害减半</strong>：组队模式支持左侧免税送资源面板，全体兵种与箭塔伤害减半以拉长 3D 战术拉扯空间。',
          ],
          es: [
            '<strong>Selector de Modo y Deathmatch en 3D</strong>: Botón y ventana de modo (Clásico vs Deathmatch: 1 Base + 10 Cabañas, 10 Aldeanos, 1000M / 2000H / 1000C / 500O).',
            '<strong>Entrenamiento Directo desde Edificios y Estadísticas</strong>: Entrena desde cualquier edificio militar 3D, consulta el marcador de 4 pestañas al final y regresa al menú sin bloqueos.',
            '<strong>Doble Clic Inteligente, Tributo Aliado (0%) y 50% Daño Global</strong>: Agrupa hasta 10 unidades sin escuadrón del mismo tipo, envía recursos a aliados y disfruta combates 3D más tácticos.',
          ],
        },
      },
      {
        version: 'v3.0.0',
        date: '2026-12-13',
        latest: false,
        tag: { en: '3D WebGL2 Engine', zh: 'WebGL2 全3D引擎', es: 'Motor 3D WebGL2' },
        title: {
          en: 'Full 3D Heightfield World, 13 3D Buildings, 12 3D Units, 2-Tier LOD & 360° Camera',
          zh: '全 3D 高度场地形、13 种 3D 建筑、12 种 3D 兵种、二级距离 LOD、360° 自由镜头与空间音效',
          es: 'Terreno 3D PBR, 13 Edificios 3D, 12 Unidades 3D, LOD de 2 Niveles y Cámara 360°',
        },
        items: {
          en: [
            '<strong>PBR 3D Heightfield Terrain &amp; GPU Fog of War</strong>: Continuous 32×32 3D heightfield chunks, procedural grass/cliff/shore shaders, animated water, 4-tile crystalline Gold Mountains, and 0ms GPU feathered Fog of War.',
            '<strong>13 Distinct 3D Buildings &amp; 12 Distinct 3D Units</strong>: Stylized low-poly 3D models batched via custom <code>aTeamMask</code> <code>InstancedMesh</code> (plus external <code>.glb</code> override loader), 3D selection rings, 3D HP bars, idle <code>!</code> beacons, parabolic arrows &amp; building fire/smoke.',
            '<strong>32×32 2-Tier Forest LOD, 360° Camera &amp; 3D Spatial Audio</strong>: Distance-driven tree LOD, <code>Q/E/R</code> 360° rotation, and instant <code>3D / 2D</code> live toggle.',
          ],
          zh: [
            '<strong>PBR 3D 高度场地形 &amp; GPU 羽化迷雾</strong>：32×32 连续 3D 高度场、程序化草地/悬崖/水岸着色器、动态水体、发光水晶 4 格金山与 0ms GPU 战争迷雾。',
            '<strong>13 种独立 3D 建筑 + 12 种独立 3D 兵种</strong>：全部建筑与兵种重构为 <code>aTeamMask</code> 单 Draw Call 实例化 3D 资产（支持 <code>.glb</code> 热替换），配 3D 血条、闲置 <code>!</code> 提示与火焰粒子。',
            '<strong>32×32 二级 LOD 密林、360° 旋转镜头 &amp; 空间音效</strong>：支持 <code>Q/E/R</code> 自由旋转与一键 <code>3D / 2D</code> 切换。',
          ],
          es: [
            '<strong>Terreno 3D PBR y Niebla en GPU</strong>: Mallas 3D continuas 32×32, agua animada, Montañas de Oro cristalinas y niebla en GPU.',
            '<strong>13 Edificios 3D y 12 Unidades 3D</strong>: <code>InstancedMesh</code> con barras 3D, flechas parabólicas, fuego/humo y soporte <code>.glb</code>.',
            '<strong>LOD de Bosque 32×32, Cámara 360° y Audio Espacial 3D</strong>: Rotación <code>Q/E/R</code> y cambio en vivo <code>3D / 2D</code>.',
          ],
        },
      },
      {
        version: 'v2.12.0',
        date: '2026-12-13',
        latest: false,
        tag: { en: 'Game Modes · Deathmatch', zh: '游戏模式 · 死斗模式', es: 'Modos · Deathmatch' },
        title: {
          en: 'Game Mode Selection Button & Modal — Classic Mode + New Deathmatch Mode',
          zh: '新增游戏模式选择按钮与弹窗：经典模式 & 全新死斗模式（Deathmatch）',
          es: 'Botón de Selección de Modo — Modo Clásico + Nuevo Modo Deathmatch',
        },
        items: {
          en: [
            '<strong>Dedicated Game Mode Selection Button &amp; Modal</strong>: Click the new <strong>Game Mode</strong> button in the Main Menu or Multiplayer Lobby to open the visual mode picker with full starting breakdowns (Host controls mode live for up to 10 multiplayer players).',
            '<strong>Classic Mode</strong>: Preserves the original build-from-scratch Age of Empires start (<strong>1 Base · 2 Villagers · 50 Food · 2/5 Pop</strong>).',
            '<strong>Deathmatch Mode</strong>: Every player and AI starts with <strong>1 Base + 10 Huts</strong> (55 Pop Cap; India 75), <strong>10 Villagers</strong>, <strong>1,000 Wood</strong>, <strong>2,000 Iron</strong>, <strong>1,000 Food</strong>, and <strong>500 Gold</strong> — jumping straight into rapid expansion and massive army clashes.',
          ],
          zh: [
            '<strong>全新游戏模式选择按钮与弹窗</strong>：主菜单与多人房间均新增<strong>「游戏模式」</strong>选择按钮，点击打开模式详情卡片弹窗（多人房主可实时切换并同步给全体 10 名玩家）。',
            '<strong>经典模式（Classic）</strong>：保留传统从零开荒体验（<strong>1 基地 · 2 村民 · 50 食物 · 2/5 人口</strong>）。',
            '<strong>死斗模式（Deathmatch）</strong>：每位玩家与 AI 开局直接拥有 <strong>1 基地 + 10 座小屋</strong>（55 人口上限，印度 75）、<strong>10 名村民</strong>、<strong>1,000 木材</strong>、<strong>2,000 铁矿</strong>、<strong>1,000 食物</strong>、<strong>500 金子</strong>，开局即刻爆发大规模会战！',
          ],
          es: [
            '<strong>Botón y Ventana de Modo de Juego</strong>: Nuevo botón en el Menú Principal y la Sala Multijugador para elegir entre modos con desglose completo.',
            '<strong>Modo Clásico</strong>: Inicio tradicional desde cero (<strong>1 Base · 2 Aldeanos · 50 Comida</strong>).',
            '<strong>Modo Deathmatch</strong>: Cada jugador e IA inicia con <strong>1 Base + 10 Cabañas</strong>, <strong>10 Aldeanos</strong>, <strong>1,000 Madera</strong>, <strong>2,000 Hierro</strong>, <strong>1,000 Comida</strong> y <strong>500 Oro</strong>.',
          ],
        },
      },
      {
        version: 'v2.11.0',
        date: '2026-12-13',
        latest: false,
        tag: { en: 'Direct Building Training', zh: '建筑直接征兵', es: 'Entrenamiento Directo' },
        title: {
          en: 'Direct Military Building Troop Training (Auto-Summon from Base) & Unlimited Per-Type Army Scaling',
          zh: '点击军事建筑直接征兵（基地自动召唤村民前往训练）& 解除卡站隐患、不限单一兵种数量',
          es: 'Entrenamiento Directo desde Edificios Militares (Reclutamiento desde Base)',
        },
        items: {
          en: [
            '<strong>Train Troops Directly From Military Buildings</strong>: Click any owned Barracks, Archery Academy, Horse Field (Cavalry + France Knight), Gold Mine, Cart Grounds, Agoge, Elephant Training, or Mosque and press <strong>Train &lt;Unit&gt;</strong> — your nearest Base automatically summons a new villager who marches straight over and trains into that troop (100% Multiplayer synced, with full Iron/Gold refund if canceled or destroyed).',
            '<strong>Zero Per-Type Troop Cap &amp; Clear Requirement Feedback</strong>: Confirmed no cap on how many of any single troop type (including Cavalry) you can field up to your Empire Pop Cap (150 / India 170), hardened station occupancy against stale idle villagers, and upgraded both Villager and Building popups to state the exact missing resource or pop space (e.g., <em>Need 20 Gold</em> / <em>Need 15 Iron</em> / <em>Need 2 Pop</em>).',
          ],
          zh: [
            '<strong>点击军事建筑直接征兵</strong>：点击任意己方训练场、箭术学院、马场（含法兰西重甲骑士）、金矿场或文明专属兵营，直接点击<strong>「训练 XX」</strong>，最近的基地会自动召唤 1 名新村民并自动奔赴该建筑完成训练（支持 10 人联机，若建筑/基地被毁自动退还铁矿与金子）。',
            '<strong>确保无单兵种上限 &amp; 清晰提示缺失条件</strong>：确认骑兵等任意单一兵种均无数量上限（仅受帝国总人口上限 150 / 印度 170 制约）；修复了闲置状态可能误占训练位的隐患，并在村民/建筑按钮上直接标明具体缺口（如「需 20 金子」「需 15 铁矿」「人口不足」）。',
          ],
          es: [
            '<strong>Entrenamiento Directo desde Edificios</strong>: Haz clic en cualquier cuartel, establo, academia, mina de oro o edificio exclusivo para que tu Base invoque un aldeano que irá automáticamente a entrenar esa tropa.',
            '<strong>Sin Límite por Tipo de Tropa</strong>: Puedes entrenar tantas unidades del mismo tipo (incluida Caballería) como permita tu límite de población, con avisos claros de Oro/Hierro/Población.',
          ],
        },
      },
      {
        version: 'v2.10.0',
        date: '2026-12-13',
        latest: false,
        tag: { en: 'Match Stats & Fix', zh: '战后统计与修复', es: 'Estadísticas y Fix' },
        title: {
          en: 'Post-Game Match Statistics Scoreboard & End-Game Return to Main Screen Fix',
          zh: '战后全维度战绩统计页 & 修复终局“返回主菜单”无法点击问题',
          es: 'Página de Estadísticas Post-Partida y Corrección de Volver al Menú',
        },
        items: {
          en: [
            '<strong>Post-Game Match Statistics Page</strong>: Click <strong>Match Stats</strong> on the Victory/Defeat screen to inspect your personal summary cards, MVP highlights, and the 4-tab All-Empires Scoreboard (<strong>Overview / Military / Economy / Empire</strong>: Kills, Losses, Damage Dealt, Buildings Destroyed, Conversions, Wood/Iron/Gold/Food Acquired, Tribute Sent/Received, Peak Pop, Units Trained &amp; Buildings Built — fully synced in Multiplayer).',
            '<strong>Fixed Unclickable End-Game Menu Button</strong>: Fixed an ID mismatch in the tablet fullscreen input shield (<code>gameover-modal</code>) that previously marked the Victory/Defeat modal <code>inert</code> and blocked clicks on <strong>Return to Main Screen</strong> and <strong>Play Again</strong>.',
          ],
          zh: [
            '<strong>战后统计与全帝国排行榜</strong>：对局结束后点击<strong>「战绩统计」</strong>即可查看个人战绩摘要卡片、全场 MVP（最高击杀/最高输出/最强经济）以及 4 个分类标签页（<strong>总览 / 军事 / 经济 / 帝国发展</strong>），完整记录击杀、战损、总伤害、拆毁建筑、牧师转化、木/铁/金/粮累计采集、送收资源、峰值人口与训练/建造总数（单人与 10 人联机同步）。',
            '<strong>修复终局「返回主菜单」无法点击</strong>：修复了平板全屏防误触护盾中弹窗 ID 拼写不一致导致的 <code>gameover-modal</code> 被施加 <code>inert</code> 锁定问题，现在胜利/失败弹窗的所有按钮均可正常点击返回主大厅。',
          ],
          es: [
            '<strong>Página de Estadísticas Post-Partida</strong>: Haz clic en <strong>Estadísticas</strong> al terminar la partida para ver bajas, pérdidas, daño infligido, edificios destruidos, recursos obtenidos, tributos y población máxima de todos los imperios.',
            '<strong>Corrección de Volver al Menú</strong>: Se corrigió el bloqueo <code>inert</code> en la pantalla de Victoria/Derrota que impedía pulsar <strong>Volver al Menú Principal</strong> al final de cada partida.',
          ],
        },
      },
      {
        version: 'v2.9.2',
        date: '2026-12-13',
        latest: false,
        tag: { en: 'Smart Auto-Squad', zh: '智能未编队优先', es: 'Escuadrón Inteligente' },
        title: {
          en: 'Unsquaded-First Double-Click Grouping (Clean 10 + 10 Army Splitting)',
          zh: '双击编组优先选取未编队同兵种（大军轻松拆分成多队）',
          es: 'Doble Clic Prioriza Unidades Sin Escuadrón',
        },
        items: {
          en: [
            '<strong>Unsquaded-First Priority</strong>: Double-clicking an unsquaded unit now strictly groups up to <strong>10 unsquaded same-type units</strong> without pulling units out of existing saved squads — making it effortless to split 20 Melee Troops into Squad 1 (10) + Squad 2 (10) in two quick double-clicks.',
          ],
          zh: [
            '<strong>未编队单位优先</strong>：双击尚未编队的己方单位时，只选取同样<strong>尚未编队</strong>的同类型单位（最多 10 人），绝不抢占已有编队成员——例如 20 名近战兵可双击编成 1 队（10 人），再双击另一名未编队近战兵即可直接编成 2 队（剩余 10 人）。',
          ],
          es: [
            '<strong>Prioridad Sin Escuadrón</strong>: Hacer doble clic en una unidad sin escuadrón agrupa hasta <strong>10 unidades del mismo tipo que aún no estén en un escuadrón</strong>, permitiendo dividir 20 tropas en Escuadrón 1 (10) + Escuadrón 2 (10) sin solapamientos.',
          ],
        },
      },
      {
        version: 'v2.9.1',
        date: '2026-12-13',
        latest: false,
        tag: { en: 'Unit Control QoL', zh: '编队操控升级', es: 'Control de Unidades' },
        title: {
          en: 'Double-Click Same-Type Auto-Squadding (Up to 10 Units)',
          zh: '双击单位自动同兵种编组（最多 10 人）',
          es: 'Doble Clic para Agrupar Hasta 10 Unidades del Mismo Tipo',
        },
        items: {
          en: [
            '<strong>Double-Click / Double-Tap Auto-Group</strong>: Double-clicking (or double-tapping on tablet) any owned unit instantly selects and groups up to <strong>10 nearest living units of the same type</strong> into an active Squad ready for <strong>Go / Attack / Stop / Disband</strong> or hotkey binding (<code>1–9, 0</code>).',
          ],
          zh: [
            '<strong>双击自动同类型编组</strong>：左键双击（或平板双击）任意己方单位（村民、矿工或各类兵种），自动选取最近的最多 <strong>10 名同类型单位</strong>编成一队，立即弹出编队面板支持一键行军、强攻、停止、解散或绑定快捷键（<code>1–9, 0</code>）。',
          ],
          es: [
            '<strong>Doble Clic / Doble Toque para Agrupar</strong>: Haz doble clic o doble toque en cualquier unidad propia para agrupar automáticamente hasta <strong>10 unidades cercanas del mismo tipo</strong> en un escuadrón listo para dar órdenes o asignar a teclas (<code>1–9, 0</code>).',
          ],
        },
      },
      {
        version: 'v2.9.0',
        date: '2026-12-13',
        latest: false,
        tag: { en: 'Team Tribute & Balance', zh: '队友互助与战斗平衡', es: 'Tributo y Balance' },
        title: {
          en: 'Direct Allied Resource Tribute (0% Tax) & Global 50% Damage Balance',
          zh: '同队队友免税直发资源 & 全兵种/箭塔/克制伤害减半',
          es: 'Tributo Directo entre Aliados (0% Tasa) y Daño Global Reducido a la Mitad',
        },
        items: {
          en: [
            '<strong>Direct Allied Resource Tribute</strong>: In Team Mode (Singleplayer &amp; 10-Player Multiplayer), use the new left-hand <strong>Tribute</strong> button to send <strong>Wood, Iron, Gold, or Food</strong> directly to any living teammate (10 / 25 / 50 / 100 / Half) with 0% tax, live ally resource preview, floating base text, and recipient toast alerts.',
            '<strong>Global 50% Damage Rebalance</strong>: All unit attacks, Archer Tower attacks (4.5 Dmg), and counter bonus damages (+2.5 / +6) are halved across the board for longer, more tactical battles and micro-management.',
          ],
          zh: [
            '<strong>队友之间直接送资源</strong>：组队模式下（单人与 10 人联机均支持），左侧新增<strong>「送资源」</strong>按钮，可查看队友实时资源并免税直接赠送<strong>木材、铁矿、金子或食物</strong>（支持 10 / 25 / 50 / 100 / 一半 快捷档位），双方基地飘字提示且收款队友收到顶部弹窗通知。',
            '<strong>全游戏伤害减半</strong>：所有兵种基础攻击、箭塔伤害（4.5 攻击）及兵种克制额外伤害（+2.5 / +6）统一减半，让团战拉扯与战术操作更有空间。',
          ],
          es: [
            '<strong>Tributo Directo entre Aliados</strong>: En Modo Equipos (individual y multijugador), usa el botón <strong>Tributo</strong> para enviar <strong>Madera, Hierro, Oro o Comida</strong> sin impuestos a cualquier aliado vivo.',
            '<strong>Daño Global a la Mitad</strong>: Todo el daño de unidades, Torres de Arqueros (4.5) y bonos de contrarresto (+2.5 / +6) se reduce al 50% para combates más tácticos.',
          ],
        },
      },
      {
        version: 'v2.8.0',
        date: '2026-12-12',
        latest: false,
        tag: { en: 'Performance Overhaul', zh: '渲染与仿真深度优化', es: 'Rendimiento' },
        title: {
          en: '32×32 Flora Chunks, Incremental Minimap, Zero-Alloc Sort/Spatial Grids & Dynamic Resolution',
          zh: '32×32 植被离屏批处理、小地图脏区增量更新、零分配排序/空间网格与动态分辨率缩放',
          es: 'Bloques de Flora 32×32, Minimapa Incremental, Ordenación Cero-GC y Resolución Dinámica',
        },
        items: {
          en: [
            '<strong>32×32 Flora Chunk Batching &amp; Zero Terrain Re-Bake Spikes</strong>: Baked static trees &amp; berry bushes into padded 32×32 offscreen chunks (cutting dense Forest maps from <strong>~2,400</strong> per-frame tree draws down to <strong>~4–6</strong>) and replaced full-map <code>allChunksDirty</code> resets on tree regrowth with targeted single-chunk flora updates.',
            '<strong>Incremental Dirty-Rect Minimap &amp; Reveal Gating</strong>: <code>revealCircle</code> now tracks exact newly-explored tiles, patching only dirty sub-rectangles on the minimap instead of looping all 193,600 pixels every 180ms.',
            '<strong>Zero-Alloc Hot Paths &amp; Adaptive Resolution</strong>: Replaced per-frame <code>slice/Map/Set</code> allocations with in-place quicksort &amp; pooled unit/building spatial grids, added Saltline-inspired GPU tier detection + Dynamic Resolution Scaling for Chromebooks/tablets, and pruned ~60 KB of dead legacy render code.',
          ],
          zh: [
            '<strong>32×32 植被 Chunk 批处理 &amp; 彻底根除地形重烘卡顿</strong>：将树木与浆果灌木烘焙进带边距的 32×32 离屏植被块，密林地图每帧植被绘制次数从 <strong>2,400+ 次降至 4–6 次</strong>；同时移除树再生时触发的全局 <code>allChunksDirty</code> 误杀，改为仅增量刷新受影响的单块植被层。',
            '<strong>小地图脏区增量修补</strong>：探索视野仅在真正揭开新格时触发局部脏矩形更新，彻底告别每 180ms 全量重绘 193,600 像素的卡顿尖峰。',
            '<strong>零每帧分配热路径 &amp; 弱机动态分辨率</strong>：渲染排序改为原地快速排序并复用表/数组，仿真空间网格接入建筑索引与桶池化；引入硬件分级与动态分辨率缩放（适配平板/Chromebook），并清理 ~60 KB 旧版死代码。',
          ],
          es: [
            '<strong>Bloques de Flora 32×32</strong>: Reduce los bosques densos de <strong>2,400+</strong> llamadas <code>drawImage</code> por fotograma a solo <strong>4–6</strong> y elimina los picos de reconstrucción de terreno al regenerar árboles.',
            '<strong>Minimapa Incremental por Zonas Sucias</strong>: Actualiza únicamente los píxeles recién explorados o modificados en lugar de los 193,600 píxeles completos.',
            '<strong>Cero Asignaciones por Fotograma y Resolución Dinámica</strong>: Ordenación in-place, cuadrícula espacial agrupada para unidades/edificios, escalado dinámico de resolución y limpieza de ~60 KB de código obsoleto.',
          ],
        },
      },
      {
        version: 'v2.7.1',
        date: '2026-12-12',
        latest: false,
        tag: { en: 'Gold Respawn', zh: '金山采尽刷新', es: 'Regeneración Oro' },
        title: {
          en: 'Automatic Gold Mountain Respawn on Depletion',
          zh: '小金山采完后自动刷新新金山',
          es: 'Regeneración Automática de Montañas de Oro',
        },
        items: {
          en: [
            'Whenever a 4-tile <strong>Gold Mountain</strong> is completely mined out (0 / 500 Gold), a fresh <strong>500-Gold Mountain</strong> automatically spawns on open land across the map (synced on Minimap &amp; 10-player Multiplayer).',
          ],
          zh: [
            '每当一座 4 格<strong>小金山</strong>的 500 金子全部开采完毕后，地图空地上会自动刷新一座全新的 <strong>500 金小金山</strong>（小地图实时出现金色标记，10 人联机与重连完全同步）。',
          ],
          es: [
            'Cada vez que se agota una <strong>Montaña de Oro</strong> (0 / 500 Oro), aparece automáticamente una nueva de <strong>500 Oro</strong> en terreno libre (sincronizada en minimapa y multijugador).',
          ],
        },
      },
      {
        version: 'v2.7.0',
        date: '2026-12-12',
        latest: false,
        tag: { en: 'Gold Economy', zh: '金矿与矿工系统', es: 'Economía de Oro' },
        title: {
          en: 'Gold Resource, 4-Tile Gold Mountains, Gold Mine, Miners & 20-Gold Elite Troops',
          zh: '全新金子资源、4 格小金山、金矿场/矿工与高级兵种 20 金训练机制',
          es: 'Recurso Oro, Montañas de Oro (4 Casillas), Mina de Oro, Mineros y Tropas de 20 Oro',
        },
        items: {
          en: [
            '<strong>New Gold Resource &amp; 4-Tile Gold Mountains</strong>: Every map spawns multiple <strong>4-tile (2×2) Gold Mountains</strong> holding <strong>500 Gold</strong> each (1 guaranteed near every Base + contested deposits map-wide), with 2.5D sparkling gold mounds, minimap markers, and multiplayer sync.',
            '<strong>Gold Mine &amp; Miner Unit</strong>: Build a <strong>Gold Mine</strong> (<strong>50 Wood</strong>) to train a Villager into a <strong>Miner</strong> in <strong>10s</strong>; Miners automatically harvest <strong>+5 Gold per trip</strong> from Gold Mountains and return to your Base or Gold Mine.',
            '<strong>20-Gold Advanced Troop Rule &amp; Codex</strong>: All advanced/special troops (every unit except Villager, Miner, Melee, and Archer) now require <strong>20 Gold</strong> base training cost; AI and the <strong>Rules &amp; Perks Codex</strong> are fully updated.',
          ],
          zh: [
            '<strong>全新金子资源与 4 格小金山</strong>：每张地图随机生成多座占 <strong>4 格（2×2）</strong>的小金山（出生点附近保底 1 座 + 野外争夺点），每座可开采 <strong>500 金子</strong>，带 2.5D 闪烁金矿脉、小地图金色标记与多人联机同步。',
            '<strong>新建筑“金矿场”与新兵种“矿工”</strong>：<strong>金矿场</strong>造价 <strong>50 木材</strong>，训练<strong>矿工</strong>耗时 <strong>10 秒</strong>；矿工专赴金山挖金，每次开采 <strong>+5 金子</strong>并自动运回基地或金矿场（原有产铁矿场更名为<strong>铁矿场</strong>便于区分）。',
            '<strong>高级特种兵 20 金子基础训练 &amp; 规则宝典</strong>：除村民、矿工、近战兵与弓箭手外，所有高级及文明特色兵种均需 <strong>20 金子</strong>基础训练费；AI 与<strong>规则与文明特性</strong>解说均已同步更新。',
          ],
          es: [
            '<strong>Oro y Montañas de Oro (4 casillas)</strong>: Cada mapa genera Montañas de Oro 2×2 con <strong>500 Oro</strong> cada una, marcadores dorados en el minimapa y sincronización multijugador.',
            '<strong>Mina de Oro y Mineros</strong>: Construye una <strong>Mina de Oro</strong> (<strong>50 Madera</strong>) para entrenar <strong>Mineros</strong> en <strong>10s</strong> que extraen <strong>+5 Oro</strong> por viaje.',
            '<strong>Costo de 20 Oro para Tropas Avanzadas</strong>: Todas las tropas avanzadas (salvo Aldeano, Minero, Infantería y Arquero) cuestan <strong>20 Oro</strong> base; IA y Códice actualizados.',
          ],
        },
      },
      {
        version: 'v2.6.2',
        date: '2026-12-12',
        latest: false,
        tag: { en: 'Idle Alert', zh: '闲置村民提示', es: 'Alerta Ociosos' },
        title: {
          en: 'Idle Villager Exclamation Mark (!) Indicator',
          zh: '闲置村民头顶金色感叹号（!）提示',
          es: 'Indicador de Exclamación (!) para Aldeanos Ociosos',
        },
        items: {
          en: [
            'Added a floating golden <strong>!</strong> badge above your idle villagers with no active task (disappears automatically once assigned to gather, farm, mine, build, repair, move, or train).',
          ],
          zh: [
            '为所有处于闲置状态（没有任务）的己方村民头顶新增悬浮金色<strong>感叹号（!）</strong>徽章，指派伐木、采集、耕作、采矿、施工、修理、搬迁或训练后自动消失。',
          ],
          es: [
            'Añadido un indicador dorado <strong>!</strong> sobre los aldeanos propios sin tarea activa (desaparece automáticamente al asignarles trabajo).',
          ],
        },
      },
      {
        version: 'v2.6.1',
        date: '2026-12-12',
        latest: false,
        tag: { en: 'Squad UI Fix', zh: '编队面板与解散修复', es: 'Corrección Escuadrones' },
        title: {
          en: 'Squad Panel Containment Fix & Always-Available Disband Controls',
          zh: '编队面板防溢出布局修复与随时解散编队按钮',
          es: 'Panel de Escuadrones Contenidos y Botón Disolver Siempre Disponible',
        },
        items: {
          en: [
            'Fixed Squad key buttons (1–9, 0) and command buttons overflowing outside the Squad Panel border on tablets/laptops by switching keys to a responsive <strong>5×2 grid</strong> and commands to a balanced <strong>2×2 grid</strong>.',
            'Made <strong>Disband</strong> always accessible inside the Squad Panel — disbands saved squads cleanly or detaches/clears boxed unit selections immediately.',
          ],
          zh: [
            '修复平板/笔记本窄屏下编队编号按钮（1–9、0）与指令按钮超出编队面板边框的问题：编号区改为自适应 <strong>5×2 网格</strong>，指令区改为规整 <strong>2×2 网格</strong>，全部按钮严丝合缝位于面板框内。',
            '新增常驻<strong>解散编队 / 取消</strong>按钮：无论是在框选草稿还是召回已保存编队状态，均可一键解散编队或退出当前框选。',
          ],
          es: [
            'Corregido el desbordamiento de botones en el panel de escuadrones usando una cuadrícula <strong>5×2</strong> para teclas y <strong>2×2</strong> para comandos.',
            'Botón <strong>Disolver</strong> siempre visible dentro del panel para disolver escuadrones o limpiar la selección actual.',
          ],
        },
      },
      {
        version: 'v2.6.0',
        date: '2026-12-12',
        latest: false,
        tag: { en: 'Net Engine, Clock & Ready', zh: '联机分片/黑匣子/找主机/准备', es: 'Red, Reloj y Listo' },
        title: {
          en: '≤12KB WebRTC Chunking, Match Clock, Flight Recorder, Active Host Discovery & I\'m Ready Gate',
          zh: '≤12KB 联机自动分片、局内对局时钟、黑匣子日志、主动查找主机与全员“我已准备”机制',
          es: 'Fragmentación ≤12KB, Reloj de Partida, Registro de Red, Buscador de Hosts y "Estoy Listo"',
        },
        items: {
          en: [
            '<strong>Root-Cause Anti-Disconnect Overhaul</strong>: Added application-layer <strong>≤12 KB message chunking</strong> (prevents WebRTC 16–64 KB <code>sctp.maxMessageSize</code> silent drops during big battles/rejoins), inline <strong>Web Worker heartbeats</strong> (prevents background-tab throttling), and monotonic <code>connEpoch</code> anti-race protection.',
            '<strong>In-Game Match Clock &amp; Persistent Flight Recorder</strong>: Added synced <code>MM:SS</code> elapsed match clock in the top HUD plus a clickable live Network Telemetry pill (RTT, ICE state, LAN vs Direct Internet vs Relay path, snapshot/chunk KB, and 400-event <code>localStorage</code> log with 1-click Copy/Download JSON).',
            '<strong>Active Host Discovery &amp; "I\'m Ready" Gate</strong>: Clients can scan &amp; 1-click join active hosts (LAN <code>/api/lobbies</code> + BroadcastChannel + Serverless P2P Directory Hub), and every guest checks <strong>I\'m Ready</strong> before the Host can launch the match.',
          ],
          zh: [
            '<strong>底层断联根因彻底修复</strong>：新增应用层 <strong>≤12 KB 自动分片重组</strong>（彻底消除大军团/全图重连快照超过 WebRTC <code>16–64 KB</code> SCTP 上限引发的静默断联）、内联 <strong>Web Worker 心跳</strong>（防切后台限频）与 <code>connEpoch</code> 防竞态机制。',
            '<strong>局内对局时钟与持久化黑匣子</strong>：顶栏新增与房主权威同步的 <code>MM:SS</code> 对局计时器及联机状态胶囊，点击可查看实时延迟、ICE 状态、网络路径（局域网 / 公网直连 / 中继）、快照与分片体积，支持一键复制或下载 400 条持久化 JSON 诊断日志。',
            '<strong>主动查找主机 &amp; 全员“我已准备”</strong>：加入弹窗自动扫描局域网（<code>/api/lobbies</code>）与无服务器 P2P 目录中的在线主机并支持一键加入；所有客机必须点击<strong>我已准备</strong>后房主才可开始对战。',
          ],
          es: [
            '<strong>Corrección de Desconexiones WebRTC</strong>: Fragmentación automática <strong>≤12 KB</strong> por paquete, latido por <strong>Web Worker</strong> en segundo plano y protección <code>connEpoch</code>.',
            '<strong>Reloj de Partida (MM:SS) y Registro Persistente</strong>: Reloj sincronizado en el HUD y panel de telemetría con RTT, ruta ICE, tamaño de frames y descarga JSON.',
            '<strong>Buscador de Hosts y Botón "Estoy Listo"</strong>: Escaneo automático de salas activas con unión en 1 clic y verificación obligatoria de preparación antes de iniciar.',
          ],
        },
      },
      {
        version: 'v2.5.1',
        date: '2026-12-12',
        latest: false,
        tag: { en: 'Multiplayer Stability', zh: '联机防卡死与断线重连', es: 'Estabilidad Multijugador' },
        title: {
          en: 'Multiplayer Anti-Lag Backpressure, Keepalive & Seamless In-Game Reconnect',
          zh: '多人联机防卡死（背压流控 + 快照瘦身）与断线自动/手动重连',
          es: 'Multijugador Sin Congelamientos, Heartbeat y Reconexión en Partida',
        },
        items: {
          en: [
            '<strong>Anti-Freeze Backpressure &amp; Leaner Snapshots</strong>: Compacted state snapshots (~50% smaller JSON), tuned cadence to ~9 Hz, and added per-guest 64 KB WebRTC/WebSocket buffer guards so slower WiFi connections never stall or crash the channel.',
            '<strong>Automatic In-Game Reconnect &amp; Freeze Detector</strong>: Added 3s P2P heartbeat, Host signaling auto-reconnect (room codes never expire mid-match), and 7.5s silent-freeze detection that automatically reconnects without kicking you to Defeat.',
            '<strong>Rejoin Mid-Match Anytime</strong>: Guests who drop or refresh can now re-enter the same 6-character room code (auto-prefilled) to reclaim their exact empire from temporary AI control with full map resync.',
          ],
          zh: [
            '<strong>防卡死背压流控与快照瘦身</strong>：对局状态快照体积压缩约 50% 并调整至 ~9 Hz 平滑同步；为每位联机玩家增加 64 KB 发送缓冲保护，网络波动时自动跳过旧帧，杜绝 WebRTC 通道堵死。',
            '<strong>心跳保活与无感自动重连</strong>：新增 3 秒 P2P 心跳、房主信令自动保活（长局房间码不失效）与 7.5 秒静默卡死检测，断线后自动在后台重连，不再直接判负踢出。',
            '<strong>局内随时手动重连</strong>：即便刷新浏览器或切换后台，重新输入同一 6 位房间码（弹窗自动预填）即可立刻接管原帝国并完整同步全图状态，AI 自动退场。',
          ],
          es: [
            '<strong>Control de Congestión y Snapshots Compactos</strong>: Paquetes ~50% más ligeros y límite de búfer de 64 KB por jugador para evitar congelamientos en redes inestables.',
            '<strong>Reconexión Automática en Partida</strong>: Heartbeat P2P cada 3s, reconexión automática de señalización del anfitrión y recuperación automática ante cortes.',
            '<strong>Reingreso con Código en Cualquier Momento</strong>: Al volver a introducir el código de 6 caracteres recuperas tu imperio de la IA con resincronización total.',
          ],
        },
      },
      {
        version: 'v2.5.0',
        date: '2026-12-12',
        latest: false,
        tag: { en: 'Builders & Mobile UX', zh: '村民施工与移动端滚动', es: 'Constructores y Móvil' },
        title: {
          en: 'Villager Construction (10s), Building Repair & Move + Scrollable Mobile Menus',
          zh: '村民施工建造（10秒）、建筑修理/搬迁与手机/平板滚动菜单',
          es: 'Construcción por Aldeanos (10s), Reparación, Traslado y Menús Móviles Desplazables',
        },
        items: {
          en: [
            '<strong>Scrollable Mobile &amp; iPad Menus</strong>: Build menu and Villager/Building/Troop action popups now fit cleanly inside compact phone &amp; iPad viewports with smooth one-finger vertical scrolling so every building &amp; training option is always reachable.',
            '<strong>Villager-Driven Construction (10s)</strong>: All buildings now dispatch 1 villager (priority: <strong>Idle → Miners → Farmers → Others</strong>) to walk over and build for 10 seconds with rising 2.5D scaffolding, then automatically return to their previous task. Players &amp; AI can build <em>X</em> buildings simultaneously with <em>X</em> villagers.',
            '<strong>Building Repair (+10 HP/s) &amp; Move (5s)</strong>: Clicking any owned building now offers <strong>Repair</strong> (villager walks over and restores 10 HP/sec) and <strong>Move</strong> (villager walks over, relocates the building to a new spot, and rebuilds it in 5 seconds).',
          ],
          zh: [
            '<strong>手机 / iPad 滚动菜单适配</strong>：建造列表与村民/建筑/部队操作弹窗均已限制在屏幕安全区内，并支持流畅的单指上下滚动，小屏设备再也不会选不到底部的建筑或练兵选项。',
            '<strong>村民派遣施工（10 秒）与自动返岗</strong>：所有建筑需派遣 1 名村民（优先级：<strong>空闲村民 → 矿工 → 农夫 → 其他</strong>）走过去施工 10 秒（带 2.5D 脚手架上升动画与进度条），完工后自动回到原工作；玩家与 AI 拥有 <em>X</em> 名村民即可同时建 <em>X</em> 座建筑。',
            '<strong>建筑修理（+10 HP/秒）与移动搬迁（5 秒）</strong>：点击任意己方建筑新增<strong>修理</strong>与<strong>移动建筑</strong>按钮，均按同优先级派村民前往处理并在完成后自动返岗。',
          ],
          es: [
            '<strong>Menús Desplazables en Móvil y iPad</strong>: El menú de construcción y las ventanas emergentes de aldeanos/edificios ahora caben en pantallas pequeñas con desplazamiento táctil fluido.',
            '<strong>Construcción con Aldeanos (10s)</strong>: Cada edificio despacha 1 aldeano (prioridad: <strong>Ociosos → Mineros → Granjeros → Otros</strong>) durante 10s con andamio 2.5D y luego vuelve a su tarea anterior.',
            '<strong>Reparar (+10 HP/s) y Mover Edificios (5s)</strong>: Al tocar un edificio propio puedes enviarlo a reparar o reubicarlo en otro punto con reconstrucción de 5 segundos.',
          ],
        },
      },
      {
        version: 'v2.4.0',
        date: '2026-12-12',
        latest: false,
        tag: { en: 'Audio & Tablet Fix', zh: '音乐音效与全屏优化', es: 'Audio y Pantalla Tablet' },
        title: {
          en: 'Medieval BGM & Combat SFX Engine + Tablet Fullscreen Anti-Keyboard Guard',
          zh: '中世纪背景音乐与全套战斗音效 + 平板全屏防“虚拟键盘诱导”修复',
          es: 'Música Medieval, Efectos de Combate y Corrección de Teclado en Tablet',
        },
        items: {
          en: [
            'Added procedural <strong>Medieval Web Audio Engine</strong> (<code>js/audio.js</code>): adaptive D-Dorian lute, flute, horn &amp; war-drum BGM that intensifies during combat, plus spatialized SFX for wood chopping, harvesting, building, training, sword clashes, arrows, heavy cavalry/elephants, Priest conversions, Mummy undead, and Victory/Defeat fanfares.',
            'Added synced <strong>Sound / Mute</strong> toggle buttons across Main Menu, Lobby, and In-Game HUD (persisted in storage, auto-suspends when tab is hidden).',
            'Fixed tablet browsers triggering <strong>"virtual keyboard spoofing"</strong> exit prompts in fullscreen: isolates native fullscreen to the input-free <code>#game-screen</code>, shields off-screen menu/lobby inputs with <code>inert</code> + <code>disabled</code> during battles, disables canvas callouts/selections, and smoothly pauses native fullscreen before touch text input.',
          ],
          zh: [
            '新增纯原生<strong>中世纪背景音乐与立体声效引擎</strong>（<code>js/audio.js</code>）：鲁特琴/长笛/号角与随战况动态增强的战鼓 BGM，以及伐木、采集、建房、训练、刀剑、箭矢、重骑/战象、牧师转化、木乃伊复活、建筑坍塌与胜负号角全套音效。',
            '在主菜单、联机大厅与局内 HUD 新增同步<strong>音效 / 静音</strong>开关（自动保存偏好、切后台自动静音暂停）。',
            '修复平板浏览器全屏时频繁弹出<strong>“虚拟键盘诱导 / 退出全屏”</strong>提示：对战全屏隔离至无输入框的 <code>#game-screen</code>，局内自动对底层菜单输入框施加 <code>inert</code> + <code>disabled</code> 屏蔽并禁用长按选字，触控点输入框时平滑退出原生全屏避免触发安全拦截。',
          ],
          es: [
            'Nuevo motor de <strong>música medieval y efectos Web Audio</strong> (<code>js/audio.js</code>) con laúd, flauta, trompas, tambores de guerra dinámicos y sonidos espacializados de combate, recolección, construcción y victoria.',
            'Botón sincronizado de <strong>Sonido / Silencio</strong> en Menú, Sala y HUD en partida.',
            'Corregidos los avisos de <strong>"teclado virtual"</strong> en pantalla completa en tablets aislando el contenedor sin inputs, aplicando <code>inert</code> a menús ocultos y saliendo suavemente al tocar campos de texto.',
          ],
        },
      },
      {
        version: 'v2.3.1',
        date: '2026-12-12',
        latest: false,
        tag: { en: 'Serverless Multiplayer', zh: '免服务器联机修复', es: 'Multijugador P2P' },
        title: {
          en: 'Dual-Transport Multiplayer (GitHub Pages WebRTC P2P + WebSocket)',
          zh: '双通道多人联机：GitHub Pages 原生 WebRTC P2P 直连 + 本地 WebSocket',
          es: 'Multijugador Dual (WebRTC P2P en GitHub Pages + WebSocket)',
        },
        items: {
          en: [
            'Fixed Multiplayer on <strong>GitHub Pages</strong> &amp; static hosts by adding a built-in <strong>WebRTC P2P DataChannel</strong> transport (bundled PeerJS, zero backend server required).',
            'Full <strong>10-player lobby parity</strong> over P2P: 6-character join codes, live slot/clan/color/team sync, Team Mode, AI fill, and real-time host-authoritative match state &amp; command sync.',
            'Automatically uses native <strong>WebSocket (<code>/ws</code>)</strong> when running on <code>server.py</code> (LAN / Tunnel / Render) and seamlessly switches to P2P on static HTTPS sites.',
          ],
          zh: [
            '修复 <strong>GitHub Pages</strong> 等静态站点无法创建/加入多人房间的问题：内置第一方 <strong>WebRTC P2P 直连通道</strong>，无需任何后端服务器即可联机。',
            'P2P 模式完整支持 <strong>10 人房间</strong>、6 位房间码、阵营/颜色/队伍实时同步、组队同盟、AI 补位与局内指令/状态同步。',
            '保留 <code>server.py</code> 原生 <strong>WebSocket（<code>/ws</code>）</strong>模式并自动切换，支持 <code>?server=</code> 自定义服务器地址。',
          ],
          es: [
            'Corregido el multijugador en <strong>GitHub Pages</strong> mediante transporte <strong>WebRTC P2P</strong> integrado (sin necesidad de servidor backend).',
            'Compatibilidad total de salas para <strong>10 jugadores</strong> por código de 6 caracteres, Modo Equipos, relleno con IA y sincronización en tiempo real.',
            'Usa automáticamente <strong>WebSocket (<code>/ws</code>)</strong> cuando corre con <code>server.py</code> y cambia a P2P en sitios estáticos HTTPS.',
          ],
        },
      },
      {
        version: 'v2.3.0',
        date: '2026-12-12',
        latest: false,
        tag: { en: 'Tablet & Fullscreen', zh: '平板触控与真全屏', es: 'Tablet y Pantalla Completa' },
        title: {
          en: 'Tablet Multi-Touch Controls, Touch Squads & True Fullscreen (F11)',
          zh: '平板多点触控、触屏编队建房闭环与跨端真全屏（类 F11）',
          es: 'Controles Táctiles para Tablet, Escuadrones y Pantalla Completa (F11)',
        },
        items: {
          en: [
            'Unified <strong>PointerEvent Multi-Touch Engine</strong>: single-finger pan, smooth <strong>two-finger pinch-to-zoom</strong> anchored to midpoint, touch minimap dragging, and expanded fingertip hit targets with zero browser scroll conflicts.',
            'Added <strong>Box Squad</strong> toggle button (drag single finger to box up to 10 units, assign 1–9/0, recall, command Go/Attack, Disband — zero right-click or keyboard required) and <strong>Two-Step Touch Building Placement</strong> (drag preview ghost + Confirm / Multi / Cancel bar).',
            'Added <strong>True Fullscreen</strong> toggle buttons across Main Menu, Lobby, and In-Game HUD synced with <code>F11</code>/<code>Esc</code> &amp; dynamic canvas resizing, plus <code>manifest.json</code> PWA standalone &amp; <code>100dvh</code> safe-area support for tablets.',
          ],
          zh: [
            '升级统一 <strong>PointerEvent 多点触控引擎</strong>：支持单指平移、<strong>双指以中点锚定捏合缩放</strong>、小地图单指拖动跳视角，触屏点选自动增大命中容差并彻底禁用浏览器滚动冲突。',
            '新增<strong>框选编队（Box Squad）</strong>切换按钮（无右键/无键盘即可单指拉框选最多 10 个单位、分配 1–9/0 队、召回与解散），以及<strong>触屏二段式精准建房</strong>（可拖动 2.5D 落点预览 + 确认放置 / 连续建造 / 取消栏）。',
            '在主菜单、多人大厅与局内 HUD 新增<strong>真全屏切换</strong>（同步 <code>F11</code> / <code>Esc</code> 并实时重算画布分辨率），内置 PWA <code>manifest.json</code>、<code>100dvh</code> 安全区适配与 iPadOS Safari 沉浸降级引导。',
          ],
          es: [
            'Motor unificado <strong>PointerEvent Multitáctil</strong>: desplazamiento con un dedo, <strong>zoom con pellizco de dos dedos</strong>, minimapa táctil y zonas táctiles ampliadas (≥ 44px) sin conflictos de scroll.',
            'Botón <strong>Caja Escuadrón</strong> para seleccionar hasta 10 unidades sin clic derecho ni teclado, más <strong>construcción táctil en dos pasos</strong> (arrastrar vista previa + Confirmar / Múltiple / Cancelar).',
            'Botón de <strong>Pantalla Completa</strong> sincronizado con <code>F11</code>/<code>Esc</code> en menú, sala y partida, con <code>manifest.json</code> PWA y soporte <code>100dvh</code> para tablets.',
          ],
        },
      },
      {
        version: 'v2.2.0',
        date: '2026-12-12',
        latest: false,
        tag: { en: 'i18n & Release Info', zh: '多语言与版本日志', es: 'Idiomas y Versiones' },
        title: {
          en: 'Trilingual Support (EN / 中文 / ES) & Release Notes',
          zh: '全程序三语支持（中 / 英 / 西）与版本更新日志',
          es: 'Soporte Trilingüe (EN / 中文 / ES) y Notas de Versión',
        },
        items: {
          en: [
            'Added live <strong>English / Simplified Chinese / Spanish</strong> switcher in the Main Menu, Multiplayer Lobby, and In-Game HUD (persisted in browser storage & supports <code>?lang=zh|es|en</code>).',
            'Translated all 10 clans, 12 buildings, 11 unit types, 5-tab Rules &amp; Perks Codex, popups, terrain inspector, floating texts, and victory/defeat screens.',
            'Added clickable <strong>Version Badge</strong> &amp; <strong>Release Notes</strong> changelog modal plus GitHub Pages / Render deployment configuration.',
          ],
          zh: [
            '在主菜单、多人联机大厅与局内左上角 HUD 新增 <strong>EN / 中文 / ES</strong> 实时语言切换（自动保存偏好，支持 <code>?lang=zh|es|en</code>，局内切换不中断对局）。',
            '完整本地化 10 大文明特性、12 种建筑、11 种作战单位、帝国宝典 5 个标签页、操作弹窗、地形检视器、飘字提示与胜负结算界面。',
            '新增版本号标识、<strong>版本说明与更新日志</strong>弹窗，以及 GitHub Pages / Render 一键部署配置。',
          ],
          es: [
            'Se añadió selector en vivo <strong>EN / 中文 / ES</strong> en el Menú Principal, Sala Multijugador y HUD en partida (guardado automático y soporte para <code>?lang=zh|es|en</code>).',
            'Traducción completa de las 10 civilizaciones, 12 edificios, 11 unidades, Códice de 5 pestañas, menús emergentes, terrenos y pantallas de victoria/derrota.',
            'Se incorporó insignia de versión, modal de <strong>Notas de Versión</strong> y configuración de despliegue para GitHub Pages / Render.',
          ],
        },
      },
      {
        version: 'v2.1.0',
        date: '2026-12-12',
        latest: false,
        tag: { en: '2.5D Remaster', zh: '2.5D 画质与性能重构', es: 'Remaster 2.5D' },
        title: {
          en: 'Commercial 2.5D Renderer, Silhouettes & Combat Animation Overhaul',
          zh: '商业级 2.5D 渲染管线、高识别度建筑与单位战斗动画重构',
          es: 'Motor 2.5D, Siluetas de Edificios y Animaciones de Combate',
        },
        items: {
          en: [
            'Built <strong>32×32 offscreen terrain chunk cache</strong> with seamless smooth meadow noise, 45° top-left elevation bevel shadows, shoreline foam, and feathered Fog of War.',
            'Redesigned all <strong>12 buildings</strong> with distinct 2× supersampled 2.5D silhouettes (Castle Keep, Windmill Farm, A-Frame Mine, Doric Agoge, Ivory-Tusk Gatehouse, Onion-Dome Mosque, etc.), waving banners, and live damage cracks/smoke/fire (&lt;60% &amp; &lt;30% HP).',
            'Upgraded all <strong>11 unit visuals</strong> with multi-frame Idle/Move/Attack poses, luminous Hit Flash + micro-shake, pooled particles, slash arcs, parabolic arrows, Priest conversion beams, and a <code>10×10</code> spatial grid for smooth 600-unit battles.',
          ],
          zh: [
            '全新 <strong>32×32 离屏地形 Chunk 缓存</strong>，加入无缝双线性草地纹理、左上 45° 高地立体坡面阴影、水岸浅滩浪花与羽化战争迷雾。',
            '重构全部 <strong>12 种建筑</strong> 2× 超采样 2.5D 立体剪影（石砌城堡、风车农田、A 字井架矿场、大理石演武场、象牙门楼、洋葱穹顶清真寺等），支持飘动旗帜及 <code>&lt;60%</code> 裂纹灰烟、<code>&lt;30%</code> 烈焰特效。',
            '升级全部 <strong>11 种单位</strong>多帧待机/移动/攻击动作、受击闪白与微抖、对象池粒子/刀光/抛物线箭矢/牧师转化光柱，以及 <code>10×10</code> 空间网格寻敌加速。',
          ],
          es: [
            'Nuevo <strong>caché de terreno por bloques 32×32</strong> con praderas suaves, relieve de altitud a 45°, espuma costera y niebla de guerra difuminada.',
            'Rediseño 2.5D de los <strong>12 edificios</strong> con siluetas inconfundibles, banderas ondeantes y grietas/humo/fuego dinámico según daño (&lt;60% y &lt;30% HP).',
            'Animaciones multiframe para las <strong>11 unidades</strong> (reposo, marcha, ataque, destello al impacto), partículas en pool, arcos de corte, flechas parabólicas y cuadrícula espacial <code>10×10</code>.',
          ],
        },
      },
      {
        version: 'v2.0.0',
        date: '2026-12-11',
        latest: false,
        tag: { en: 'Multiplayer', zh: '多人联机', es: 'Multijugador' },
        title: {
          en: '10-Player WebSocket Lobbies, Team Mode & Rules Codex',
          zh: '10 人联机大厅、组队同盟模式与帝国宝典',
          es: 'Salas para 10 Jugadores, Modo Equipos y Códice',
        },
        items: {
          en: [
            'Added live WebSocket <strong>Multiplayer Lobbies</strong> with 6-character join codes supporting up to <strong>10 simultaneous players</strong> and AI slot filling.',
            'Added <strong>Team Mode</strong> with allied shared vision, zero friendly fire, and team victory conditions.',
            'Added dual troop orders (<strong>Go</strong>: fight on way vs <strong>Attack</strong>: rush destination), escalating AI attack waves, 5 Food / 20s farming, and the 5-tab <strong>Rules &amp; Perks</strong> guide.',
          ],
          zh: [
            '新增基于 WebSocket 的<strong>多人联机大厅</strong>与 6 位房间码，支持最多 <strong>10 人同局</strong>及 AI 自动补位。',
            '新增<strong>组队模式</strong>：同盟互不伤害、共享战争迷雾视野并共同判定胜负。',
            '新增部队双指令（<strong>前往</strong>沿途交战 / <strong>强攻目标点</strong>直冲目的地）、递增 AI 进攻波次、农田 3 倍产速与五页<strong>规则与文明特性</strong>宝典。',
          ],
          es: [
            'Salas <strong>Multijugador</strong> con códigos de 6 caracteres para hasta <strong>10 jugadores</strong> simultáneos y relleno con IA.',
            '<strong>Modo Equipos</strong> con visión compartida, sin fuego amigo y victoria aliada.',
            'Órdenes duales (<strong>Ir</strong> y <strong>Atacar</strong>), oleadas progresivas de IA, granjas mejoradas y Códice de <strong>Reglas y Ventajas</strong>.',
          ],
        },
      },
      {
        version: 'v1.5.0',
        date: '2026-12-11',
        latest: false,
        tag: { en: '10 Civilizations', zh: '十大文明', es: '10 Civilizaciones' },
        title: {
          en: '10 Distinct Clans, Exclusive Buildings & Unique Units',
          zh: '十大文明特色、专属建筑与特色兵种实装',
          es: '10 Civilizaciones, Edificios y Unidades Únicas',
        },
        items: {
          en: [
            'Implemented unique perks for all 10 societies: <strong>China</strong> (2× Farm/Mine), <strong>France</strong> (Armored Knight), <strong>England</strong> (no water slow), <strong>India</strong> (+7 Hut pop / 170 cap), <strong>Egypt</strong> (2s Undead Mummy), <strong>Rome</strong> (Cart Grounds &amp; Chariot), <strong>Greece</strong> (Agoge &amp; 8+ Spartan Phalanx), <strong>Mali</strong> (Elephant Rider), <strong>Mongolia</strong> (Mounted Archers &amp; -5 Cav upkeep), and <strong>Persia</strong> (Mosque &amp; Priest conversion).',
            'Balanced counter triangle (+5 bonus damage) and per-station 1-villager training limits.',
          ],
          zh: [
            '实装全部 10 大文明专属机制：<strong>中国</strong>双倍产粮产铁、<strong>法兰西</strong>重甲骑士、<strong>英格兰</strong>无视水域减速、<strong>印度</strong>小屋+7与170上限、<strong>埃及</strong>2秒亡灵木乃伊、<strong>罗马</strong>双马战车、<strong>希腊</strong>斯巴达8+方阵、<strong>马里</strong>重装战象、<strong>蒙古</strong>骑射手与低维护骑兵、<strong>波斯</strong>牧师招降。',
            '实装步/弓/骑三角克制加伤与单军事建筑限训 1 人规则。',
          ],
          es: [
            'Ventajas únicas para las 10 civilizaciones: <strong>China</strong>, <strong>Francia</strong> (Caballero), <strong>Inglaterra</strong>, <strong>India</strong>, <strong>Egipto</strong> (Momia 2s), <strong>Roma</strong> (Carro), <strong>Grecia</strong> (Espartanos), <strong>Malí</strong> (Elefante), <strong>Mongolia</strong> (Arquero Montado) y <strong>Persia</strong> (Sacerdote).',
            'Triángulo de contraataque (+5 daño) y entrenamiento limitado a 1 aldeano por edificio.',
          ],
        },
      },
      {
        version: 'v1.0.0',
        date: '2026-12-10',
        latest: false,
        tag: { en: 'Foundation', zh: '基础版本', es: 'Base Inicial' },
        title: {
          en: 'Core 2D Strategy Engine, World Generator & Squad Controls',
          zh: '核心 2D 即时战略框架、世界生成与编队系统',
          es: 'Motor Base 2D, Generador de Mapas y Escuadrones',
        },
        items: {
          en: [
            'Built Main Menu skirmish setup, 6 procedural map types (Plains, Hills, Mountain, Forest, Rivers, Swamps), 6 elevation levels, Minimap POV jump, and Fog of War.',
            'Built Villager gathering, tree regeneration, Hut/Farm/Mine/Base/Military buildings, Archer Towers, right-click box selection &amp; Squad hotkeys (1–9, 0), upkeep &amp; starvation, and Victory/Defeat screens.',
          ],
          zh: [
            '搭建主菜单遭遇战配置、6 种程序化地图（平原/丘陵/山脉/森林/河流/沼泽）、6 级海拔系统、右上角小地图瞬移视角与战争迷雾。',
            '实现村民采木采果、森林再生、全套基础建筑与箭塔、右键框选与 1–10 编队快捷键、每分钟粮铁消耗与胜负结算闭环。',
          ],
          es: [
            'Menú principal de escaramuza, 6 tipos de mapa procedurales, 6 niveles de altitud, Minimapa interactivo y Niebla de Guerra.',
            'Recolección, edificios básicos y Torres de Arqueros, selección con clic derecho, Escuadrones (1–9, 0), mantenimiento y condiciones de victoria.',
          ],
        },
      },
    ];

    const lang = currentLang;
    return RELEASES.map((rel) => {
      const title = rel.title[lang] || rel.title.en;
      const tag = rel.tag[lang] || rel.tag.en;
      const items = (rel.items[lang] || rel.items.en).map((li) => `<li>${li}</li>`).join('');
      const latestPill = rel.latest
        ? `<span class="release-latest-pill">${escapeHtml(t('release_latest'))}</span>`
        : '';
      return `
        <article class="release-card${rel.latest ? ' is-latest' : ''}">
          <div class="release-card-head">
            <div class="release-ver-group">
              <span class="release-ver-badge">${escapeHtml(rel.version)}</span>
              ${latestPill}
              <span class="release-tag-chip">${escapeHtml(tag)}</span>
            </div>
            <span class="release-date">${escapeHtml(rel.date)}</span>
          </div>
          <h3 class="release-card-title">${escapeHtml(title)}</h3>
          <ul class="rules-list">${items}</ul>
        </article>
      `;
    }).join('');
  }

  // Bind any language switcher buttons automatically on DOM ready
  function bindLanguageButtons() {
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      if (btn.dataset.i18nBound) return;
      btn.dataset.i18nBound = '1';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.currentTarget.blur();
        const lang = btn.dataset.lang;
        if (lang) setLang(lang);
      });
    });
    applyDom();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindLanguageButtons);
  } else {
    setTimeout(bindLanguageButtons, 0);
  }

  return {
    SUPPORTED,
    getLang,
    setLang,
    subscribe,
    t,
    format,
    applyDom,
    bindLanguageButtons,
    gameModeLabel,
    gameModeDesc,
    gameModeTag,
    gameModeSummary,
    gameModeSpecs,
    worldSizeLabel,
    worldSizeDesc,
    difficultyLabel,
    difficultyDesc,
    mapTypeLabel,
    mapTypeDesc,
    colorName,
    societyName,
    societyRegion,
    societyPerk,
    buildingName,
    buildingSummary,
    unitName,
    unitCounterNote,
    costText,
    terrainLabel,
    terrainDetail,
    getClanDetailedPerks,
    getRulesHtml,
    getReleaseNotesHtml,
  };
})();
