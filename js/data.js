/**
 * Static configuration data for the Main Menu.
 * Purely structural & visual metadata — no gameplay mechanics yet.
 */
window.AOE_DATA = (function () {
  const APP_VERSION = 'v3.6.0';
  const MAX_PLAYERS = 10;
  const MIN_PLAYERS = 1;

  const PLAYER_COLORS = [
    { id: 'blue',   name: 'Royal Blue',   hex: '#2b6cb0' },
    { id: 'red',    name: 'Crimson',      hex: '#c53030' },
    { id: 'green',  name: 'Emerald',      hex: '#2f855a' },
    { id: 'gold',   name: 'Imperial Gold',hex: '#d69e2e' },
    { id: 'teal',   name: 'Aegean Teal',  hex: '#2c7a7b' },
    { id: 'purple', name: 'Tyrian Purple',hex: '#6b46c1' },
    { id: 'orange', name: 'Saffron',      hex: '#dd6b20' },
    { id: 'silver', name: 'Iron Silver',  hex: '#718096' },
    { id: 'rose',   name: 'Rose Crimson', hex: '#d53f8c' },
    { id: 'azure',  name: 'Sky Azure',    hex: '#0284c7' },
  ];

  // 4x finer tile resolution (2x width × 2x height) scaled from classic Age of Empires II maps
  const WORLD_SIZES = [
    { id: 'small',  label: 'Small',  desc: '240 × 240 tiles', tiles: 240, gridBars: 2 },
    { id: 'medium', label: 'Medium', desc: '336 × 336 tiles', tiles: 336, gridBars: 3 },
    { id: 'big',    label: 'Big',    desc: '440 × 440 tiles', tiles: 440, gridBars: 4 },
  ];

  const GAME_MODES = [
    {
      id: 'classic',
      label: 'Classic',
      desc: '1 Base · 2 Villagers · 50 Food',
    },
    {
      id: 'deathmatch',
      label: 'Deathmatch',
      desc: '10 Huts · 10 Villagers · 1000W · 2000I · 1000F · 500G',
    },
    {
      id: 'revolution',
      label: 'Revolution',
      desc: '1 vs All · Boss: 300 Pop · ½ Build Time · N× Res · +20 Troop HP',
    },
  ];

  const AI_DIFFICULTIES = [
    { id: 'easy',   label: 'Easy',   desc: 'Relaxed pace',   tier: 1 },
    { id: 'medium', label: 'Medium', desc: 'Standard challenge', tier: 2 },
    { id: 'hard',   label: 'Hard',   desc: 'Relentless foe', tier: 3 },
  ];

  const MAP_TYPES = [
    {
      id: 'hills',
      label: 'Hills',
      desc: 'Rolling elevations and open valleys',
      svg: `<svg viewBox="0 0 120 68" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="sky-hills" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#2c3e4c"/>
            <stop offset="100%" stop-color="#5d6f5b"/>
          </linearGradient>
        </defs>
        <rect width="120" height="68" fill="url(#sky-hills)"/>
        <circle cx="95" cy="16" r="7" fill="#e8c97a" opacity="0.75"/>
        <path d="M0 52 Q26 26 58 44 T120 38 L120 68 L0 68 Z" fill="#4f6d41"/>
        <path d="M0 58 Q38 36 74 52 T120 48 L120 68 L0 68 Z" fill="#6b8a4e"/>
        <path d="M0 64 Q45 50 92 60 T120 56 L120 68 L0 68 Z" fill="#3b5431"/>
      </svg>`,
    },
    {
      id: 'mountain',
      label: 'Mountain',
      desc: 'Towering peaks and narrow passes',
      svg: `<svg viewBox="0 0 120 68" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="sky-mtn" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1f2937"/>
            <stop offset="100%" stop-color="#4b5563"/>
          </linearGradient>
        </defs>
        <rect width="120" height="68" fill="url(#sky-mtn)"/>
        <polygon points="8,68 42,16 76,68" fill="#4a5058"/>
        <polygon points="42,16 33,31 42,27 51,31" fill="#e5e7eb"/>
        <polygon points="46,68 84,12 120,68" fill="#606770"/>
        <polygon points="84,12 74,28 84,24 94,29" fill="#f3f4f6"/>
        <polygon points="-10,68 20,34 52,68" fill="#374151"/>
        <polygon points="62,68 98,32 130,68" fill="#374151"/>
      </svg>`,
    },
    {
      id: 'forest',
      label: 'Forest',
      desc: 'Dense timberlands and hidden glades',
      svg: `<svg viewBox="0 0 120 68" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="120" height="68" fill="#1e3124"/>
        <rect y="46" width="120" height="22" fill="#2c4932"/>
        <g fill="#26472c">
          <polygon points="16,18 4,48 28,48"/>
          <polygon points="42,12 27,48 57,48"/>
          <polygon points="74,16 59,48 89,48"/>
          <polygon points="104,14 90,48 118,48"/>
        </g>
        <g fill="#3a6b3e">
          <polygon points="28,24 16,54 40,54"/>
          <polygon points="58,20 44,56 72,56"/>
          <polygon points="88,24 74,54 102,54"/>
        </g>
        <g fill="#4a3525">
          <rect x="26" y="54" width="4" height="8"/>
          <rect x="56" y="56" width="4" height="8"/>
          <rect x="86" y="54" width="4" height="8"/>
        </g>
      </svg>`,
    },
    {
      id: 'rivers',
      label: 'Rivers',
      desc: 'Winding waterways and fertile banks',
      svg: `<svg viewBox="0 0 120 68" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <rect width="120" height="68" fill="#4c6b42"/>
        <path d="M0 16 Q35 12 60 22 T120 14 L120 0 L0 0 Z" fill="#3b5633"/>
        <path d="M-4 46 C26 24, 52 54, 84 30 C100 18, 112 22, 124 18 L124 38 C108 42, 98 38, 82 48 C50 68, 24 44, -4 62 Z" fill="#2b6cb0"/>
        <path d="M4 50 C28 34, 52 56, 82 36 C96 26, 108 28, 118 26" fill="none" stroke="#90cdf4" stroke-width="1.5" stroke-dasharray="6 5" opacity="0.7"/>
      </svg>`,
    },
    {
      id: 'swamps',
      label: 'Swamps',
      desc: 'Misty marshes and murky shallows',
      svg: `<svg viewBox="0 0 120 68" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="sky-swamp" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#222d2a"/>
            <stop offset="100%" stop-color="#3c4d41"/>
          </linearGradient>
        </defs>
        <rect width="120" height="68" fill="url(#sky-swamp)"/>
        <ellipse cx="36" cy="54" rx="34" ry="9" fill="#2b4542"/>
        <ellipse cx="88" cy="58" rx="30" ry="8" fill="#243b38"/>
        <path d="M0 44 Q30 38 60 46 T120 42 L120 50 Q84 54 48 48 T0 52 Z" fill="#44583c"/>
        <g stroke="#2a3824" stroke-width="2" stroke-linecap="round">
          <line x1="18" y1="48" x2="16" y2="30"/>
          <line x1="23" y1="48" x2="25" y2="34"/>
          <line x1="94" y1="46" x2="92" y2="28"/>
          <line x1="100" y1="46" x2="103" y2="32"/>
        </g>
        <path d="M10 34 Q40 28 70 34 T115 30" fill="none" stroke="#a7b8a8" stroke-width="2" opacity="0.35"/>
      </svg>`,
    },
    {
      id: 'plains',
      label: 'Plains',
      desc: 'Open grasslands and gentle terrain',
      svg: `<svg viewBox="0 0 120 68" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="sky-plains" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#355066"/>
            <stop offset="100%" stop-color="#7c9684"/>
          </linearGradient>
        </defs>
        <rect width="120" height="68" fill="url(#sky-plains)"/>
        <circle cx="26" cy="18" r="6" fill="#f3d78a" opacity="0.8"/>
        <path d="M0 40 Q40 36 80 41 T120 39 L120 68 L0 68 Z" fill="#6f914f"/>
        <path d="M0 50 Q50 47 95 51 T120 49 L120 68 L0 68 Z" fill="#5e7f42"/>
        <path d="M0 59 Q60 57 120 60 L120 68 L0 68 Z" fill="#4f6e37"/>
      </svg>`,
    },
  ];

  const SOCIETIES = [
    {
      id: 'china',
      name: 'China',
      region: 'East Asia',
      perk: 'Farms & Mines produce 2× resources',
      accent: '#c53030',
      emblem: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="#7f1d1d" stroke="#e8c97a" stroke-width="2"/>
        <path d="M11 26 L29 26 M13 21 L27 21 M15 15 Q20 11 25 15 M20 11 L20 29" stroke="#f6e09e" stroke-width="2" fill="none" stroke-linecap="round"/>
        <path d="M9 17 Q20 12 31 17" stroke="#e8c97a" stroke-width="1.8" fill="none"/>
      </svg>`,
    },
    {
      id: 'france',
      name: 'France',
      region: 'Western Europe',
      perk: 'Unique unit: Armored Knight (250 HP)',
      accent: '#2b6cb0',
      emblem: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="#1e3a8a" stroke="#e8c97a" stroke-width="2"/>
        <path d="M20 9 C23 15, 22 21, 20 26 C18 21, 17 15, 20 9 Z" fill="#f6e09e"/>
        <path d="M20 23 C14 21, 11 16, 13 13 C16 14, 18 18, 20 23 Z" fill="#f6e09e"/>
        <path d="M20 23 C26 21, 29 16, 27 13 C24 14, 22 18, 20 23 Z" fill="#f6e09e"/>
        <rect x="14" y="24" width="12" height="2.4" rx="1" fill="#e8c97a"/>
        <path d="M20 26 L17 31 L23 31 Z" fill="#f6e09e"/>
      </svg>`,
    },
    {
      id: 'england',
      name: 'England',
      region: 'British Isles',
      perk: 'No movement slowdown in water',
      accent: '#b91c1c',
      emblem: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="#991b1b" stroke="#e8c97a" stroke-width="2"/>
        <path d="M11 26 L13 15 L17 20 L20 12 L23 20 L27 15 L29 26 Z" fill="#f6e09e"/>
        <rect x="11" y="27" width="18" height="2.5" rx="1" fill="#e8c97a"/>
      </svg>`,
    },
    {
      id: 'india',
      name: 'India',
      region: 'South Asia',
      perk: 'Huts grant +7 pop · 170 max pop cap',
      accent: '#dd6b20',
      emblem: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="#9c4221" stroke="#e8c97a" stroke-width="2"/>
        <circle cx="20" cy="20" r="9" fill="none" stroke="#f6e09e" stroke-width="2"/>
        <circle cx="20" cy="20" r="2.5" fill="#f6e09e"/>
        <g stroke="#f6e09e" stroke-width="1.5">
          <line x1="20" y1="11" x2="20" y2="29"/>
          <line x1="11" y1="20" x2="29" y2="20"/>
          <line x1="13.6" y1="13.6" x2="26.4" y2="26.4"/>
          <line x1="26.4" y1="13.6" x2="13.6" y2="26.4"/>
        </g>
      </svg>`,
    },
    {
      id: 'egypt',
      name: 'Egypt',
      region: 'North Africa',
      perk: 'Slain troops fight 2s extra as Mummies',
      accent: '#d69e2e',
      emblem: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="#744210" stroke="#e8c97a" stroke-width="2"/>
        <circle cx="20" cy="14" r="4.5" fill="none" stroke="#f6e09e" stroke-width="2.2"/>
        <line x1="20" y1="18.5" x2="20" y2="31" stroke="#f6e09e" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="14" y1="22.5" x2="26" y2="22.5" stroke="#f6e09e" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`,
    },
    {
      id: 'rome',
      name: 'Rome',
      region: 'Mediterranean',
      perk: 'Cart Grounds · Fast 300 HP Chariots',
      accent: '#9b2c2c',
      emblem: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="#63171b" stroke="#e8c97a" stroke-width="2"/>
        <path d="M12 28 C10 20, 12 13, 17 11" fill="none" stroke="#f6e09e" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M28 28 C30 20, 28 13, 23 11" fill="none" stroke="#f6e09e" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M15 26 L20 13 L25 26 M17 22 L23 22" fill="none" stroke="#f6e09e" stroke-width="2" stroke-linecap="round"/>
      </svg>`,
    },
    {
      id: 'greece',
      name: 'Greece',
      region: 'Aegean',
      perk: 'Agoge · Spartans (+50 HP when 8+)',
      accent: '#2c7a7b',
      emblem: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="#1d4044" stroke="#e8c97a" stroke-width="2"/>
        <rect x="11" y="12" width="18" height="2.6" fill="#f6e09e"/>
        <rect x="11" y="26.4" width="18" height="2.6" fill="#f6e09e"/>
        <line x1="14.5" y1="15" x2="14.5" y2="26" stroke="#f6e09e" stroke-width="2.2"/>
        <line x1="20" y1="15" x2="20" y2="26" stroke="#f6e09e" stroke-width="2.2"/>
        <line x1="25.5" y1="15" x2="25.5" y2="26" stroke="#f6e09e" stroke-width="2.2"/>
      </svg>`,
    },
    {
      id: 'mali',
      name: 'Mali',
      region: 'West Africa',
      perk: 'Elephant Training · 400 HP Elephant Riders',
      accent: '#b7791f',
      emblem: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="#5f370e" stroke="#e8c97a" stroke-width="2"/>
        <polygon points="20,9 29,20 20,31 11,20" fill="none" stroke="#f6e09e" stroke-width="2"/>
        <circle cx="20" cy="20" r="3.5" fill="#f6e09e"/>
      </svg>`,
    },
    {
      id: 'mongolia',
      name: 'Mongolia',
      region: 'Eurasian Steppe',
      perk: 'No Melee · Mounted Archers · -5 Cav upkeep',
      accent: '#2f855a',
      emblem: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="#1c4532" stroke="#e8c97a" stroke-width="2"/>
        <circle cx="20" cy="22" r="6" fill="none" stroke="#f6e09e" stroke-width="2"/>
        <path d="M13 24 A8 8 0 0 0 27 24" fill="none" stroke="#e8c97a" stroke-width="2"/>
        <path d="M20 9 C22 12, 22 14, 20 16 C18 14, 18 12, 20 9 Z" fill="#f6e09e"/>
      </svg>`,
    },
    {
      id: 'persia',
      name: 'Persia',
      region: 'Near East',
      perk: 'Mosque · Priests convert slain enemies',
      accent: '#6b46c1',
      emblem: `<svg viewBox="0 0 40 40" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <circle cx="20" cy="20" r="17" fill="#44337a" stroke="#e8c97a" stroke-width="2"/>
        <circle cx="20" cy="20" r="5" fill="#f6e09e"/>
        <g stroke="#f6e09e" stroke-width="1.8" stroke-linecap="round">
          <line x1="20" y1="9" x2="20" y2="12"/>
          <line x1="20" y1="28" x2="20" y2="31"/>
          <line x1="9" y1="20" x2="12" y2="20"/>
          <line x1="28" y1="20" x2="31" y2="20"/>
          <line x1="12.2" y1="12.2" x2="14.5" y2="14.5"/>
          <line x1="25.5" y1="25.5" x2="27.8" y2="27.8"/>
          <line x1="27.8" y1="12.2" x2="25.5" y2="14.5"/>
          <line x1="14.5" y1="25.5" x2="12.2" y2="27.8"/>
        </g>
      </svg>`,
    },
  ];

  const BUILDINGS = [
    {
      id: 'hut',
      name: 'Hut',
      woodCost: 20,
      maxHp: 320,
      radius: 1.0,
      popBonus: 5,
      summary: '+5 Max Population (cap 150)',
    },
    {
      id: 'farm',
      name: 'Farm',
      woodCost: 20,
      maxHp: 280,
      radius: 1.0,
      summary: 'Villager produces 5 Food / 20s',
    },
    {
      id: 'mine',
      name: 'Iron Mine',
      woodCost: 50,
      maxHp: 440,
      radius: 1.0,
      summary: 'Villager generates 1 Iron / sec',
    },
    {
      id: 'gold_mine',
      name: 'Gold Mine',
      woodCost: 50,
      ironCost: 0,
      maxHp: 440,
      radius: 1.0,
      summary: 'Trains Miner (10s · Mines Gold Mountains)',
    },
    {
      id: 'base',
      name: 'Base',
      woodCost: 1000,
      maxHp: 1200,
      radius: 2.15,
      summary: 'Spawns villagers (5s each)',
    },
    {
      id: 'training_grounds',
      name: 'Training Grounds',
      woodCost: 50,
      ironCost: 0,
      maxHp: 520,
      radius: 1.0,
      forbiddenSocieties: ['mongolia'],
      summary: 'Trains Melee troop (10s · 10 Iron)',
    },
    {
      id: 'archery_academy',
      name: 'Archery Academy',
      woodCost: 100,
      ironCost: 0,
      maxHp: 520,
      radius: 1.0,
      summary: 'Trains Archer (15s · 15 Iron)',
    },
    {
      id: 'horse_field',
      name: 'Horse Field',
      woodCost: 100,
      ironCost: 0,
      maxHp: 560,
      radius: 1.0,
      summary: 'Trains Cavalry (15s · 15 Iron · 20 Gold · 2 Pop)',
    },
    {
      id: 'archer_tower',
      name: 'Archer Tower',
      woodCost: 50,
      ironCost: 30,
      maxHp: 640,
      radius: 1.0,
      attack: 4.5,
      range: 5.0,
      attackCooldown: 1.1,
      summary: 'Defense tower (4.5 Dmg · 5-tile range)',
    },
    {
      id: 'wall',
      name: 'Wall',
      woodCost: 5,
      ironCost: 5,
      maxHp: 100,
      radius: 0.5,
      buildDuration: 1.0,
      noVillagerNeeded: true,
      continuousPlace: true,
      summary: '1-tile stone wall (1s · No villager · 100 HP)',
    },
    {
      id: 'cart_grounds',
      name: 'Cart Grounds',
      woodCost: 200,
      ironCost: 50,
      maxHp: 600,
      radius: 1.0,
      societyId: 'rome',
      summary: 'Rome · Trains Chariot (30s · 20 Gold · 3 Pop)',
    },
    {
      id: 'agoge',
      name: 'Agoge',
      woodCost: 200,
      ironCost: 50,
      maxHp: 600,
      radius: 1.0,
      societyId: 'greece',
      summary: 'Greece · Trains Spartan (30s · 20 Gold · 2 Pop)',
    },
    {
      id: 'elephant_training',
      name: 'Elephant Training',
      woodCost: 200,
      ironCost: 50,
      maxHp: 600,
      radius: 1.0,
      societyId: 'mali',
      summary: 'Mali · Trains Elephant Rider (40s · 20 Gold · 5 Pop)',
    },
    {
      id: 'mosque',
      name: 'Mosque',
      woodCost: 200,
      ironCost: 50,
      maxHp: 600,
      radius: 1.0,
      societyId: 'persia',
      summary: 'Persia · Trains Priest (60s · 20 Gold · Converts slain)',
    },
  ];

  const UNIT_TYPES = {
    villager: {
      id: 'villager',
      name: 'Villager',
      maxHp: 45,
      speed: 3.8,
      attack: 0,
      range: 0,
      attackCooldown: 1.0,
      popCost: 1,
      ironCost: 0,
      goldCost: 0,
      ironUpkeep: 0,
      trainTime: 0,
    },
    miner: {
      id: 'miner',
      name: 'Miner',
      maxHp: 55,
      speed: 3.8,
      attack: 0,
      range: 0,
      attackCooldown: 1.0,
      popCost: 1,
      ironCost: 0,
      goldCost: 0,
      ironUpkeep: 0,
      trainTime: 10.0,
      counterNote: 'Mines Gold Mountains (+5 Gold / trip)',
    },
    melee: {
      id: 'melee',
      name: 'Melee Troop',
      maxHp: 100,
      speed: 4.1,
      attack: 7.5,
      range: 1.45,
      attackCooldown: 1.0,
      popCost: 1,
      ironCost: 10,
      goldCost: 0,
      ironUpkeep: 10,
      trainTime: 10.0,
      counterNote: '+2.5 dmg vs Archers',
    },
    archer: {
      id: 'archer',
      name: 'Archer',
      maxHp: 75,
      speed: 4.1,
      attack: 6,
      range: 3.0,
      attackCooldown: 1.1,
      popCost: 1,
      ironCost: 15,
      goldCost: 0,
      ironUpkeep: 10,
      trainTime: 15.0,
      counterNote: '+2.5 dmg vs Cavalry',
    },
    cavalry: {
      id: 'cavalry',
      name: 'Cavalry',
      maxHp: 200,
      speed: 4.9,
      attack: 10,
      range: 1.6,
      attackCooldown: 1.05,
      popCost: 2,
      ironCost: 15,
      goldCost: 20,
      ironUpkeep: 10,
      trainTime: 15.0,
      counterNote: '+2.5 dmg vs Melee & Villagers',
    },
    knight: {
      id: 'knight',
      name: 'Knight',
      societyId: 'france',
      maxHp: 250,
      speed: 4.5, // Slower than cavalry (4.9), faster than melee (4.1)
      attack: 12,
      range: 1.6,
      attackCooldown: 1.05,
      popCost: 2,
      ironCost: 20,
      goldCost: 20,
      ironUpkeep: 25, // Base 10 + 15 extra iron/min
      trainTime: 20.0,
      counterNote: 'Armored · +2.5 vs Melee & Villagers',
    },
    chariot: {
      id: 'chariot',
      name: 'Chariot',
      societyId: 'rome',
      maxHp: 300,
      speed: 5.5, // Faster than cavalry (4.9)
      attack: 12.5,
      range: 1.75,
      attackCooldown: 1.0,
      popCost: 3,
      ironCost: 25,
      goldCost: 20,
      ironUpkeep: 40, // Base 10 + 30 extra iron/min
      trainTime: 30.0,
      counterNote: '+6 dmg vs Melee · +2.5 vs Villagers',
    },
    spartan: {
      id: 'spartan',
      name: 'Spartan',
      societyId: 'greece',
      maxHp: 200, // +50 HP when 8+ Spartans active
      speed: 4.2,
      attack: 11, // More damage than melee troops (7.5)
      range: 1.5,
      attackCooldown: 1.0,
      popCost: 2,
      ironCost: 20,
      goldCost: 20,
      ironUpkeep: 20,
      trainTime: 30.0,
      counterNote: '+2.5 vs Archers · +50 HP at 8+ Spartans',
    },
    elephant_rider: {
      id: 'elephant_rider',
      name: 'Elephant Rider',
      societyId: 'mali',
      maxHp: 400, // Double cavalry HP (200 x 2)
      speed: 2.7, // Very slow
      attack: 20, // Double cavalry damage (10 x 2)
      range: 1.85,
      attackCooldown: 1.15,
      popCost: 5,
      ironCost: 35,
      goldCost: 20,
      ironUpkeep: 50,
      trainTime: 40.0,
      counterNote: '2× Cav HP & Dmg · +2.5 vs Melee',
    },
    priest: {
      id: 'priest',
      name: 'Priest',
      societyId: 'persia',
      maxHp: 50, // Low HP
      speed: 3.7,
      attack: 0.5, // Halved damage (still triggers 30s conversion mark)
      range: 4.0,
      attackCooldown: 1.1,
      popCost: 1,
      ironCost: 25,
      goldCost: 20,
      ironUpkeep: 30,
      trainTime: 60.0,
      counterNote: 'Converts slain enemies damaged within 30s',
    },
  };

  return {
    APP_VERSION,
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
  };
})();
