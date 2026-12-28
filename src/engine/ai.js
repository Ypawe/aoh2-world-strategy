// Optimized O(P) Autonomous AI Decision Engine (scales effortlessly to 137+ nations & 2,600+ provinces)

import { BUILDINGS, getBuildingCost } from '../data/buildings.js';
import { evaluateConquestDifficulty } from '../data/climates.js';
import { getTerrain } from '../data/terrains.js';
import {
  areAtWar,
  calculateWarScore,
  declareWar,
  executePeaceTreaty,
  getActiveWars,
  getProvinceWarCost,
  getRelationRecord,
} from './diplomacy.js';

export function runAIPlanning(state) {
  const aiOrders = [];

  // Pre-index provinces by controller & owner ONCE per turn (O(P) instead of O(N*P)!)
  const ctrlByNation = new Map();
  const ownedByNation = new Map();
  const statsByNation = new Map();

  for (const p of state.provinces) {
    if (!ctrlByNation.has(p.controllerId)) ctrlByNation.set(p.controllerId, []);
    ctrlByNation.get(p.controllerId).push(p);

    if (!ownedByNation.has(p.ownerId)) ownedByNation.set(p.ownerId, []);
    ownedByNation.get(p.ownerId).push(p);

    let st = statsByNation.get(p.controllerId);
    if (!st) {
      st = { population: 0, economy: 0, army: 0 };
      statsByNation.set(p.controllerId, st);
    }
    st.population += p.population;
    st.economy += p.economy;
    st.army += p.army;
  }

  const aliveNations = Object.values(state.nations).filter((n) => n.alive && !n.isPlayer);
  const totalWars = Object.values(state.diplomacy).filter((d) => d.atWar).length;
  let newWarsThisTurn = 0;

  for (const nation of aliveNations) {
    const ownedProvs = ctrlByNation.get(nation.id);
    if (!ownedProvs || ownedProvs.length === 0) continue;

    const enemies = getActiveWars(state, nation.id);
    const inWar = enemies.length > 0;
    const stats = statsByNation.get(nation.id) || { population: 0, economy: 0, army: 0 };

    // 1. Spend tech points
    while (nation.techPoints > 0) {
      const branches = inWar ? ['attack', 'defense', 'upkeep'] : ['economy', 'tax', 'attack', 'defense', 'popGrowth'];
      const pick = branches[Math.floor(Math.random() * branches.length)];
      nation.techBonus[pick] = (nation.techBonus[pick] || 0) + 1;
      nation.techPoints--;
    }

    // 2. Tune budget sliders
    if (inWar) {
      nation.sliders.tax = nation.treasury < 300 ? 0.22 : 0.18;
      nation.sliders.goods = 0.1;
      nation.sliders.investments = 0.05;
      nation.sliders.research = 0.08;
    } else {
      nation.sliders.tax = nation.treasury < 400 ? 0.19 : 0.15;
      nation.sliders.goods = 0.13;
      nation.sliders.investments = 0.13;
      nation.sliders.research = 0.12;
    }

    // 3. Identify neighbor nations & border fronts
    const neighborNations = new Set();
    const borderProvs = [];
    const enemyBorderProvs = [];

    for (const p of ownedProvs) {
      let touchesForeign = false;
      let touchesEnemy = false;
      for (const nid of p.allNeighbors) {
        const np = state.provinces[nid];
        if (!np || np.controllerId === nation.id) continue;
        touchesForeign = true;
        neighborNations.add(np.controllerId);
        if (areAtWar(state, nation.id, np.controllerId)) {
          touchesEnemy = true;
        }
      }
      if (touchesForeign) borderProvs.push(p);
      if (touchesEnemy) enemyBorderProvs.push(p);
    }

    // 4. Peace Treaty evaluation for active wars
    for (const enemyId of enemies) {
      const rec = getRelationRecord(state, nation.id, enemyId);
      const warDuration = state.turn - (rec.warStartTurn || 0);
      const ws = calculateWarScore(state, nation.id, enemyId);

      const wantsPeace =
        ws.score >= 100 ||
        (ws.score >= 48 && warDuration >= 4) ||
        (ws.score >= 22 && warDuration >= 10) ||
        (warDuration >= 18 && ws.score >= -10);

      if (wantsPeace) {
        const enemyProvsAll = ownedByNation.get(enemyId) || [];
        const enemyProvs = enemyProvsAll
          .filter((p) => p.controllerId === nation.id)
          .sort((a, b) => b.economy - a.economy);

        const demanded = [];
        let spent = 0;
        for (const ep of enemyProvs) {
          const c = getProvinceWarCost(ep, nation.id, enemyProvsAll.length);
          if (spent + c <= ws.starsAvailable) {
            demanded.push(ep.id);
            spent += c;
          }
        }
        const wantRep = ws.score >= 35 && spent + 10 <= ws.starsAvailable;

        if (enemyId === state.playerNationId) {
          const alreadyPending = state.pendingOffers.some(
            (o) => o.type === 'peace' && o.fromId === nation.id && o.toId === enemyId
          );
          if (!alreadyPending && (demanded.length > 0 || ws.score >= 10 || warDuration >= 10)) {
            state.pendingOffers.push({
              id: ++state.offerSeq,
              type: 'peace',
              fromId: nation.id,
              toId: enemyId,
              demandedProvIds: demanded,
              warReparations: wantRep,
              turn: state.turn,
            });
          }
        } else {
          executePeaceTreaty(state, nation.id, enemyId, demanded, wantRep);
        }
      }
    }

    const activeEnemiesNow = getActiveWars(state, nation.id);

    // 5. Opportunistic War Declaration (dynamic across all 4 continents without chaotic spam)
    if (
      activeEnemiesNow.length === 0 &&
      state.turn >= 3 &&
      totalWars + newWarsThisTurn < 16 &&
      newWarsThisTurn < 3 &&
      nation.dp >= 1.2 &&
      nation.treasury > 500
    ) {
      let bestTarget = null;
      let bestDesire = 0;
      for (const nid of neighborNations) {
        const target = state.nations[nid];
        if (!target?.alive) continue;
        const rec = getRelationRecord(state, nation.id, nid);
        if (rec.atWar || rec.truce > 0 || rec.alliance || rec.nonAggression > 0) continue;
        if (rec.relation > 15) continue;

        const tSt = statsByNation.get(nid) || { army: 0, economy: 0 };
        const strengthRatio = (stats.army + stats.economy * 0.03) / Math.max(1, tSt.army + tSt.economy * 0.03);
        if (strengthRatio < 1.05) continue;

        const hostility = (20 - rec.relation) / 100;
        const desire = strengthRatio * 0.45 + hostility * 0.6 + nation.aggression * 0.5;
        const playerGrace = nid === state.playerNationId && state.turn < 6 ? 0.3 : 1.0;
        if (desire * playerGrace > bestDesire) {
          bestDesire = desire * playerGrace;
          bestTarget = nid;
        }
      }

      if (bestTarget && bestDesire > 1.32 && Math.random() < 0.032 * nation.aggression) {
        const res = declareWar(state, nation.id, bestTarget);
        if (res.ok) {
          newWarsThisTurn++;
          activeEnemiesNow.push(bestTarget);
        }
      }
    }

    // 6. Assimilate unstable provinces
    for (const p of ownedProvs) {
      if (p.ownerId === nation.id && p.stability < 72 && p.assimilating <= 0 && nation.treasury > 180 && nation.mp >= 0.4) {
        nation.treasury -= 110;
        nation.mp = Math.max(0, nation.mp - 0.3);
        p.assimilating = 3;
        break;
      }
    }

    // 7. Recruit armies (calibrated for realistic 2026 national populations)
    const desiredArmy = inWar
      ? Math.round(stats.population * 0.0011 + stats.economy * 0.015)
      : Math.round(stats.population * 0.00042 + stats.economy * 0.008);
    const recruitTargets = enemyBorderProvs.length ? enemyBorderProvs : borderProvs.length ? borderProvs : ownedProvs;

    if (stats.army < desiredArmy && nation.treasury > 260 && nation.mp >= 0.5) {
      const sortedTargets = [...recruitTargets].sort((a, b) => a.army - b.army);
      let recruitOps = 0;
      for (const p of sortedTargets) {
        if (recruitOps >= (inWar ? 3 : 1)) break;
        if (nation.treasury < 220 || nation.mp < 0.5) break;
        const unitCost = Math.max(0.28, 0.48 * (1 - (p.buildings.armory || 0) * 0.1));
        const maxByPop = Math.floor(p.population * 0.015);
        const maxByGold = Math.floor((nation.treasury * (inWar ? 0.45 : 0.22)) / unitCost);
        const count = Math.min(maxByPop, maxByGold, inWar ? 6500 : 2200);
        if (count >= 120) {
          const cost = Math.round(count * unitCost);
          nation.treasury -= cost;
          nation.mp = Math.max(0, Number((nation.mp - 0.4).toFixed(2)));
          p.population = Math.max(5000, p.population - count);
          p.army += count;
          stats.army += count;
          recruitOps++;
        }
      }
    }

    // 8. Construct buildings in peacetime
    if (!inWar && nation.treasury > 650 && nation.mp >= 0.5 && Math.random() < 0.3) {
      const buildProv = ownedProvs[Math.floor(Math.random() * ownedProvs.length)];
      const candidates = ['farm', 'workshop', 'fort', 'library', 'armory'];
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      const lvl = buildProv.buildings[pick] || 0;
      const cost = getBuildingCost(pick, lvl);
      if (lvl < BUILDINGS[pick].maxLevel && nation.treasury >= cost + 300) {
        nation.treasury -= cost;
        nation.mp = Math.max(0, Number((nation.mp - BUILDINGS[pick].mpCost).toFixed(2)));
        buildProv.buildings[pick] = lvl + 1;
      }
    }

    // 9. Plan Military Movements & Attacks
    const reserved = new Map();
    const getAvail = (prov) => prov.army - (reserved.get(prov.id) || 0);

    if (activeEnemiesNow.length > 0) {
      let attacksPlanned = 0;
      for (const p of ownedProvs) {
        if (attacksPlanned >= 10 || nation.mp < 0.5) break;
        const avail = getAvail(p);
        if (avail < 250) continue;

        let bestEnemyTarget = null;
        let bestScore = -Infinity;

        for (const nid of p.allNeighbors) {
          const target = state.provinces[nid];
          if (!target || !areAtWar(state, nation.id, target.controllerId)) continue;
          const envDiff = evaluateConquestDifficulty(state, nation.id, target);
          const defMult = 1 + envDiff.defenderTotalBonus;
          const effectiveAtt = avail * envDiff.attackerEnvMult;
          const effectiveDef = target.army * defMult;
          const ratio = effectiveAtt / Math.max(120, effectiveDef);
          if (ratio < 0.92) continue;
          const priority = ratio * 2 + (target.ownerId === nation.id ? 2.5 : 0) + (target.isCapital ? 2.0 : 0);
          if (priority > bestScore) {
            bestScore = priority;
            bestEnemyTarget = target;
          }
        }

        if (bestEnemyTarget) {
          const sendTroops = Math.max(150, Math.round(avail * 0.78));
          const isSea = !p.neighbors.includes(bestEnemyTarget.id);
          aiOrders.push({
            id: ++state.orderSeq,
            nationId: nation.id,
            fromId: p.id,
            toId: bestEnemyTarget.id,
            troops: sendTroops,
            isSea,
          });
          reserved.set(p.id, (reserved.get(p.id) || 0) + sendTroops);
          nation.mp = Math.max(0, Number((nation.mp - 0.5).toFixed(2)));
          attacksPlanned++;
        }
      }

      if (enemyBorderProvs.length > 0) {
        const frontSet = new Set(enemyBorderProvs.map((f) => f.id));
        const frontSample = enemyBorderProvs.slice(0, 10);
        let rearMoves = 0;
        for (const p of ownedProvs) {
          if (rearMoves >= 6 || nation.mp < 0.5 || frontSet.has(p.id)) continue;
          const avail = getAvail(p);
          if (avail < 320) continue;

          let bestStep = null;
          let bestDist = Infinity;
          for (const nid of p.allNeighbors) {
            const np = state.provinces[nid];
            if (!np || np.controllerId !== nation.id) continue;
            for (const fp of frontSample) {
              const d = (np.lon - fp.lon) ** 2 + (np.lat - fp.lat) ** 2;
              if (d < bestDist) {
                bestDist = d;
                bestStep = np;
              }
            }
          }
          if (bestStep) {
            const sendTroops = Math.round(avail * 0.72);
            if (sendTroops >= 150) {
              aiOrders.push({
                id: ++state.orderSeq,
                nationId: nation.id,
                fromId: p.id,
                toId: bestStep.id,
                troops: sendTroops,
                isSea: !p.neighbors.includes(bestStep.id),
              });
              reserved.set(p.id, (reserved.get(p.id) || 0) + sendTroops);
              nation.mp = Math.max(0, Number((nation.mp - 0.4).toFixed(2)));
              rearMoves++;
            }
          }
        }
      }
    } else if (borderProvs.length > 0 && Math.random() < 0.18) {
      const borderSet = new Set(borderProvs.map((b) => b.id));
      for (const p of ownedProvs) {
        if (borderSet.has(p.id) || p.isCapital || p.army < 650 || nation.mp < 0.6) continue;
        const adjBorder = p.allNeighbors
          .map((id) => state.provinces[id])
          .find((np) => np && np.controllerId === nation.id && borderSet.has(np.id));
        if (adjBorder) {
          const sendTroops = Math.round(p.army * 0.45);
          aiOrders.push({
            id: ++state.orderSeq,
            nationId: nation.id,
            fromId: p.id,
            toId: adjBorder.id,
            troops: sendTroops,
            isSea: !p.neighbors.includes(adjBorder.id),
          });
          reserved.set(p.id, (reserved.get(p.id) || 0) + sendTroops);
          nation.mp = Math.max(0, Number((nation.mp - 0.4).toFixed(2)));
          break;
        }
      }
    }
  }

  return aiOrders;
}
