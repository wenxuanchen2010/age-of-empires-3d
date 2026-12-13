/**
 * Realistic AI Empire Controller (Easy, Medium, Hard).
 * Every AI shares the exact same 150 population cap and rules as the human player —
 * difficulty controls progression pace, decision tempo, and counter-picking intelligence
 * without artificially capping population or army/attack size.
 */
window.AOE_AI = (function () {
  const PROFILES = {
    easy: {
      decisionInterval: 4.5,   // Slower macro & build tempo
      buildCooldown: 14.0,     // Gradual construction progression
      spawnCooldown: 10.0,     // Slower villager queue cadence
      trainCooldown: 15.0,     // Slower military ramp
      minRaidTime: 180,        // Patient early game before first raid
      minRaidWave: 3,          // Wave 1 starts at 3, stacks up gradually (3 -> 5 -> 6 -> 8 -> 10+)
      waveStep: 1.5,
      waveTimeRampSec: 180,
      raidCooldown: 68,
      counterIntelligence: 0.1,
      defenseRadius: 10,
    },
    medium: {
      decisionInterval: 2.1,
      buildCooldown: 6.0,
      spawnCooldown: 5.0,
      trainCooldown: 6.5,
      minRaidTime: 120,
      minRaidWave: 3,          // Wave 1 starts at 3, stacks steadily (3 -> 6 -> 8 -> 11 -> 13+)
      waveStep: 2.5,
      waveTimeRampSec: 120,
      raidCooldown: 46,
      counterIntelligence: 0.5,
      defenseRadius: 13,
    },
    hard: {
      decisionInterval: 0.9,
      buildCooldown: 1.5,
      spawnCooldown: 0.0,
      trainCooldown: 1.0,
      minRaidTime: 75,
      minRaidWave: 4,          // Wave 1 starts at 4, ramps aggressively (4 -> 8 -> 11 -> 15 -> 18+)
      waveStep: 3.5,
      waveTimeRampSec: 90,
      raidCooldown: 30,
      counterIntelligence: 0.9,
      defenseRadius: 16,
    },
  };

  function getProfile(difficultyId) {
    return PROFILES[difficultyId] || PROFILES.medium;
  }

  function createAiState(sim, difficultyId) {
    const profile = getProfile(difficultyId);
    const perPlayer = {};
    sim.players.forEach((p, idx) => {
      if (p.control === 'ai') {
        perPlayer[p.slot] = {
          decisionTimer: 0.5 + idx * 0.28,
          buildCooldown: 0,
          spawnCooldown: 0,
          trainCooldown: 0,
          raidCooldown: 0,
          raidWaveIndex: 0,
          buildAngleCursor: (idx * 1.7) % (Math.PI * 2),
        };
      }
    });
    return {
      difficulty: difficultyId || 'medium',
      profile,
      perPlayer,
    };
  }

  function findBuildLocationNear(SIM, sim, slot, typeId, anchorX, anchorY, startAngle, minR, maxR) {
    const world = sim.world;
    for (let r = minR; r <= maxR; r += 2.2) {
      const steps = Math.max(8, Math.round(r * 2.2));
      for (let s = 0; s < steps; s++) {
        const a = startAngle + (s / steps) * Math.PI * 2;
        const wx = anchorX + Math.cos(a) * r;
        const wy = anchorY + Math.sin(a) * r;
        if (wx < 4 || wy < 4 || wx > world.width - 4 || wy > world.height - 4) continue;
        const check = SIM.canPlaceBuilding(sim, slot, typeId, wx, wy);
        if (check.ok) {
          return { x: check.x, y: check.y, angle: a };
        }
      }
    }
    return null;
  }

  function tryBuild(SIM, sim, player, mem, typeId, anchorX, anchorY, preferTowardCenter) {
    const def = SIM.getBuildingDef(typeId);
    if (!def) return false;
    if (player.resources.wood < (def.woodCost || 0)) return false;
    if (player.resources.iron < (def.ironCost || 0)) return false;

    let startAngle = mem.buildAngleCursor;
    let minR = 4.6;
    let maxR = 24;
    if (preferTowardCenter) {
      startAngle = Math.atan2(sim.world.height / 2 - anchorY, sim.world.width / 2 - anchorX);
      minR = 6.2;
      maxR = 16;
    }

    const spot = findBuildLocationNear(SIM, sim, player.slot, typeId, anchorX, anchorY, startAngle, minR, maxR);
    if (!spot) return false;

    const res = SIM.placeBuilding(sim, player.slot, typeId, spot.x, spot.y);
    if (res.ok) {
      mem.buildAngleCursor = (spot.angle + 0.85) % (Math.PI * 2);
      return true;
    }
    return false;
  }

  const SOCIETY_SPECIAL_BUILDING = {
    rome: 'cart_grounds',
    greece: 'agoge',
    mali: 'elephant_training',
    persia: 'mosque',
  };

  function getEstimatedIronUpkeep(SIM, sim, slot) {
    let total = 0;
    for (const u of sim.units) {
      if (u.ownerSlot !== slot || u.hp <= 0) continue;
      if (u.type !== 'villager') {
        total += SIM.getUnitIronUpkeep(sim, u);
      } else if (u.assignedTask && SIM.TRAIN_TASK_MAP[u.assignedTask]) {
        const spec = SIM.TRAIN_TASK_MAP[u.assignedTask];
        total += SIM.getUnitIronUpkeep(sim, { type: spec.unitType, ownerSlot: slot });
      }
    }
    return total;
  }

  function pickTrainingTask(SIM, sim, player, profile, sampleVillager, ironIncomePerMin, currentIronUpkeep) {
    const slot = player.slot;
    const socId = SIM.getPlayerSocietyId(sim, slot);
    const iron = player.resources.iron;
    const gold = player.resources.gold || 0;
    const pop = SIM.getPlayerPopulation(sim, slot);
    const pending =
      SIM.getPendingVillagerSpawns(sim, slot) +
      SIM.getPendingTrainPopIncrease(sim, slot);
    const cap = SIM.getPlayerPopCap(sim, slot);

    const candidateTasks = ['train_melee', 'train_archer', 'train_cavalry'];
    if (socId === 'france') candidateTasks.push('train_knight');
    else if (socId === 'rome') candidateTasks.push('train_chariot');
    else if (socId === 'greece') candidateTasks.push('train_spartan');
    else if (socId === 'mali') candidateTasks.push('train_elephant');
    else if (socId === 'persia') candidateTasks.push('train_priest');

    // Count existing friendly units by type
    const myCounts = {};
    let totalTroops = 0;
    for (const u of sim.units) {
      if (u.ownerSlot !== slot || u.hp <= 0 || u.type === 'villager' || u.type === 'miner') continue;
      myCounts[u.type] = (myCounts[u.type] || 0) + 1;
      totalTroops++;
    }

    const eligible = [];
    for (const task of candidateTasks) {
      const spec = SIM.TRAIN_TASK_MAP[task];
      if (!spec) continue;
      if (spec.societyId && spec.societyId !== socId) continue;
      if (spec.forbiddenSocieties && spec.forbiddenSocieties.includes(socId)) continue;
      if (!SIM.canPlayerBuildType(sim, slot, spec.buildingType)) continue;
      if (iron < spec.ironCost) continue;
      if (gold < (spec.goldCost || 0)) continue;
      const netPopGain = Math.max(0, spec.popCost - 1);
      if (pop + pending + netPopGain > cap) continue;

      // Ensure AI can sustain this unit's Iron/min upkeep
      const unitUpkeep = SIM.getUnitIronUpkeep(sim, { type: spec.unitType, ownerSlot: slot });
      if (totalTroops > 0 && currentIronUpkeep + unitUpkeep > ironIncomePerMin * 0.92) continue;

      // Persia Priests are support units: cap at 1 priest per ~4 combat troops (max 4)
      if (task === 'train_priest' && (myCounts.priest || 0) >= Math.min(4, Math.max(1, Math.floor(totalTroops / 4) + 1))) {
        continue;
      }

      const b = SIM.findNearestAvailableWorkBuilding(
        sim,
        slot,
        spec.buildingType,
        sampleVillager.x,
        sampleVillager.y,
        sampleVillager.id
      );
      if (!b) continue;
      eligible.push({ task, spec });
    }

    if (eligible.length === 0) return null;
    const hasTask = (t) => eligible.some((e) => e.task === t);

    // Society signature priority
    if (socId === 'greece' && hasTask('train_spartan') && (myCounts.spartan || 0) < 8 && Math.random() < 0.65) {
      return 'train_spartan';
    }
    if (socId === 'france' && hasTask('train_knight') && (myCounts.knight || 0) < Math.max(2, totalTroops * 0.35) && Math.random() < 0.55) {
      return 'train_knight';
    }
    if (socId === 'rome' && hasTask('train_chariot') && (myCounts.chariot || 0) < Math.max(2, totalTroops * 0.3) && Math.random() < 0.55) {
      return 'train_chariot';
    }
    if (socId === 'mali' && hasTask('train_elephant') && (myCounts.elephant_rider || 0) < Math.max(1, totalTroops * 0.25) && Math.random() < 0.55) {
      return 'train_elephant';
    }
    if (socId === 'persia' && hasTask('train_priest') && totalTroops >= 2 && (myCounts.priest || 0) < 2 && Math.random() < 0.45) {
      return 'train_priest';
    }

    if (Math.random() < profile.counterIntelligence) {
      let enemyMelee = 0;
      let enemyArcher = 0;
      let enemyMounted = 0;
      for (const u of sim.units) {
        if (u.hp <= 0 || SIM.arePlayersAllied(sim, slot, u.ownerSlot)) continue;
        if (u.type === 'melee' || u.type === 'spartan') enemyMelee++;
        else if (u.type === 'archer') enemyArcher++;
        else if (u.type === 'cavalry' || u.type === 'knight' || u.type === 'chariot' || u.type === 'elephant_rider') enemyMounted++;
      }

      if (enemyMounted >= enemyMelee && enemyMounted >= enemyArcher && enemyMounted > 0 && hasTask('train_archer')) {
        return 'train_archer';
      }
      if (enemyArcher >= enemyMelee && enemyArcher > 0) {
        if (hasTask('train_spartan')) return 'train_spartan';
        if (hasTask('train_melee')) return 'train_melee';
      }
      if (enemyMelee > 0) {
        if (hasTask('train_chariot')) return 'train_chariot';
        if (hasTask('train_knight')) return 'train_knight';
        if (hasTask('train_cavalry')) return 'train_cavalry';
      }
    }

    const scored = eligible.map(({ task, spec }) => {
      const count = myCounts[spec.unitType] || 0;
      return { task, score: count + Math.random() * 0.75 };
    });
    scored.sort((a, b) => a.score - b.score);
    return scored[0].task;
  }

  function findNearestRivalTarget(SIM, sim, mySlot, fromX, fromY) {
    let bestBase = null;
    let bestBaseD2 = Infinity;

    for (const b of sim.buildings) {
      if (b.type !== 'base' || b.hp <= 0 || SIM.arePlayersAllied(sim, mySlot, b.ownerSlot)) continue;
      const d2 = (b.x - fromX) ** 2 + (b.y - fromY) ** 2;
      if (d2 < bestBaseD2) {
        bestBaseD2 = d2;
        bestBase = b;
      }
    }
    if (bestBase) return { x: bestBase.x, y: bestBase.y, radius: bestBase.radius };

    let bestUnit = null;
    let bestUnitD2 = Infinity;
    for (const u of sim.units) {
      if (u.hp <= 0 || SIM.arePlayersAllied(sim, mySlot, u.ownerSlot)) continue;
      const d2 = (u.x - fromX) ** 2 + (u.y - fromY) ** 2;
      if (d2 < bestUnitD2) {
        bestUnitD2 = d2;
        bestUnit = u;
      }
    }
    if (bestUnit) return { x: bestUnit.x, y: bestUnit.y, radius: 1 };
    return null;
  }

  function thinkForPlayer(SIM, sim, player, mem, profile) {
    const slot = player.slot;
    const socId = SIM.getPlayerSocietyId(sim, slot);
    const ownedUnits = sim.units.filter((u) => u.ownerSlot === slot && u.hp > 0);
    if (ownedUnits.length === 0) return { worldDirty: false, hudDirty: false };

    let worldDirty = false;
    let hudDirty = false;

    const villagers = ownedUnits.filter((u) => u.type === 'villager');
    const miners = ownedUnits.filter((u) => u.type === 'miner');
    const troops = ownedUnits.filter((u) => u.type !== 'villager' && u.type !== 'miner');
    const bases = SIM.getOwnedBuildings(sim, slot, 'base');
    const mainBase = bases[0] || null;
    const anchorX = mainBase ? mainBase.x : ownedUnits[0].x;
    const anchorY = mainBase ? mainBase.y : ownedUnits[0].y;

    const pop = SIM.getPlayerPopulation(sim, slot);
    const pendingSpawns = SIM.getPendingVillagerSpawns(sim, slot);
    const pendingTrainPop = SIM.getPendingTrainPopIncrease(sim, slot);
    const popCap = SIM.getPlayerPopCap(sim, slot);
    const hardCap = SIM.getPlayerMaxPopCap(sim, slot); // 170 for India, 150 for others

    // 1. Rebuild Base if lost and AI saved 1000 Wood
    if (!mainBase && villagers.length > 0 && player.resources.wood >= 1000) {
      if (tryBuild(SIM, sim, player, mem, 'base', anchorX, anchorY, false)) {
        worldDirty = true;
        hudDirty = true;
      }
    }

    // 2. Spawn Villagers dynamically (scales all the way up toward society pop cap, paced by difficulty)
    const desiredVillagers = Math.min(60, Math.max(8, Math.floor(popCap * 0.45) + 4));
    if (mainBase && mem.spawnCooldown <= 0) {
      const effectiveVillagers = villagers.length + pendingSpawns;
      if (
        effectiveVillagers < desiredVillagers &&
        pop + pendingSpawns + pendingTrainPop + 1 <= popCap &&
        mainBase.spawnQueue < 2
      ) {
        const res = SIM.queueVillagerAtBase(sim, mainBase.id);
        if (res.ok) {
          mem.spawnCooldown = profile.spawnCooldown;
          hudDirty = true;
        }
      }
    }

    // 3. Dynamic Economy & Military Construction (respects each society's exclusive buildings)
    const farms = SIM.getOwnedBuildings(sim, slot, 'farm');
    const mines = SIM.getOwnedBuildings(sim, slot, 'mine');
    const goldMinesBld = SIM.getOwnedBuildings(sim, slot, 'gold_mine');
    const tgs = SIM.getOwnedBuildings(sim, slot, 'training_grounds');
    const aas = SIM.getOwnedBuildings(sim, slot, 'archery_academy');
    const hfs = SIM.getOwnedBuildings(sim, slot, 'horse_field');
    const towers = SIM.getOwnedBuildings(sim, slot, 'archer_tower');
    const specialBuildingType = SOCIETY_SPECIAL_BUILDING[socId] || null;
    const specialBuildings = specialBuildingType ? SIM.getOwnedBuildings(sim, slot, specialBuildingType) : [];

    // Scale desired buildings smoothly with population (Farms yield 5 Food/20s = 15/min; China gets 2x food/iron)
    const desiredFarms = Math.max(1, Math.ceil((pop + 4) / (socId === 'china' ? 26 : 13)));
    const desiredMines = Math.max(1, Math.ceil((pop + 2) / (socId === 'china' ? 14 : 8)));
    const desiredEachMilitary = Math.min(4, Math.max(1, Math.ceil(pop / 24)));
    const desiredSpecial = specialBuildingType ? Math.min(3, Math.max(1, Math.ceil(pop / 30))) : 0;
    const desiredTowers = Math.min(6, Math.floor(pop / 16));

    const hutsBuilding = SIM.getOwnedBuildings(sim, slot, 'hut').filter((b) => b.underConstruction).length;
    if (mainBase && mem.buildCooldown <= 0) {
      let builtThisTick = false;

      // Priority 1: Hut whenever approaching current popCap (up to society hard cap)
      if (
        !builtThisTick &&
        hutsBuilding === 0 &&
        pop + pendingSpawns + pendingTrainPop + 1 >= popCap &&
        popCap < hardCap &&
        player.resources.wood >= 20
      ) {
        builtThisTick = tryBuild(SIM, sim, player, mem, 'hut', anchorX, anchorY, false);
      }

      // Priority 2: First Mine early so Iron income starts running
      if (!builtThisTick && mines.length === 0 && villagers.length >= 3 && player.resources.wood >= 50) {
        builtThisTick = tryBuild(SIM, sim, player, mem, 'mine', anchorX, anchorY, false);
      }

      // Priority 3: Farms to keep ahead of minute food upkeep
      if (
        !builtThisTick &&
        farms.length < desiredFarms &&
        villagers.length >= 3 &&
        (player.resources.food < Math.max(45, pop * 3.2) || mines.length >= 1) &&
        player.resources.wood >= 20
      ) {
        builtThisTick = tryBuild(SIM, sim, player, mem, 'farm', anchorX, anchorY, false);
      }

      // Priority 3b: Build a Gold Mine (50 Wood) to train Miners for Gold Mountains (needed for 20-Gold advanced troops)
      if (
        !builtThisTick &&
        goldMinesBld.length === 0 &&
        mines.length >= 1 &&
        villagers.length >= 4 &&
        SIM.hasActiveGoldMine(sim) &&
        player.resources.wood >= 50
      ) {
        builtThisTick = tryBuild(SIM, sim, player, mem, 'gold_mine', anchorX, anchorY, false);
      }

      // Priority 4: Society Special Building (200 Wood, 50 Iron) once economy is rolling
      if (
        !builtThisTick &&
        specialBuildingType &&
        specialBuildings.length < desiredSpecial &&
        mines.length >= 1 &&
        villagers.length >= 5 &&
        player.resources.wood >= 200 &&
        player.resources.iron >= 50
      ) {
        builtThisTick = tryBuild(SIM, sim, player, mem, specialBuildingType, anchorX, anchorY, false);
      }

      // Priority 5: Standard Military Stations (Mongolia skips Training Grounds)
      if (!builtThisTick && mines.length >= 1 && villagers.length >= 4) {
        if (
          SIM.canPlayerBuildType(sim, slot, 'training_grounds') &&
          tgs.length < desiredEachMilitary &&
          player.resources.wood >= 50
        ) {
          builtThisTick = tryBuild(SIM, sim, player, mem, 'training_grounds', anchorX, anchorY, false);
        } else if (aas.length < desiredEachMilitary && player.resources.wood >= 100) {
          builtThisTick = tryBuild(SIM, sim, player, mem, 'archery_academy', anchorX, anchorY, false);
        } else if (hfs.length < desiredEachMilitary && player.resources.wood >= 100) {
          builtThisTick = tryBuild(SIM, sim, player, mem, 'horse_field', anchorX, anchorY, false);
        }
      }

      // Priority 6: Additional Mines to sustain growing army Iron upkeep
      if (
        !builtThisTick &&
        mines.length < desiredMines &&
        villagers.length >= mines.length * 3 + 2 &&
        player.resources.wood >= 50
      ) {
        builtThisTick = tryBuild(SIM, sim, player, mem, 'mine', anchorX, anchorY, false);
      }

      // Priority 7: Defensive Archer Towers facing map center
      if (
        !builtThisTick &&
        towers.length < desiredTowers &&
        mines.length >= 1 &&
        player.resources.wood >= 50 &&
        player.resources.iron >= 40
      ) {
        builtThisTick = tryBuild(SIM, sim, player, mem, 'archer_tower', anchorX, anchorY, true);
      }

      if (builtThisTick) {
        mem.buildCooldown = profile.buildCooldown;
        worldDirty = true;
        hudDirty = true;
      }
    }

    // 3b. Resume abandoned construction sites & repair damaged Bases / Towers
    const allOwned = SIM.getOwnedBuildings(sim, slot);
    const needyBuilding =
      allOwned.find((b) => b.underConstruction && !b.builderUnitId) ||
      allOwned.find((b) => !b.underConstruction && !b.relocating && !b.repairerUnitId && b.hp < b.maxHp * 0.75 && (b.type === 'base' || b.type === 'archer_tower'));
    if (needyBuilding) {
      SIM.commandRepairBuilding(sim, slot, needyBuilding.id);
    }

    // 4. Assign Idle Villagers & Balance Economy
    let woodcutters = 0;
    let berryWorkers = 0;
    let mineWorkers = 0;
    let farmWorkers = 0;
    let trainingVillagers = 0;

    for (const v of villagers) {
      if (v.assignedTask === 'chop') woodcutters++;
      else if (v.assignedTask === 'berries') berryWorkers++;
      else if (v.assignedTask === 'mine') mineWorkers++;
      else if (v.assignedTask === 'farm') farmWorkers++;
      else if (v.assignedTask && SIM.TRAIN_TASK_MAP[v.assignedTask]) {
        trainingVillagers++;
      }
    }

    const foodUrgent = player.resources.food < Math.max(24, pop * 2.4);

    for (const v of villagers) {
      if (v.state !== 'idle' || v.assignedTask !== null) continue;

      if (
        woodcutters >= 1 &&
        SIM.findNearestAvailableWorkBuilding(sim, slot, 'mine', v.x, v.y, v.id)
      ) {
        if (SIM.assignVillagerTask(sim, v.id, 'mine').ok) {
          mineWorkers++;
          continue;
        }
      }

      if (
        (foodUrgent || woodcutters >= 2) &&
        SIM.findNearestAvailableWorkBuilding(sim, slot, 'farm', v.x, v.y, v.id)
      ) {
        if (SIM.assignVillagerTask(sim, v.id, 'farm').ok) {
          farmWorkers++;
          continue;
        }
      }

      if (
        (foodUrgent || (berryWorkers === 0 && player.resources.food < 45 && woodcutters >= 1)) &&
        berryWorkers < 2 &&
        SIM.hasNearbyResource(sim, v, 'berries')
      ) {
        if (SIM.assignVillagerTask(sim, v.id, 'berries').ok) {
          berryWorkers++;
          continue;
        }
      }

      if (SIM.hasNearbyResource(sim, v, 'chop')) {
        if (SIM.assignVillagerTask(sim, v.id, 'chop').ok) {
          woodcutters++;
          continue;
        }
      } else if (SIM.hasNearbyResource(sim, v, 'berries')) {
        if (SIM.assignVillagerTask(sim, v.id, 'berries').ok) {
          berryWorkers++;
        }
      }
    }

    if (woodcutters >= 2) {
      const candidate = villagers.find((v) => v.assignedTask === 'chop' && !v.carrying);
      if (candidate) {
        if (SIM.findNearestAvailableWorkBuilding(sim, slot, 'mine', candidate.x, candidate.y, candidate.id)) {
          if (SIM.assignVillagerTask(sim, candidate.id, 'mine').ok) {
            woodcutters--;
            mineWorkers++;
          }
        } else if (
          foodUrgent &&
          SIM.findNearestAvailableWorkBuilding(sim, slot, 'farm', candidate.x, candidate.y, candidate.id)
        ) {
          if (SIM.assignVillagerTask(sim, candidate.id, 'farm').ok) {
            woodcutters--;
            farmWorkers++;
          }
        } else if (foodUrgent && berryWorkers === 0 && SIM.hasNearbyResource(sim, candidate, 'berries')) {
          if (SIM.assignVillagerTask(sim, candidate.id, 'berries').ok) {
            woodcutters--;
            berryWorkers++;
          }
        }
      }
    }

    // 4b. Keep idle Miners mining active Gold Mountains, and train 1-2 Miners when a Gold Mine is ready
    if (SIM.hasActiveGoldMine(sim)) {
      for (const m of miners) {
        if (m.state === 'idle' && !m.assignedTask) {
          SIM.assignMinerTask(sim, m.id, 'mine_gold');
        }
      }
      const pendingMiners = villagers.filter((v) => v.assignedTask === 'train_miner').length;
      const desiredMiners = pop >= 20 ? 2 : 1;
      if (
        goldMinesBld.length > 0 &&
        miners.length + pendingMiners < desiredMiners &&
        villagers.length >= 4
      ) {
        const recruit =
          villagers.find((v) => v.state === 'idle' && !v.assignedTask) ||
          villagers.find((v) => v.assignedTask === 'chop' && !v.carrying);
        if (recruit && SIM.findNearestAvailableWorkBuilding(sim, slot, 'gold_mine', recruit.x, recruit.y, recruit.id)) {
          if (SIM.assignVillagerTask(sim, recruit.id, 'train_miner').ok) {
            hudDirty = true;
          }
        }
      }
    }

    // 5. Train Military Troops (bounded only by real Iron upkeep & society pop cap!)
    const ironIncomePerMin = mineWorkers * (socId === 'china' ? 120 : 60);
    const currentIronUpkeep = getEstimatedIronUpkeep(SIM, sim, slot);
    const keepCoreWorkers = Math.max(3, mineWorkers + farmWorkers + 2);
    const currentNonTrainingVillagers = villagers.length - trainingVillagers;

    if (
      mem.trainCooldown <= 0 &&
      (troops.length === 0 || currentIronUpkeep < ironIncomePerMin * 0.92) &&
      currentNonTrainingVillagers > keepCoreWorkers
    ) {
      const recruit =
        villagers.find((v) => v.state === 'idle' && !v.assignedTask) ||
        villagers.find((v) => v.assignedTask === 'chop' && !v.carrying);

      if (recruit) {
        const trainTask = pickTrainingTask(SIM, sim, player, profile, recruit, ironIncomePerMin, currentIronUpkeep);
        if (trainTask) {
          const res = SIM.assignVillagerTask(sim, recruit.id, trainTask);
          if (res.ok) {
            mem.trainCooldown = profile.trainCooldown;
            hudDirty = true;
          }
        }
      }
    }

    // 6. Military Defense & Escalating Stacked Raid Waves (3 -> 5 -> 8 -> 10+ following Easy/Medium/Hard pace)
    if (troops.length > 0) {
      let intruder = null;
      if (mainBase) {
        let bestD2 = profile.defenseRadius * profile.defenseRadius;
        for (const u of sim.units) {
          if (u.hp <= 0 || SIM.arePlayersAllied(sim, slot, u.ownerSlot)) continue;
          const d2 = (u.x - mainBase.x) ** 2 + (u.y - mainBase.y) ** 2;
          if (d2 < bestD2) {
            bestD2 = d2;
            intruder = u;
          }
        }
      }

      if (intruder) {
        for (const t of troops) {
          if (t.state === 'idle') {
            SIM.commandUnitMove(sim, t.id, intruder.x, intruder.y, 'go');
          }
        }
      } else if (sim.elapsed >= profile.minRaidTime && mem.raidCooldown <= 0) {
        const idleTroops = troops.filter((t) => t.state === 'idle');
        const timeRamp = Math.floor(Math.max(0, sim.elapsed - profile.minRaidTime) / profile.waveTimeRampSec);
        const desiredWaveSize = Math.round(
          profile.minRaidWave + mem.raidWaveIndex * profile.waveStep + timeRamp
        );
        // Never stall forever if AI only has a small Mine count; scale wave cap cleanly with Iron production
        const maxSustainableWave = Math.max(
          profile.minRaidWave,
          Math.floor(ironIncomePerMin / 11)
        );
        const requiredWaveSize = Math.min(desiredWaveSize, maxSustainableWave);

        if (idleTroops.length >= requiredWaveSize) {
          const target = findNearestRivalTarget(SIM, sim, slot, anchorX, anchorY);
          if (target) {
            // Launch the entire stacked wave together in 'go' mode (fights all troops, villagers & buildings on the way)
            const cols = Math.ceil(Math.sqrt(idleTroops.length));
            idleTroops.forEach((t, i) => {
              const col = i % cols;
              const row = Math.floor(i / cols);
              const ox = (col - (cols - 1) / 2) * 1.3;
              const oy = (row - 1) * 1.3;
              const angle = Math.atan2(anchorY - target.y, anchorX - target.x);
              const destX = target.x + Math.cos(angle) * (target.radius + 1.8) + ox;
              const destY = target.y + Math.sin(angle) * (target.radius + 1.8) + oy;
              SIM.commandUnitMove(sim, t.id, destX, destY, 'go');
            });
            mem.raidWaveIndex += 1;
            mem.raidCooldown = profile.raidCooldown;
          }
        }
      }
    }

    return { worldDirty, hudDirty };
  }

  function update(SIM, sim, dt) {
    if (!sim.ai || sim.gameOver) return { worldDirty: false, hudDirty: false };
    let worldDirty = false;
    let hudDirty = false;

    const { profile, perPlayer } = sim.ai;
    for (const p of sim.players) {
      if (p.control !== 'ai' || p.eliminated) continue;
      const mem = perPlayer[p.slot];
      if (!mem) continue;

      if (mem.buildCooldown > 0) mem.buildCooldown = Math.max(0, mem.buildCooldown - dt);
      if (mem.spawnCooldown > 0) mem.spawnCooldown = Math.max(0, mem.spawnCooldown - dt);
      if (mem.trainCooldown > 0) mem.trainCooldown = Math.max(0, mem.trainCooldown - dt);
      if (mem.raidCooldown > 0) mem.raidCooldown = Math.max(0, mem.raidCooldown - dt);

      mem.decisionTimer -= dt;
      if (mem.decisionTimer <= 0) {
        mem.decisionTimer = profile.decisionInterval * (0.85 + Math.random() * 0.3);
        const res = thinkForPlayer(SIM, sim, p, mem, profile);
        if (res.worldDirty) worldDirty = true;
        if (res.hudDirty) hudDirty = true;
      }
    }

    return { worldDirty, hudDirty };
  }

  return {
    PROFILES,
    createAiState,
    update,
  };
})();
