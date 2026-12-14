# Changelog — Age of Empires 3D (WebGL2 RTS)

All notable changes to this project are documented in this file.

## [v3.6.0] - 2026-12-13
### Added — Revolution Game Mode (1 vs All Boss)
- **Revolution 1-vs-All Mode & Roster Boss Picker (`js/data.js`, `js/state.js`, `js/menu.js`, `js/multiplayer.js`, `server.py`, `css/styles.css`, `js/i18n.js`)**: Added **Revolution** to the Game Mode selection modal across Singleplayer and 10-Player Multiplayer (WebRTC P2P + WebSocket LAN). Click the **👑 Boss / ⚔️ Rebel** button on any player or AI row to designate the one-man Boss team (`Team 1`) while all other players & AI automatically ally as Rebels (`Team 2`).
- **Boss Asymmetric Buffs (`js/gameSim.js`, `js/mapView.js`)**: The designated Revolution Boss starts with a **300 Population Cap**, builds all buildings in **half the time** (`5s` standard, `0.5s` walls, `2.5s` relocations), gains **N× resources** equal to the number of opposing players/AIs (`1v2 = 2×`, `1v3 = 3×`, `1v9 = 9×` across Wood, Berries, Farms, Iron Mines, and Gold Mountains), and grants **+20 extra HP** to every trained military troop (including Spartan Phalanx & Priest conversions).

## [v3.5.1] - 2026-12-13
### Fixed — Automatic Wall Detour Pathfinding (Villagers & Troops)
- **8-Directional Bounded Grid A* Around Walls (`js/gameSim.js`)**: Added zero-GC preallocated grid A* pathfinding (`findWallDetourPath`) with O(1) wall-tile hash indexing (`_wallTileMap`), strict no-corner-cutting on diagonals, line-of-sight string-pulling smoothing (`hasClearWallLOS`), and automatic cache invalidation on wall placement/destruction (`_wallRevision`). Villagers, Miners, and all Military Troops now smoothly route around long 3D wall lines, L/U corners, and through 1-tile gate gaps instead of getting stuck, while enemy troops automatically breach completely sealed enemy walls.

## [v3.5.0] - 2026-12-13
### Added — 1-Tile Stone Walls & Persistent Continuous Wall-Building Mode
- **1-Tile Stone Walls (`js/data.js`, `js/gameSim.js`, `js/engine3d/models3d.js`, `js/engine3d/entities3d.js`, `js/renderSprites.js`)**: Added the `wall` defensive structure available to all 10 civilizations (`1×1` tile footprint, `5 Wood · 5 Iron`, `100 HP`), with a sculpted 3D crenellated ashlar-stone wall model (up to 600 instanced walls, PBR masonry + Sobel normal relief), clean `1×1` placement outline/tooltip, and crisp 2.5D fallback sprite.
- **1-Second Self-Construction & Tactical Collision (`js/gameSim.js`)**: Walls automatically construct over `1.0s` without requiring or interrupting any villager (`selfConstructing: true`, synced in multiplayer via `sc`), block unit movement across walled tiles (with escape-outward safety if built on top of a unit), and cause blocked enemy troops to attack enemy walls automatically.
- **Persistent Wall-Building Mode (`js/mapView.js`, `js/i18n.js`)**: Selecting **Wall** keeps wall-building mode continuously active across placements without re-clicking the Build menu until the player explicitly clicks **Cancel** (or presses `Esc`). Updated EN / 中文 / ES localization, Rules & Perks Codex, and Release Notes.

## [v3.4.0] - 2026-12-13
### Added & Improved
- **Live Villager & Troop Training Progress Bars (`js/mapView.js`, `js/renderWorld.js`, `js/engine3d/entities3d.js`)**: Active Bases spawning villagers now render a crisp gold progress bar (`Villager XX%` + queue count) and military buildings / Gold Mines training troops or Miners render a bright cyan progress bar (`<Unit> XX%`) right above the building in both 3D WebGL2 and 2D modes. Also fixed 3D construction-rise scaling (`buildProgress / buildDuration`).
- **Full 3D Building Placement Preview (`js/mapView.js`, `js/engine3d/entities3d.js`)**: Fixed inverted `SIM.snapBuildingPos` arguments that hid the 3D ghost preview, and upgraded the preview to render the exact translucent 3D building silhouette + a 2×2 / 4×4 tile footprint grid and floating status pill (green valid with altitude badge, or crimson with exact block reason).
- **Same-Altitude Flat Ground Building Rule (`js/gameSim.js`, `js/i18n.js`)**: Updated `SIM.canPlaceBuilding` (and Deathmatch initial Hut placement) so every tile inside a building's footprint must share the exact same `world.elevation` level, rejecting slopes/uneven terrain cleanly for both players and AI (`Must build on flat ground (same altitude)`).

## [v3.3.0] - 2026-12-13
### Added — Age of Empires PBR Texture & Normal-Map Pipeline (Lift Tier)
- **Procedural PBR Albedo & Sobel Normal Atlas Generator (`js/engine3d/textures3d.js`)**: Zero-download singleton texture baker generating seamless, mipmapped, anisotropic-filtered 2×2 terrain atlases (Meadow Grass, Forest Floor Dirt, Stratified Cliff Rock, Riverbank Sand), 4×2 medieval architecture/unit detail + normal atlases (Ashlar Castle Masonry, Oak Timber Planks, Woven Golden Thatch, Overlapping Roof Shingles, Veined Classical Marble, Woven Banner Linen, Hammered Steel/Bronze Armor, Fractured Mineral Rock), and an evergreen pine-needle foliage map.
- **Multi-Layer Terrain Splatting, Water Caustics & Shoreline Foam (`js/engine3d/terrain3d.js`)**: Replaced the single sine wave with `textureGrad` multi-biome splatting + view-space normal perturbation (`perturbTerrNormal`), added animated water caustics & shoreline foam, and textured Gold Mountain granite with fractured mineral ore detail.
- **Zero-Slide Object-Space Triplanar Material Atlas (`js/engine3d/models3d.js`, `js/engine3d/entities3d.js`, `js/engine3d/viewport3d.js`)**: Added `aTexId` per part and pre-animation object-space box projection (`textureGrad` + `perturbEntNormal` + crevice roughness modulation) inside the shared instanced shader — adding dressed stone mortar, overlapping team-tinted roof shingles, oak planks, woven thatch, marble veins, linen weave, and hammered metal across all 13 buildings and 12 units with **0 extra draw calls** and zero texture sliding during GPU rigging.
- **Textured Pine Canopies (`js/engine3d/flora3d.js`)**: Added cylindrical evergreen bough & needle detail onto `treeMat`.

## [v3.2.1] - 2026-12-13
### Improved — Realistic 3D Gold Mines & Gold Mountain Outcrops
- **3D Gold Mine Building (`js/engine3d/models3d.js`, `js/engine3d/entities3d.js`)**: Rebuilt `geomGoldMine()` into a detailed deep-shaft gold mining camp with a gold-veined granite cut, timber-braced mine tunnel adit, hanging glowing miner's lantern, wooden-sleeper steel rail track, wheeled ore minecart brimming with gold nuggets, glowing masonry assay smelter (with aligned chimney smoke), refined gold bullion pallet, and fluttering team pennant.
- **4-Tile 3D Gold Mountain Outcrops (`js/engine3d/terrain3d.js`)**: Replaced the smooth sphere-and-cones deposit with craggy interlocking granite & dark slate boulder clusters, pale quartz veins, and faceted embedded metallic gold ore seams powered by per-vertex `aGoldMask` PBR material blending (matte rough granite vs. sunlit shimmering metallic gold, 0 extra draw calls).

## [v3.2.0] - 2026-12-13
### Added — Living 3D Diorama, GPU Vertex Rigging & Pooled Combat VFX (Lift Tier)
- **GPU Vertex-Shader Rigging (`js/engine3d/models3d.js`, `js/engine3d/entities3d.js`)**: Packed `aAnimData` (part group + pivot) into geometries and streamed per-instance `aAnimState` (`InstancedBufferAttribute`) so infantry legs stride, horse/elephant legs gallop, villagers/miners swing axes/pickaxes, warriors swing swords/spears/bows, Roman Chariot spoked wheels roll, banners/plumes/capes flutter in the wind, and Farm windmill sails spin continuously — all in **0 extra draw calls**.
- **Per-Vertex PBR Shading, Baked Contact AO & Rim Lighting (`js/engine3d/models3d.js`, `js/engine3d/viewport3d.js`)**: Added `aMatProps` (`roughness`, `metalness`, `emissive`) + vertical/ground-contact AO + cool-sky rim lighting so stone/thatch stay matte, steel armor/weapons & gold ingots glint specularly, and Hut windows, Gold Mine furnaces, Priest violet-gold orbs, and Mummy eyes emit warm/mystical glow.
- **Sculpted 13 Buildings & Dual-LOD (`LOD0`/`LOD1`) 12 Units (`js/engine3d/models3d.js`, `js/engine3d/entities3d.js`)**: Refined architectural trim across all 13 buildings (Base crenellations, Hut timber beams, Farm fences, Iron Mine cart & rails, Gold Mine furnace & chain, Barracks crossed swords, Stables water trough, Mali toron beams, Persian gilded balconies) and all 12 units with automatic distance-based `LOD0 / LOD1` switching and `visible = count > 0` draw-call skipping.
- **Instanced Biome Micro-Life & 4 Pooled 3D VFX Layers (`js/engine3d/flora3d.js`, `js/engine3d/entities3d.js`)**: Added 3-tier sculpted pines and distance-culled swaying grass tufts, meadow wildflowers, pebbles, and shoreline reeds inside 32×32 chunks; added zero-GC instanced pools for melee slash arcs, marching footstep dust, gentle Hut/Gold Mine chimney smoke, impact hit sparks, arrow trail streaks, Priest conversion light pillars, Mummy spectral auras, and active-training building pulses.

## [v3.1.0] - 2026-12-13
### Added — Full Feature Parity with Beta v2.9.0–v2.12.0 in WebGL2 3D
- **Game Mode Selection Button, Picker Modal & Deathmatch Mode (`index.html`, `css/styles.css`, `js/data.js`, `js/state.js`, `js/gameSim.js`, `js/menu.js`, `js/multiplayer.js`, `js/engine3d/entities3d.js`)**: Added the dedicated **Game Mode** button and picker modal in both the Main Menu and Multiplayer Lobby (synced live for up to 10 players) with **Classic** (`1 Base · 2 Villagers · 50 Food`) and **Deathmatch** (`1 Base + 10 completed Huts · 10 Villagers · 1,000 Wood · 2,000 Iron · 1,000 Food · 500 Gold` for every player & AI). Expanded 3D Hut `InstancedMesh` capacity to `300` for massive 10-player Deathmatch towns.
- **Direct Military Building Training & Unlimited Per-Type Army Scaling (`js/gameSim.js`, `js/mapView.js`)**: Clicking any owned 3D military building now lets you click **Train &lt;Unit&gt;** directly, summoning a villager from your nearest Base who walks over and trains automatically, with hardened occupancy checks, zero per-type caps, and explicit missing-requirement labels.
- **Post-Game Match Statistics Page & Return-to-Main-Screen Fix (`js/gameSim.js`, `js/mapView.js`, `js/fullscreen.js`)**: Added full match stat tracking and the 4-tab All-Empires Scoreboard (**Overview / Military / Economy / Empire** + MVP cards), and fixed `fullscreen.js` (`gameover-modal` + `match-stats-modal` allowlist) so end-game buttons are always clickable.
- **Unsquaded-First Double-Click Auto-Squadding (`js/gameSim.js`, `js/mapView.js`)**: Double-clicking or double-tapping any owned 3D unit automatically groups up to **10 unsquaded same-type units** without stealing from saved squads.
- **Direct Allied Resource Tribute (0% Tax) & Global 50% Damage Balance (`js/data.js`, `js/gameSim.js`, `js/mapView.js`, `css/styles.css`)**: Added the Team Mode **Tribute** drawer for direct tax-free Wood/Iron/Gold/Food transfers between allies and halved all unit, counter, and Archer Tower damage values for longer tactical 3D battles.

## [v3.0.0] - 2026-12-13
### Added — Full WebGL2 3D Engine (Stretch Architecture)
- **PBR 3D Heightfield Terrain & GPU Fog of War (`js/engine3d/terrain3d.js`)**: Replaced 16px/tile 2D bitmap stretching with chunked 32×32 continuous 3D heightfield meshes, procedural world-space PBR micro-detail splat shaders (grass grain, steep cliff rock strata, wet shorelines, snow peaks), animated reflective 3D water, 4-tile crystalline 3D Gold Mountains, 0.0ms GPU feathered Fog of War `DataTexture`, and iterative heightfield raycasting.
- **32×32 2-Tier Distance LOD Forest (`js/engine3d/flora3d.js`)**: Rebuilt all trees & berry bushes as frustum-culled 32×32 `InstancedMesh` clusters with GPU wind sway, automatic 2-tier distance LOD (`LOD0` 2-tier pine near camera → `LOD1` 8-triangle pine mid/far), and live single-cluster rebuilds on tree chop & 4s tree regrowth.
- **13 Unique 3D Buildings, 12 Unique 3D Units & GLB Override Registry (`js/engine3d/models3d.js`, `js/engine3d/entities3d.js`)**: Built distinct stylized low-poly 3D architectural models for all 13 buildings (Base Keep, Hut, Windmill Farm, Iron Mine, Gold Smelter, Training Grounds, Archery Academy, Stables, Archer Tower with perched archer, Roman Cart Grounds, Greek Marble Agoge, Mali Ivory Elephant Gate, Persian Mosque) and all 12 units (Villager, Miner, Melee, Archer, Mongol Mounted Archer, Cavalry, Armored Knight, Roman Twin-Horse Chariot, Greek Spartan, Mali War Elephant, Persian Priest, Egyptian Mummy) using custom `aTeamMask` single-draw-call `InstancedMesh` shaders, plus external `.glb` override loading via locally vendored `GLTFLoader.js`, 3D selection rings, 3D building placement ghost, 3D floating health bars, idle `!` beacons, parabolic 3D arrows, and pooled smoke/fire particles.
- **360° RTS 3D Camera, 3D Spatial Audio & 4-Tier Auto-Quality Matrix (`js/engine3d/viewport3d.js`, `js/engine3d/spatialAudio3d.js`)**: Added smooth 47° RTS 3D perspective camera with `Q`/`E`/`R` 360° rotation, yaw-aware panning, stereo distance-attenuated 3D Web Audio battlefield sound, hardware 4-tier auto-quality (`low`/`medium`/`high`/`ultra`), and instant `3D / 2D` HUD toggle (`?renderer=2d` fallback) with 100% singleplayer & 10-player multiplayer protocol compatibility.

## [v2.8.0] - 2026-12-12
### Performance & Architecture
- **32×32 Offscreen Flora Chunks & Incremental Tree Regen (`js/renderWorld.js`, `js/worldGen.js`, `js/gameSim.js`)**: Batched static 2.5D trees and berry bushes into 1-tile-padded 32×32 offscreen flora chunks (slashing Forest map vegetation draws from ~2,414/frame to ~4–6/frame) and eliminated periodic `sim.allChunksDirty = true` terrain re-bake spikes (previously up to 28.8ms p99).
- **Incremental Dirty-Rect Minimap Updates (`js/worldGen.js`, `js/mapView.js`)**: `revealCircle` returns exact newly-revealed tile bounds; `rebuildMinimapBuffer` patches only changed sub-rectangles via `putImageData` dirty rects instead of scanning all 193,600 pixels every 180ms (previously 12–17ms p95/p99 spikes).
- **Zero-Allocation Hot Paths & Building Spatial Grid (`js/renderWorld.js`, `js/gameSim.js`)**: In-place quicksort on `sortPool` (zero `slice()`), reused Sets/slot arrays, pooled spatial grid cell arrays, and building spatial grid indexing (`_bldgGrid`) eliminating O(U × B) enemy building scans.
- **Hardware Tier Detection, Dynamic Resolution Scaling & Dead-Code Pruning (`js/mapView.js`)**: Added Saltline-inspired GPU/touch hardware tier detection + rolling 45-frame dynamic DPR scaling with exponential backoff for Chromebooks/tablets, and removed ~60 KB of unreachable pre-remaster 2D render code.

## [v2.7.1] - 2026-12-12
### Added
- **Gold Mountain Auto-Respawn (`js/worldGen.js`, `js/gameSim.js`, `js/i18n.js`)**: Whenever a 4-tile Gold Mountain is completely mined out (`0 / 500 Gold`), a fresh 4-tile `500-Gold` Mountain automatically spawns on open passable land (avoiding buildings, water, mountains, and existing mines), updating the Minimap, terrain chunks, and 10-player Multiplayer (`snap.gmn` + full-world rejoin sync). Updated Rules & Perks Codex accordingly.

## [v2.7.0] - 2026-12-12
### Added
- **New Gold Resource & 4-Tile Gold Mountains (`js/worldGen.js`, `js/renderSprites.js`, `js/renderWorld.js`, `index.html`)**: Every map randomly generates multiple 4-tile (`2×2`) Gold Mountains (`500 Gold` each, with 1 guaranteed near every player's starting Base plus contested deposits map-wide), rendered in 2.5D with golden shimmer, shrinkage tiers, minimap gold markers, tile inspector readout, and multiplayer diff sync.
- **Gold Mine Building & Miner Unit (`js/data.js`, `js/gameSim.js`, `js/aiController.js`, `js/mapView.js`)**: Added the **Gold Mine** (`50 Wood`, 4 tiles, trains 1 Villager into a **Miner** in `10s`) and the **Miner** unit (auto-mines Gold Mountains for `+5 Gold` per trip, returning to nearest Base or Gold Mine). Clarified existing Iron Mine label (`Iron Mine` / `铁矿场`).
- **20-Gold Base Training Cost for Advanced/Special Troops (`js/data.js`, `js/gameSim.js`, `js/aiController.js`)**: All troops except Villagers, Miners, Melee Troops, and Archers (i.e. Cavalry, Knight, Chariot, Spartan, Elephant Rider, and Priest) now require **20 Gold** in addition to their Iron cost (with full refund on cancellation). AI builds Gold Mines, trains Miners, and checks Gold before training advanced troops.
- **Rules & Perks Codex Update (`js/i18n.js`)**: Documented Gold, 4-tile 500-Gold Mountains, Gold Mine, Miner, and 20-Gold advanced troop rules across Gameplay, Buildings, Units & Counters, Clans, and World tabs in EN / 中文 / ES.

## [v2.6.2] - 2026-12-12
### Added
- **Idle Villager Exclamation Indicator (`js/renderWorld.js`)**: Own villagers with no active task (`state === 'idle'`) display a bobbing golden `!` badge above their heads until assigned a task.

## [v2.6.1] - 2026-12-12
### Fixed
- **Squad Panel Layout & Overflow (`css/styles.css`, `index.html`)**: Fixed squad number buttons (`1–9, 0`) and command buttons overflowing past the right border of `.squad-panel` on tablets/laptops by switching key grid to responsive `5×2` and command buttons (`Go`, `Attack`, `Stop`, `Disband`) to a `2×2` grid strictly contained within `.squad-panel`.
- **Always-Available Squad Disband (`js/mapView.js`, `js/i18n.js`)**: Made `#sq-disband` always visible inside the Squad Panel so players can disband saved squads or clear/detach unsaved boxed selections at any time.

## [v2.6.0] - 2026-12-12
### Added & Fixed
- **WebRTC ≤12 KB Application-Layer Auto-Chunking (`js/multiplayer.js`)**: Automatically splits snapshots larger than 12 KB into numbered chunks (`__chunk`) and reassembles them with stale-entry eviction, preventing WebRTC `sctp.maxMessageSize` (16–64 KB) DataChannel closures during 150–400 unit battles or full-world rejoins.
- **Web Worker Background Heartbeats & `connEpoch` Anti-Race Guard (`js/multiplayer.js`, `js/mapView.js`)**: Moves Host background sim/snapshot ticks and P2P keepalives onto inline Blob Web Workers so backgrounded tabs no longer trigger false timeouts, and tags every connection lifecycle with a monotonic `connEpoch`.
- **In-Game Match Clock (`MM:SS`) & Persistent Flight Recorder (`index.html`, `js/mapView.js`, `js/multiplayer.js`)**: Displays authoritative match elapsed time in the top HUD bar plus a clickable multiplayer telemetry pill opening a live diagnostics modal (`RTCPeerConnection.getStats()` RTT, ICE state, LAN vs Direct Internet STUN vs TURN path, snapshot/chunk sizes, 400-event `localStorage` flight log with Copy/Download JSON).
- **Active Host Discovery (`GET /api/lobbies` + `BroadcastChannel` + Serverless P2P Directory Hub)**: Clients opening Join automatically scan and list live open Hosts for 1-click Join without manually typing room codes.
- **Client `"I'm Ready"` Check & All-Ready Start Gate (`server.py`, `js/multiplayer.js`, `js/menu.js`)**: Non-host players toggle `"I'm Ready"` in the lobby; Host's Start Match button and server/host start validation strictly wait until every connected human player is Ready.

## [v2.5.1] - 2026-12-12
### Fixed & Improved
- **Multiplayer Anti-Lag & Anti-Freeze (`js/multiplayer.js`, `js/gameSim.js`, `js/mapView.js`, `server.py`)**:
  - Compacted state snapshots by omitting zero/default fields (~45–55% smaller JSON) and throttled snapshot bursts + cadence to ~9 Hz (`110ms`) to prevent WebRTC SCTP congestion.
  - Added per-guest 64 KB send-buffer backpressure protection so slow/jittery WiFi connections skip stale state frames instead of freezing or crashing.
  - Added Host PeerJS signaling auto-reconnect, 3s P2P ping/pong keepalive, and 7.5s silent-freeze detection.
  - Enabled **Seamless In-Game Reconnect** (both automatic background reconnect without triggering Defeat AND manual rejoin by re-entering the 6-character room code), restoring human control (`restorePlayerToHuman`) with a targeted full-world terrain/entity resync snapshot.

## [v2.5.0] - 2026-12-12
### Added & Changed
- **Scrollable Mobile & iPad Menus (`css/styles.css`, `js/mapView.js`)**: Constrained `.build-menu` and `.villager-popup` (Villager/Building/Troop popups) strictly inside safe-area `100dvh` with smooth touch/wheel vertical scrolling on `.build-list` and `.vpop-actions` so every building and training button is reachable on phones and iPads.
- **Villager-Driven Construction (`10s`), Priority Dispatch & Task Resume (`js/gameSim.js`, `js/renderWorld.js`, `js/aiController.js`)**: All buildings now require 1 villager to walk over and construct for 10 seconds (rendered with rising 2.5D scaffolding + progress bar), then automatically return to their previous task. Villager selection strictly prioritizes **Idle → Miners → Farmers → Others**, allowing players and AI to construct *X* buildings simultaneously with *X* villagers.
- **Building Repair (`+10 HP/s`) & Move (`5s` rebuild)**: Clicking any owned building now provides **Repair** (dispatches 1 villager to walk over and restore 10 HP/sec) and **Move** (pick a new spot; 1 villager walks over, relocates the building, and rebuilds it in 5 seconds), fully synced in 10-player multiplayer.

## [v2.4.0] - 2026-12-12
### Added & Fixed
- **Procedural Medieval BGM & Spatialized SFX (`js/audio.js`)**: Dynamic D-Dorian lute, flute, brass horn & war-drum soundtrack that responds to live combat intensity, plus rate-limited spatial SFX for gathering, building, training, melee/arrow/heavy attacks, Priest conversions, Mummy undead, building collapse, squad commands, and Victory/Defeat fanfares. Synced Sound/Mute buttons added to Main Menu, Lobby, and In-Game HUD.
- **Tablet Fullscreen Anti-Virtual-Keyboard-Spoofing Fix (`js/fullscreen.js`)**: Isolated battle fullscreen to input-free `#game-screen`, shielded off-screen Menu/Lobby/Modal inputs with `inert` + `disabled` during gameplay, suppressed canvas text-selection/callouts (`-webkit-touch-callout: none`, `selectstart`), auto-blurred HUD buttons, and gracefully stepped out of native fullscreen on touch text-input focus so tablet browsers no longer pop "virtual keyboard spoofing" prompts.

## [v2.3.1] - 2026-12-12
### Fixed & Added
- **Serverless WebRTC P2P Multiplayer on GitHub Pages**: Added dual-transport networking in `js/multiplayer.js` with bundled first-party `js/vendor/peerjs.min.js`. Static hosts (`*.github.io`, `*.pages.dev`, `*.netlify.app`, `*.vercel.app`) automatically run 10-player Create Lobby / 6-character Join Code / Team Mode / real-time match sync over WebRTC DataChannels with zero backend server required, while `server.py` deployments continue using native WebSocket `/ws`.

## [v2.3.0] - 2026-12-12
### Added
- **Unified Multi-Touch Tablet Controls (`PointerEvent`)**: Single-finger map panning, smooth two-finger pinch-to-zoom anchored to midpoint (`[1.0, 2.6]`), touch minimap jump/drag, and expanded fingertip hit targets without browser scroll/bounce conflicts.
- **Touch Squads & Two-Step Precision Build**: Added on-screen `Box Squad` toggle button (single-finger drag box select up to 10 units, tap-to-assign 1–9/0, recall, Go/Attack, Disband) and two-step touch building placement with draggable 2.5D preview ghost + `Confirm Place` / `Multi` / `Cancel` controls.
- **Cross-Platform True Fullscreen (`F11`-equivalent)**: Added synced Fullscreen toggle buttons in Main Menu, Multiplayer Lobby, and In-Game HUD using Fullscreen API + `F11`/`Esc` synchronization + live canvas resize, plus `manifest.json` PWA standalone metadata, `100dvh` safe-area layout, and iPadOS Safari immersive fallback toast.
- **Tablet Responsive Ergonomics**: Non-overlapping Landscape (`1180×820`) & Portrait (`768×1024`) HUD layouts with ≥ `44×44px` touch targets on coarse/tablet viewports.

## [v2.2.0] - 2026-12-12
### Added
- **Trilingual Support (`EN` / `中文` / `ES`)**: Live language switcher in the Main Menu, Multiplayer Lobby, and In-Game HUD (persisted in `localStorage` and configurable via `?lang=en|zh|es`).
- Full localization of all 10 civilizations, 12 buildings, 11 unit visuals, 5-tab Rules & Perks Codex, popups, terrain inspector, floating battle alerts, and Victory/Defeat screens.
- **Version Badge & Release Notes Modal**: Clickable `v2.2.0` pill and `Release Notes` button in the Main Menu header displaying the localized version history.
- **Deployment Config**: Added `.nojekyll`, `.gitignore`, and `render.yaml` for GitHub Pages and Render HTTPS deployment.

## [v2.1.0] - 2026-12-12
### Changed
- **2.5D Commercial Renderer Overhaul**:
  - `32×32` offscreen terrain chunk cache with smooth meadow noise, 45° elevation bevel shading, shoreline foam, and viewport-clipped feathered Fog of War.
  - 12 distinct 2× supersampled 2.5D building silhouettes with waving faction banners, active production glow, and dynamic `<60%` cracks/smoke + `<30%` flames.
  - 11 articulated multi-frame unit sprites (Idle / Move / Attack / luminous Hit Flash + micro-shake), pooled combat FX, weapon slash arcs, parabolic arrows, Priest conversion beams, and `10×10` spatial grid acceleration.

## [v2.0.0] - 2026-12-11
### Added
- 10-player WebSocket Multiplayer Lobbies with 6-character join codes and AI fill option.
- Team Mode with allied vision sharing, zero friendly fire, and team victory detection.
- Dual troop movement modes (`Go` vs `Attack`), escalating AI attack waves, 5 Food / 20s farming, and 5-tab Rules & Perks Codex.

## [v1.5.0] - 2026-12-11
### Added
- 10 unique clans with exclusive buildings & special troops (China, France Knight, England, India, Egypt Mummy, Rome Chariot, Greece Spartan Phalanx, Mali Elephant Rider, Mongolia Mounted Archer, Persia Priest).
- Unit counter triangle bonus damage and single-villager-per-station training limits.

## [v1.0.0] - 2026-12-10
### Added
- Core 2D RTS game engine, 6 procedural map types, 6 altitude tiers, Minimap POV jump, Fog of War, Villager economy, Buildings, Archer Towers, Squad Control Groups (`1–9, 0`), Upkeep & Victory/Defeat screens.
