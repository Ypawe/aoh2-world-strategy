// Two-phase AoH2 Turn Engine:
// Phase 1 (Planning): Recruiting, Building, Assimilating, Investing, Queueing Move/Attack Orders
// Phase 2 (Resolution): Simultaneous movement & terrain-bonus combat, occupation, economy/pop/tech tick

import { BUILDINGS, getBuildingCost } from '../data/buildings.js';
import { evaluateConquestDifficulty } from '../data/climates.js';
import { getTerrain } from '../data/terrains.js';
import { addEventLog, areAtWar, declareWar, getRelationRecord } from './diplomacy.js';
import { computeNationEconomyPreview, computeNationMaxDp, computeNationMaxMp } from './gameState.js';
import { runAIPlanning } from './ai.js';

export function getReservedTroops(state, provId) {
  let sum = 0;
  for (const o of state.plannedOrders) {
    if (o.fromId === provId) sum += o.troops;
  }
  return sum;
}

export function getAvailableTroops(state, provId) {
  const p = state.provinces[provId];
  if (!p) return 0;
  return Math.max(0, p.army - getReservedTroops(state, provId));
}

export function getRecruitUnitCost(state, provId) {
  const p = state.provinces[provId];
  if (!p) return 0.5;
  const armoryLvl = p.buildings.armory || 0;
  return Number(Math.max(0.26, 0.48 * (1 - armoryLvl * 0.1)).toFixed(3));
}

export function getMaxRecruitable(state, nationId, provId) {
  const nation = state.nations[nationId];
  const p = state.provinces[provId];
  if (!nation || !p || p.controllerId !== nationId) return 0;
  const unitCost = getRecruitUnitCost(state, provId);
  // Up to 2.5% of a province's real population can be mobilized per turn (still gated by Treasury)
  const byPop = Math.floor(p.population * 0.025);
  const byGold = Math.floor(Math.max(0, nation.treasury) / unitCost);
  return Math.max(0, Math.min(byPop, byGold));
}

export function recruitArmy(state, nationId, provId, count) {
  const nation = state.nations[nationId];
  const p = state.provinces[provId];
  if (!nation || !p) return { ok: false, error: 'Geçersiz eyalet.' };
  if (p.controllerId !== nationId) return { ok: false, error: 'Sadece kontrolünüzdeki eyaletlerde asker basabilirsiniz.' };

  const mpCost = 0.4;
  if (nation.mp < mpCost) return { ok: false, error: `Yetersiz Hareket Puanı (${mpCost} MP gerekli).` };

  const amount = Math.floor(count);
  if (amount <= 0) return { ok: false, error: 'Geçerli bir asker sayısı seçin.' };

  const maxRec = getMaxRecruitable(state, nationId, provId);
  if (amount > maxRec) return { ok: false, error: `En fazla ${maxRec.toLocaleString('tr-TR')} asker basılabilir.` };

  const goldCost = Math.round(amount * getRecruitUnitCost(state, provId));
  nation.treasury -= goldCost;
  nation.mp = Number(Math.max(0, nation.mp - mpCost).toFixed(2));
  p.population = Math.max(4000, p.population - amount);
  p.army += amount;
  nation.lastTurnIncome = computeNationEconomyPreview(state, nationId);

  return { ok: true, goldCost, mpCost, amount };
}

export function getMoveMpCost(state, fromId, toId) {
  const from = state.provinces[fromId];
  const to = state.provinces[toId];
  if (!from || !to) return 0.6;
  const isSea = !from.neighbors.includes(toId);
  const terrain = getTerrain(to.terrain);
  return Number((0.45 * terrain.movementCost + (isSea ? 0.35 : 0)).toFixed(2));
}

export function planMoveOrder(state, nationId, fromId, toId, troops, autoDeclareWar = false) {
  const nation = state.nations[nationId];
  const from = state.provinces[fromId];
  const to = state.provinces[toId];
  if (!nation || !from || !to) return { ok: false, error: 'Geçersiz eyalet.' };
  if (from.controllerId !== nationId) return { ok: false, error: 'Bu eyalet sizin kontrolünüzde değil.' };
  if (!from.allNeighbors.includes(toId)) return { ok: false, error: 'Sadece komşu (kara veya deniz bağlantılı) eyaletlere hareket edilebilir.' };

  const avail = getAvailableTroops(state, fromId);
  const amount = Math.floor(troops);
  if (amount <= 0 || amount > avail) {
    return { ok: false, error: `Bu eyalette kullanılabilir ${avail.toLocaleString('tr-TR')} asker var.` };
  }

  // Check diplomatic status if entering foreign territory
  if (to.controllerId !== nationId && !areAtWar(state, nationId, to.controllerId)) {
    if (autoDeclareWar) {
      const warRes = declareWar(state, nationId, to.controllerId);
      if (!warRes.ok) return warRes;
    } else {
      return {
        ok: false,
        needsWar: true,
        targetNationId: to.controllerId,
        error: `${state.nations[to.controllerId]?.name} ile savaş halinde değilsiniz.`,
      };
    }
  }

  const mpCost = getMoveMpCost(state, fromId, toId);
  if (nation.mp < mpCost) {
    return { ok: false, error: `Yetersiz Hareket Puanı (${mpCost} MP gerekli).` };
  }

  nation.mp = Number(Math.max(0, nation.mp - mpCost).toFixed(2));
  const isSea = !from.neighbors.includes(toId);

  // Merge with an existing identical route order if already planned
  const existing = state.plannedOrders.find(
    (o) => o.nationId === nationId && o.fromId === fromId && o.toId === toId
  );
  if (existing) {
    existing.troops += amount;
    existing.mpCost = Number((existing.mpCost + mpCost).toFixed(2));
  } else {
    state.plannedOrders.push({
      id: ++state.orderSeq,
      nationId,
      fromId,
      toId,
      troops: amount,
      isSea,
      mpCost,
    });
  }

  return { ok: true, mpCost };
}

export function cancelMoveOrder(state, orderId) {
  const idx = state.plannedOrders.findIndex((o) => o.id === orderId);
  if (idx === -1) return false;
  const order = state.plannedOrders[idx];
  const nation = state.nations[order.nationId];
  if (nation) {
    nation.mp = Number(Math.min(nation.maxMp, nation.mp + (order.mpCost || 0.5)).toFixed(2));
  }
  state.plannedOrders.splice(idx, 1);
  return true;
}

export function buildStructure(state, nationId, provId, buildingId) {
  const nation = state.nations[nationId];
  const p = state.provinces[provId];
  const b = BUILDINGS[buildingId];
  if (!nation || !p || !b) return { ok: false, error: 'Geçersiz bina veya eyalet.' };
  if (p.controllerId !== nationId) return { ok: false, error: 'Sadece kontrolünüzdeki eyaletlerde inşa edebilirsiniz.' };

  const curLvl = p.buildings[buildingId] || 0;
  if (curLvl >= b.maxLevel) return { ok: false, error: `${b.name} zaten maksimum seviyede (Sv.${b.maxLevel}).` };

  const cost = getBuildingCost(buildingId, curLvl);
  if (nation.treasury < cost) return { ok: false, error: `Yetersiz Hazine (${cost} altın gerekli).` };
  if (nation.mp < b.mpCost) return { ok: false, error: `Yetersiz Hareket Puanı (${b.mpCost} MP gerekli).` };

  nation.treasury -= cost;
  nation.mp = Number(Math.max(0, nation.mp - b.mpCost).toFixed(2));
  p.buildings[buildingId] = curLvl + 1;
  nation.lastTurnIncome = computeNationEconomyPreview(state, nationId);

  addEventLog(state, 'build', `${p.name} eyaletinde ${b.name} (Seviye ${curLvl + 1}) inşa edildi.`, b.icon);
  return { ok: true, level: curLvl + 1, cost };
}

export function assimilateProvince(state, nationId, provId) {
  const nation = state.nations[nationId];
  const p = state.provinces[provId];
  if (!nation || !p || p.ownerId !== nationId || p.controllerId !== nationId) {
    return { ok: false, error: 'Sadece kendi kontrolünüzdeki eyaletler asimile edilebilir.' };
  }
  if (p.stability >= 98) return { ok: false, error: 'Eyalet istikrarı zaten en yüksek seviyede.' };
  const goldCost = 140;
  const mpCost = 0.4;
  if (nation.treasury < goldCost) return { ok: false, error: `Yetersiz Hazine (${goldCost} altın gerekli).` };
  if (nation.mp < mpCost) return { ok: false, error: `Yetersiz Hareket Puanı (${mpCost} MP gerekli).` };

  nation.treasury -= goldCost;
  nation.mp = Number(Math.max(0, nation.mp - mpCost).toFixed(2));
  p.stability = Math.min(100, p.stability + 12);
  p.assimilating = Math.max(p.assimilating, 4);
  nation.lastTurnIncome = computeNationEconomyPreview(state, nationId);
  return { ok: true };
}

export function investInProvince(state, nationId, provId) {
  const nation = state.nations[nationId];
  const p = state.provinces[provId];
  if (!nation || !p || p.controllerId !== nationId) return { ok: false, error: 'Geçersiz eyalet.' };
  const goldCost = 200;
  const mpCost = 0.4;
  if (nation.treasury < goldCost) return { ok: false, error: `Yetersiz Hazine (${goldCost} altın gerekli).` };
  if (nation.mp < mpCost) return { ok: false, error: `Yetersiz Hareket Puanı (${mpCost} MP gerekli).` };

  nation.treasury -= goldCost;
  nation.mp = Number(Math.max(0, nation.mp - mpCost).toFixed(2));
  const gain = Math.round(1400 + p.economy * 0.08);
  p.economy += gain;
  p.happiness = Math.min(100, p.happiness + 2);
  nation.lastTurnIncome = computeNationEconomyPreview(state, nationId);
  return { ok: true, gain };
}

export function allocateTechPoint(state, nationId, branch) {
  const nation = state.nations[nationId];
  if (!nation || nation.techPoints <= 0) return { ok: false, error: 'Kullanılabilir Teknoloji Puanı yok.' };
  if (!(branch in nation.techBonus)) return { ok: false, error: 'Geçersiz teknoloji dalı.' };
  if (nation.techBonus[branch] >= 10) return { ok: false, error: 'Bu dal maksimum seviyeye ulaştı (10).' };
  nation.techBonus[branch]++;
  nation.techPoints--;
  nation.lastTurnIncome = computeNationEconomyPreview(state, nationId);
  return { ok: true };
}

// ---------- PHASE 2: SIMULTANEOUS TURN RESOLUTION ----------

export function resolveTurn(state) {
  // 1. Gather all player orders + generate autonomous AI orders simultaneously
  const playerOrders = [...state.plannedOrders];
  state.plannedOrders = [];
  const aiOrders = runAIPlanning(state);
  const allOrders = [...playerOrders, ...aiOrders];

  // 2. Simultaneously depart armies from origin provinces
  const activeMovements = [];
  for (const order of allOrders) {
    const from = state.provinces[order.fromId];
    const to = state.provinces[order.toId];
    if (!from || !to) continue;
    if (from.controllerId !== order.nationId) continue;
    const actualTroops = Math.min(order.troops, from.army);
    if (actualTroops <= 0) continue;

    from.army -= actualTroops;
    activeMovements.push({
      nationId: order.nationId,
      fromId: order.fromId,
      toId: order.toId,
      troops: actualTroops,
      isSea: order.isSea,
      isBattle: to.controllerId !== order.nationId,
    });
  }

  // 3. Group arriving armies by destination province
  const arrivalsByDest = new Map();
  for (const m of activeMovements) {
    if (!arrivalsByDest.has(m.toId)) arrivalsByDest.set(m.toId, []);
    arrivalsByDest.get(m.toId).push(m);
  }

  const battles = [];

  for (const [destId, arrivals] of arrivalsByDest.entries()) {
    const dest = state.provinces[destId];
    const defenderId = dest.controllerId;

    // Friendly reinforcements arrive first
    const hostileByNation = new Map();
    for (const arr of arrivals) {
      if (arr.nationId === defenderId) {
        dest.army += arr.troops;
      } else if (areAtWar(state, arr.nationId, defenderId)) {
        hostileByNation.set(arr.nationId, (hostileByNation.get(arr.nationId) || 0) + arr.troops);
      } else {
        // War ended before arrival -> safely return troops home
        const origin = state.provinces[arr.fromId];
        if (origin && origin.controllerId === arr.nationId) origin.army += arr.troops;
      }
    }

    // Resolve hostile assaults on this province with full terrain & fort combat mechanics
    for (const [attackerId, attTroops] of hostileByNation.entries()) {
      const attacker = state.nations[attackerId];
      const curDefId = dest.controllerId;
      const defender = state.nations[curDefId];
      if (!attacker?.alive) continue;

      // Unopposed capture if garrison is 0
      if (dest.army <= 0) {
        const prevCtrl = dest.controllerId;
        dest.controllerId = attackerId;
        dest.army = attTroops;
        const rec = getRelationRecord(state, attackerId, prevCtrl);
        if (rec) rec.battlesWon[attackerId] = (rec.battlesWon[attackerId] || 0) + 1;

        const bReport = {
          provId: dest.id,
          provName: dest.name,
          attackerId,
          defenderId: prevCtrl,
          attackerInitial: attTroops,
          defenderInitial: 0,
          attackerLosses: 0,
          defenderLosses: 0,
          winnerId: attackerId,
          captured: true,
          terrainName: getTerrain(dest.terrain).name,
          defenseBonusPct: Math.round((getTerrain(dest.terrain).defenseBonus + (dest.buildings.fort || 0) * 0.2) * 100),
        };
        battles.push(bReport);
        if (attackerId === state.playerNationId || prevCtrl === state.playerNationId) {
          addEventLog(state, 'battle', `${attacker.name} birlikleri savunmasız ${dest.name} eyaletini ele geçirdi.`, '🚩');
        }
        continue;
      }

      const terrain = getTerrain(dest.terrain);
      const envDiff = evaluateConquestDifficulty(state, attackerId, dest);

      const attMod =
        (1 + attacker.techLevel * 0.28 + attacker.techBonus.attack * 0.06) *
        envDiff.attackerEnvMult *
        (0.92 + Math.random() * 0.16);
      const defMod =
        (1 + (defender?.techLevel || 0.4) * 0.28 + (defender?.techBonus.defense || 0) * 0.06 + envDiff.defenderTotalBonus) *
        (0.92 + Math.random() * 0.16);

      const attPower = attTroops * attMod;
      const defPower = dest.army * defMod;
      const defInitial = dest.army;

      let winnerId;
      let attSurvivors = 0;
      let defSurvivors = 0;
      let captured = false;

      if (attPower > defPower) {
        winnerId = attackerId;
        captured = true;
        // Lanchester-like casualty ratio
        const ratio = defPower / attPower;
        attSurvivors = Math.max(10, Math.round(attTroops * (1 - ratio * 0.72)));
        defSurvivors = 0;

        dest.controllerId = attackerId;
        dest.army = attSurvivors;
        // War devastation
        dest.population = Math.max(5000, Math.round(dest.population * 0.97));
        dest.economy = Math.max(2000, Math.round(dest.economy * 0.94));
        dest.happiness = Math.max(20, dest.happiness - 10);
      } else {
        winnerId = curDefId;
        const ratio = attPower / defPower;
        defSurvivors = Math.max(10, Math.round(defInitial * (1 - ratio * 0.68)));
        attSurvivors = 0;
        dest.army = defSurvivors;
        dest.economy = Math.max(2000, Math.round(dest.economy * 0.97));
      }

      const rec = getRelationRecord(state, attackerId, curDefId);
      if (rec) rec.battlesWon[winnerId] = (rec.battlesWon[winnerId] || 0) + 1;

      const report = {
        provId: dest.id,
        provName: dest.name,
        attackerId,
        defenderId: curDefId,
        attackerInitial: attTroops,
        defenderInitial: defInitial,
        attackerLosses: attTroops - attSurvivors,
        defenderLosses: defInitial - defSurvivors,
        winnerId,
        captured,
        terrainName: terrain.name,
        defenseBonusPct: envDiff.defenderTotalBonusPct,
        envPenaltyPct: envDiff.totalEnvPenaltyPct,
        climateName: envDiff.targetClimate.shortName,
      };
      battles.push(report);

      if (attackerId === state.playerNationId || curDefId === state.playerNationId) {
        const winName = state.nations[winnerId]?.name || winnerId;
        const envTxt = report.envPenaltyPct > 0 ? `, ${envDiff.targetClimate.icon} İklim/Bölge -%${report.envPenaltyPct}` : '';
        addEventLog(
          state,
          'battle',
          `${dest.name} Muharebesi (${terrain.name} +%${report.defenseBonusPct}${envTxt}): ${winName} kazandı! (Saldıran -${report.attackerLosses.toLocaleString('tr-TR')}, Savunan -${report.defenderLosses.toLocaleString('tr-TR')})`,
          captured ? '⚔️' : '🛡️'
        );
      }
    }
  }

  // 4. Economy, Population, Happiness, Stability, Technology & Timers Tick
  tickEconomyAndWorld(state);

  // Refresh offscreen map cache (occupation stripes / captures)
  state.mapDirtyVersion = (state.mapDirtyVersion || 0) + 1;

  // 5. Advance calendar
  state.turn++;
  state.month += state.monthsPerTurn;
  while (state.month > 12) {
    state.month -= 12;
    state.year++;
  }

  state.lastBattles = battles;
  return {
    movements: activeMovements,
    battles,
  };
}

function tickEconomyAndWorld(state) {
  // Pre-index provinces by owner & controller ONCE (O(P) instead of O(N*P) across 137 nations!)
  const ownedByNation = new Map();
  const ctrlByNation = new Map();
  for (const p of state.provinces) {
    if (!ownedByNation.has(p.ownerId)) ownedByNation.set(p.ownerId, []);
    ownedByNation.get(p.ownerId).push(p);
    if (!ctrlByNation.has(p.controllerId)) ctrlByNation.set(p.controllerId, []);
    ctrlByNation.get(p.controllerId).push(p);
  }

  // Update nations' treasury, tech, MP, DP
  for (const nation of Object.values(state.nations)) {
    if (!nation.alive) continue;
    const controlled = ctrlByNation.get(nation.id) || [];
    const owned = ownedByNation.get(nation.id) || [];
    if (owned.length === 0) {
      nation.alive = false;
      continue;
    }

    const fin = computeNationEconomyPreview(state, nation.id);
    nation.treasury = Math.round(nation.treasury + fin.netIncome);

    // If deep in debt, disband a slice of army automatically so treasury recovers
    if (nation.treasury < -600) {
      for (const p of controlled) {
        if (p.army > 200) p.army = Math.round(p.army * 0.88);
      }
    }

    // Technology progress
    nation.techProgress += fin.researchGain;
    while (nation.techProgress >= 100) {
      nation.techProgress -= 100;
      nation.techLevel = Number((nation.techLevel + 0.02).toFixed(2));
      nation.techPoints += 1;
      if (nation.isPlayer) {
        addEventLog(
          state,
          'tech',
          `Teknoloji Seviyesi ${nation.techLevel.toFixed(2)} oldu! +1 Teknoloji Puanı kazandınız.`,
          '🔬'
        );
      }
    }

    // Regenerate Movement Points & Diplomacy Points
    nation.maxMp = computeNationMaxMp(controlled.length);
    nation.mp = nation.maxMp;
    nation.maxDp = computeNationMaxDp(owned.length);
    nation.dp = Number(Math.min(nation.maxDp, nation.dp + 1.1).toFixed(2));
  }

  // Update every province's population, economy, happiness & stability
  for (const p of state.provinces) {
    const ctrl = state.nations[p.controllerId];
    if (!ctrl || !ctrl.alive) continue;
    const terrain = getTerrain(p.terrain);
    const farmMult = 1 + (p.buildings.farm || 0) * 0.25;
    const workshopMult = 1 + (p.buildings.workshop || 0) * 0.18;
    const towerBonus = (p.buildings.tower || 0) * 3;

    // Happiness moves smoothly toward equilibrium from tax vs goods
    const targetHappy = Math.max(
      22,
      Math.min(100, 78 - (ctrl.sliders.tax - 0.15) * 165 + (ctrl.sliders.goods - 0.1) * 120 + (p.ownerId === p.controllerId ? 0 : -18))
    );
    p.happiness = Math.round(Math.max(15, Math.min(100, p.happiness + (targetHappy - p.happiness) * 0.24)));

    // Stability recovery (faster when assimilating or with watchtower)
    if (p.ownerId === p.controllerId) {
      let stabGain = 1.2 + towerBonus * 0.5 + (p.happiness >= 65 ? 0.8 : -0.6);
      if (p.assimilating > 0) {
        stabGain += 7;
        p.assimilating--;
      }
      p.stability = Math.round(Math.max(20, Math.min(100, p.stability + stabGain)));
    } else {
      // Occupied provinces lose stability slowly
      p.stability = Math.max(25, p.stability - 2);
    }

    // Realistic monthly demographic growth (~1.1% - 2.4% per year boosted by farms & happiness)
    const popRate =
      0.0012 *
      terrain.popGrowthMod *
      farmMult *
      (1 + ctrl.techBonus.popGrowth * 0.08) *
      (0.55 + (p.happiness / 100) * 0.7) *
      (1 + ctrl.sliders.goods * 1.4);
    p.population = Math.round(p.population * (1 + popRate));

    // Economy growth from investments
    const ecoRate =
      (0.002 + ctrl.sliders.investments * 0.055) *
      terrain.economyMod *
      workshopMult *
      (0.45 + (p.stability / 100) * 0.55) *
      (p.ownerId === p.controllerId ? 1.0 : 0.25);
    p.economy = Math.round(p.economy * (1 + ecoRate));
  }

  // Tick diplomatic timers (truces, non-aggression pacts, reparations, natural relation drift)
  for (const rec of Object.values(state.diplomacy)) {
    if (rec.truce > 0) rec.truce--;
    if (rec.nonAggression > 0) rec.nonAggression--;
    if (rec.reparations && rec.reparations.turnsLeft > 0) {
      rec.reparations.turnsLeft--;
      if (rec.reparations.turnsLeft === 0) rec.reparations = null;
    }
    // Slight natural relation drift toward 0 in peacetime
    if (!rec.atWar && !rec.alliance) {
      if (rec.relation > 5) rec.relation = Math.max(0, rec.relation - 0.5);
      else if (rec.relation < -5) rec.relation = Math.min(0, rec.relation + 0.4);
    }
  }

  // Recompute clean next-turn income previews
  for (const nation of Object.values(state.nations)) {
    if (nation.alive) {
      nation.lastTurnIncome = computeNationEconomyPreview(state, nation.id);
    }
  }
}
