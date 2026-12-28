// Legitimate Grand Marshal Auto-Commander (100% real game rules: real gold, MP, DP, climate & terrain battles, peace treaties!)
// Can command any player nation turn-by-turn when the player enables "🤖 Otomatik Fetih" in Single-Player mode.

import { evaluateConquestDifficulty } from '../data/climates.js';
import {
  areAtWar,
  breakAlliance,
  calculateWarScore,
  declareWar,
  evaluatePeaceTreaty,
  executePeaceTreaty,
  getActiveWars,
  getProvinceWarCost,
  getRelationRecord,
} from './diplomacy.js';
import {
  allocateTechPoint,
  getAvailableTroops,
  planMoveOrder,
  recruitArmy,
} from './turnEngine.js';

export function planGrandMarshalTurn(state, nationId) {
  const nation = state.nations[nationId];
  if (!nation || !nation.alive) return { conqueredAll: false };

  const totalProvs = state.provinces.length;
  let myOwnedCount = 0;
  const myCtrl = [];
  const provsByOwner = new Map();

  for (const p of state.provinces) {
    if (p.ownerId === nationId) myOwnedCount++;
    if (p.controllerId === nationId) myCtrl.push(p);
    if (!provsByOwner.has(p.ownerId)) provsByOwner.set(p.ownerId, []);
    provsByOwner.get(p.ownerId).push(p);
  }

  if (myOwnedCount >= totalProvs) {
    return { conqueredAll: true };
  }

  // Optimal imperial war-economy sliders
  nation.sliders.tax = myOwnedCount > 300 ? 0.22 : 0.24;
  nation.sliders.goods = 0.14;
  nation.sliders.investments = 0.08;
  nation.sliders.research = 0.14;

  // Reject incoming enemy peace offers automatically while pushing for full victory
  if (state.pendingOffers.length > 0) {
    state.pendingOffers = state.pendingOffers.filter((o) => o.toId !== nationId);
  }

  // 1. Spend all earned Technology Points
  while (nation.techPoints > 0) {
    const order = ['attack', 'upkeep', 'tax', 'defense', 'economy', 'popGrowth'];
    const branch = order.find((k) => (nation.techBonus[k] || 0) < 10);
    if (!branch) break;
    allocateTechPoint(state, nationId, branch);
  }

  // 2. Sign Peace Treaties: 100% total annexation immediately, or partial annexation if blocked by 3rd-party/stalled
  const thirdPartyBlockers = new Set();
  for (const enemyId of getActiveWars(state, nationId)) {
    const enemyProvs = provsByOwner.get(enemyId) || [];
    const occByMe = enemyProvs.filter((p) => p.controllerId === nationId);

    if (enemyProvs.length > 0 && occByMe.length === enemyProvs.length) {
      executePeaceTreaty(state, nationId, enemyId, enemyProvs.map((p) => p.id), false);
      continue;
    }

    // Track any 3rd-party AI holding part of our enemy so we can declare war on them too!
    for (const ep of enemyProvs) {
      if (ep.controllerId !== enemyId && ep.controllerId !== nationId) {
        thirdPartyBlockers.add(ep.controllerId);
      }
    }

    const rec = getRelationRecord(state, nationId, enemyId);
    const dur = state.turn - (rec.warStartTurn || 0);
    const hasThirdParty = enemyProvs.some((p) => p.controllerId !== enemyId && p.controllerId !== nationId);
    if ((hasThirdParty && occByMe.length > 0 && dur >= 4) || (dur >= 16 && occByMe.length > 0)) {
      const ws = calculateWarScore(state, nationId, enemyId);
      const demanded = [];
      let spent = 0;
      for (const ep of [...occByMe].sort((a, b) => b.economy - a.economy)) {
        const c = getProvinceWarCost(ep, nationId, enemyProvs.length);
        if (spent + c <= ws.starsAvailable) {
          demanded.push(ep.id);
          spent += c;
        }
      }
      if (demanded.length > 0 && evaluatePeaceTreaty(state, nationId, enemyId, demanded, false).accepted) {
        executePeaceTreaty(state, nationId, enemyId, demanded, false);
      }
    }
  }

  // Re-check victory right after peace treaties!
  if (state.provinces.every((p) => p.ownerId === nationId)) {
    return { conqueredAll: true };
  }

  // 3. Declare War on adjacent foreign nations (controlled fronts early -> total global blitz late!)
  const adjForeign = new Set();
  for (const p of myCtrl) {
    for (const nid of p.allNeighbors) {
      const np = state.provinces[nid];
      if (np && np.controllerId !== nationId) adjForeign.add(np.controllerId);
    }
  }

  const aliveOthers = Object.values(state.nations).filter((n) => n.alive && n.id !== nationId).length;
  const maxWars =
    aliveOthers <= 12 ? 12 : myOwnedCount < 150 ? 2 : myOwnedCount < 450 ? 3 : myOwnedCount < 1100 ? 6 : 10;

  let activeWars = getActiveWars(state, nationId);
  if (activeWars.length < maxWars && nation.dp >= 1.0 && nation.treasury > 2200) {
    const candidates = [...new Set([...thirdPartyBlockers, ...adjForeign])]
      .filter((id) => !areAtWar(state, nationId, id) && state.nations[id]?.alive)
      .map((id) => {
        const provs = provsByOwner.get(id) || [];
        return {
          id,
          isBlocker: thirdPartyBlockers.has(id) ? 0 : 1,
          count: provs.length,
          army: provs.reduce((s, p) => s + p.army, 0),
        };
      })
      .sort((a, b) => a.isBlocker - b.isBlocker || a.count - b.count || a.army - b.army);

    for (const c of candidates) {
      if (activeWars.length >= maxWars || nation.dp < 1.0) break;
      const rec = getRelationRecord(state, nationId, c.id);
      if (rec.alliance) breakAlliance(state, nationId, c.id);
      if (rec.truce > 0 || rec.nonAggression > 0) continue;
      if (declareWar(state, nationId, c.id).ok) activeWars.push(c.id);
    }
  }

  // 4. BFS distance from every active war enemy province (plus enemy-occupied friendly provinces!)
  const distToEnemy = new Int16Array(totalProvs).fill(9999);
  const q = [];
  for (const p of state.provinces) {
    if (areAtWar(state, nationId, p.controllerId)) {
      distToEnemy[p.id] = 0;
      q.push(p.id);
    }
  }
  for (let qi = 0; qi < q.length; qi++) {
    const u = q[qi];
    const nd = distToEnemy[u] + 1;
    for (const v of state.provinces[u].allNeighbors) {
      if (distToEnemy[v] > nd) {
        distToEnemy[v] = nd;
        q.push(v);
      }
    }
  }

  // 5. Smart Recruitment on Frontline (dist=1) AND staging provinces (dist=2) when frontline is small-pop vs big fortress!
  const frontProvs = myCtrl.filter((p) => distToEnemy[p.id] === 1);
  const recruitQueue = [];
  const stagingNeeded = new Set();

  for (const fp of frontProvs) {
    let maxNeed = 0;
    for (const nid of fp.allNeighbors) {
      const np = state.provinces[nid];
      if (!np || !areAtWar(state, nationId, np.controllerId)) continue;
      const diff = evaluateConquestDifficulty(state, nationId, np);
      const req = Math.ceil((np.army * (1 + diff.defenderTotalBonus) * 1.45) / diff.attackerEnvMult) + 500;
      if (req > maxNeed) maxNeed = req;
    }
    if (maxNeed > fp.army) {
      const deficit = maxNeed - fp.army;
      recruitQueue.push({ prov: fp, deficit });
      // If this frontline province's max per-turn draft can't cover deficit (e.g. tiny staging island!), draft in adjacent friendly staging tiles!
      if (fp.population * 0.024 < deficit) {
        for (const nid of fp.allNeighbors) {
          const adj = state.provinces[nid];
          if (adj && adj.controllerId === nationId && distToEnemy[nid] === 2) {
            stagingNeeded.add(adj.id);
          }
        }
      }
    }
  }

  for (const sid of stagingNeeded) {
    const sp = state.provinces[sid];
    if (sp) recruitQueue.push({ prov: sp, deficit: 25000 });
  }

  recruitQueue.sort((a, b) => b.deficit - a.deficit);
  for (const item of recruitQueue.slice(0, 14)) {
    if (nation.treasury < 1000 || nation.mp < 20.0) break;
    const maxGold = Math.floor((nation.treasury * 0.45) / 0.48);
    const maxPop = Math.floor(item.prov.population * 0.024);
    const cnt = Math.min(item.deficit + 2000, maxGold, maxPop);
    if (cnt >= 150) recruitArmy(state, nationId, item.prov.id, cnt);
  }

  // 6. Multi-directional Blitzkrieg Attacks from all Frontline Provinces
  const claimedTargets = new Set();
  frontProvs.sort((a, b) => b.army - a.army);

  for (const fp of frontProvs) {
    if (nation.mp < 0.8) break;
    let avail = getAvailableTroops(state, fp.id);
    if (avail < 120) continue;

    const adjEnemies = fp.allNeighbors
      .map((id) => state.provinces[id])
      .filter((np) => np && areAtWar(state, nationId, np.controllerId) && !claimedTargets.has(np.id))
      .sort((a, b) => a.army - b.army);

    for (let idx = 0; idx < adjEnemies.length; idx++) {
      const target = adjEnemies[idx];
      if (nation.mp < 0.8 || avail < 120) break;
      const diff = evaluateConquestDifficulty(state, nationId, target);
      const minWin =
        target.army === 0
          ? 120
          : Math.ceil((target.army * (1 + diff.defenderTotalBonus) * 1.32) / diff.attackerEnvMult) + 180;

      if (avail >= minWin) {
        const remaining = adjEnemies.length - idx;
        const send =
          remaining === 1
            ? avail
            : Math.min(avail - (remaining - 1) * 150, Math.max(minWin + 300, Math.floor(avail / remaining)));
        if (send >= minWin && planMoveOrder(state, nationId, fp.id, target.id, send, false).ok) {
          avail -= send;
          claimedTargets.add(target.id);
        }
      }
    }
  }

  // 7. March Rear Armies Forward to Concentrate on Active Fronts & Island Bridges
  const rear = myCtrl
    .filter((p) => distToEnemy[p.id] > 1 && distToEnemy[p.id] < 9999 && getAvailableTroops(state, p.id) >= 300)
    .sort((a, b) => distToEnemy[a.id] - distToEnemy[b.id] || getAvailableTroops(state, b.id) - getAvailableTroops(state, a.id));

  for (const rp of rear.slice(0, 14)) {
    if (nation.mp < 0.8) break;
    const next = rp.allNeighbors
      .map((id) => state.provinces[id])
      .find((np) => np && np.controllerId === nationId && distToEnemy[np.id] < distToEnemy[rp.id]);
    if (next) {
      planMoveOrder(state, nationId, rp.id, next.id, getAvailableTroops(state, rp.id), false);
    }
  }

  return { conqueredAll: false };
}
