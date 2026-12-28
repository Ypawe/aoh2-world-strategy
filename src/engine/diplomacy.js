// Diplomacy system: relations, wars, alliances, non-aggression pacts, truces,
// War Score calculation, and AoH2-style Peace Treaty negotiation & annexation.

export function pairKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function getRelationRecord(state, a, b) {
  if (a === b) return null;
  const key = pairKey(a, b);
  if (!state.diplomacy[key]) {
    state.diplomacy[key] = {
      a: a < b ? a : b,
      b: a < b ? b : a,
      relation: 0,
      atWar: false,
      warStartTurn: 0,
      alliance: false,
      nonAggression: 0,
      truce: 0,
      reparations: null, // { payerId, receiverId, turnsLeft, rate }
      battlesWon: { [a]: 0, [b]: 0 },
    };
  }
  return state.diplomacy[key];
}

export function areAtWar(state, a, b) {
  if (!a || !b || a === b) return false;
  return Boolean(getRelationRecord(state, a, b).atWar);
}

export function areAllied(state, a, b) {
  if (!a || !b || a === b) return false;
  return Boolean(getRelationRecord(state, a, b).alliance);
}

export function getActiveWars(state, nationId) {
  const enemies = [];
  for (const rec of Object.values(state.diplomacy)) {
    if (!rec.atWar) continue;
    if (rec.a === nationId) enemies.push(rec.b);
    else if (rec.b === nationId) enemies.push(rec.a);
  }
  return enemies.filter((id) => state.nations[id]?.alive);
}

export function getAllies(state, nationId) {
  const allies = [];
  for (const rec of Object.values(state.diplomacy)) {
    if (!rec.alliance) continue;
    if (rec.a === nationId) allies.push(rec.b);
    else if (rec.b === nationId) allies.push(rec.a);
  }
  return allies.filter((id) => state.nations[id]?.alive);
}

export function addEventLog(state, type, text, icon = '📜') {
  state.eventLog.unshift({
    id: ++state.eventSeq,
    turn: state.turn,
    date: formatGameDate(state),
    type,
    icon,
    text,
  });
  if (state.eventLog.length > 80) state.eventLog.length = 80;
}

const TR_MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

export function formatGameDate(state) {
  return `${TR_MONTHS[(state.month - 1) % 12]} ${state.year}`;
}

export function declareWar(state, attackerId, defenderId, skipDpCost = false) {
  if (attackerId === defenderId) return { ok: false, error: 'Kendinize savaş ilan edemezsiniz.' };
  const attacker = state.nations[attackerId];
  const defender = state.nations[defenderId];
  if (!attacker?.alive || !defender?.alive) return { ok: false, error: 'Geçersiz devlet.' };

  const rec = getRelationRecord(state, attackerId, defenderId);
  if (rec.atWar) return { ok: false, error: 'Zaten savaş halindesiniz.' };
  if (rec.truce > 0) return { ok: false, error: `Ateşkes sürüyor (${rec.truce} tur kaldı).` };
  if (rec.alliance) return { ok: false, error: 'Müttefike savaş ilan etmeden önce ittifakı bozmalısınız.' };
  if (rec.nonAggression > 0) return { ok: false, error: `Saldırmazlık paktı yürürlükte (${rec.nonAggression} tur).` };

  const dpCost = 1.0;
  if (!skipDpCost && attacker.dp < dpCost) {
    return { ok: false, error: `Yetersiz Diplomasi Puanı (Gerekli: ${dpCost.toFixed(1)} DP).` };
  }

  if (!skipDpCost) attacker.dp = Math.max(0, Number((attacker.dp - dpCost).toFixed(2)));
  rec.atWar = true;
  rec.warStartTurn = state.turn;
  rec.relation = Math.max(-100, rec.relation - 55);
  rec.battlesWon = { [attackerId]: 0, [defenderId]: 0 };

  addEventLog(state, 'war', `${attacker.name}, ${defender.name} devletine savaş ilan etti!`, '⚔️');
  return { ok: true };
}

export function improveRelations(state, actorId, targetId) {
  const actor = state.nations[actorId];
  const target = state.nations[targetId];
  if (!actor || !target || actorId === targetId) return { ok: false, error: 'Geçersiz hedef.' };
  const rec = getRelationRecord(state, actorId, targetId);
  if (rec.atWar) return { ok: false, error: 'Savaş halindeki devletle ilişki geliştirilemez.' };
  const dpCost = 0.6;
  if (actor.dp < dpCost) return { ok: false, error: `Yetersiz DP (Gerekli: ${dpCost}).` };

  actor.dp = Number((actor.dp - dpCost).toFixed(2));
  rec.relation = Math.min(100, rec.relation + 18);
  addEventLog(state, 'diplomacy', `${actor.name}, ${target.name} ile ilişkilerini geliştirdi (${rec.relation}).`, '🤝');
  return { ok: true };
}

export function insultNation(state, actorId, targetId) {
  const actor = state.nations[actorId];
  const target = state.nations[targetId];
  if (!actor || !target || actorId === targetId) return { ok: false, error: 'Geçersiz hedef.' };
  const rec = getRelationRecord(state, actorId, targetId);
  const dpCost = 0.4;
  if (actor.dp < dpCost) return { ok: false, error: `Yetersiz DP (Gerekli: ${dpCost}).` };

  actor.dp = Number((actor.dp - dpCost).toFixed(2));
  rec.relation = Math.max(-100, rec.relation - 24);
  if (rec.alliance && rec.relation < 0) rec.alliance = false;
  addEventLog(state, 'diplomacy', `${actor.name}, ${target.name} devletine diplomatik nota / hakaret gönderdi.`, '💢');
  return { ok: true };
}

export function proposeNonAggression(state, actorId, targetId) {
  const actor = state.nations[actorId];
  const target = state.nations[targetId];
  if (!actor || !target || actorId === targetId) return { ok: false, error: 'Geçersiz hedef.' };
  const rec = getRelationRecord(state, actorId, targetId);
  if (rec.atWar) return { ok: false, error: 'Önce barış antlaşması imzalanmalı.' };
  if (rec.nonAggression > 0) return { ok: false, error: 'Zaten saldırmazlık paktı var.' };
  const dpCost = 0.8;
  if (actor.dp < dpCost) return { ok: false, error: `Yetersiz DP (Gerekli: ${dpCost}).` };

  actor.dp = Number((actor.dp - dpCost).toFixed(2));
  if (rec.relation >= -10) {
    rec.nonAggression = 15;
    rec.relation = Math.min(100, rec.relation + 10);
    addEventLog(state, 'diplomacy', `${actor.name} ve ${target.name} 15 turluk Saldırmazlık Paktı imzaladı.`, '🕊️');
    return { ok: true, accepted: true };
  }
  return { ok: true, accepted: false, error: `${target.name} teklifi reddetti (İlişki en az -10 olmalı).` };
}

export function proposeAlliance(state, actorId, targetId) {
  const actor = state.nations[actorId];
  const target = state.nations[targetId];
  if (!actor || !target || actorId === targetId) return { ok: false, error: 'Geçersiz hedef.' };
  const rec = getRelationRecord(state, actorId, targetId);
  if (rec.atWar) return { ok: false, error: 'Savaş halindeyken ittifak kurulamaz.' };
  if (rec.alliance) return { ok: false, error: 'Zaten müttefiksiniz.' };
  const dpCost = 1.2;
  if (actor.dp < dpCost) return { ok: false, error: `Yetersiz DP (Gerekli: ${dpCost}).` };

  actor.dp = Number((actor.dp - dpCost).toFixed(2));
  if (rec.relation >= 25) {
    rec.alliance = true;
    rec.relation = Math.min(100, rec.relation + 15);
    addEventLog(state, 'diplomacy', `${actor.name} ve ${target.name} resmi İttifak kurdu!`, '🛡️');
    return { ok: true, accepted: true };
  }
  return { ok: true, accepted: false, error: `${target.name} ittifakı reddetti (İlişki en az +25 olmalı).` };
}

export function breakAlliance(state, actorId, targetId) {
  const actor = state.nations[actorId];
  const target = state.nations[targetId];
  const rec = getRelationRecord(state, actorId, targetId);
  if (!rec?.alliance) return { ok: false, error: 'Aktif ittifak yok.' };
  rec.alliance = false;
  rec.relation = Math.max(-100, rec.relation - 30);
  addEventLog(state, 'diplomacy', `${actor.name}, ${target.name} ile ittifakını feshetti.`, '💔');
  return { ok: true };
}

// ---------- WAR SCORE & PEACE TREATY SYSTEM (AoH2 Style) ----------

export function getProvinceWarCost(prov, occupierId, ownerTotalProvs = 15) {
  // Scale star cost relative to nation's administrative granularity so 81-province Turkey
  // and 16-state Germany both have balanced peace treaties!
  const scaleFactor = Math.max(0.28, Math.min(1.6, 14 / Math.max(4, ownerTotalProvs)));
  let base = (4 + prov.economy / 8500 + Math.min(18, prov.population / 1200000)) * scaleFactor;
  if (prov.isCapital) base += Math.max(4, Math.round(8 * scaleFactor));
  let cost = Math.round(base);
  // Occupied provinces cost 35% fewer stars, making conquest during war directly rewarding
  if (prov.controllerId === occupierId) {
    cost = Math.max(2, Math.round(cost * 0.65));
  } else {
    cost = Math.max(4, Math.round(cost * 1.45));
  }
  return Math.max(2, Math.min(35, cost));
}

export function calculateWarScore(state, sideA, sideB) {
  const rec = getRelationRecord(state, sideA, sideB);
  const provsA = state.provinces.filter((p) => p.ownerId === sideA);
  const provsB = state.provinces.filter((p) => p.ownerId === sideB);

  let bTotalWeight = 0;
  let bOccupiedByA = 0;
  for (const p of provsB) {
    const w = p.isCapital ? 3 : 1;
    bTotalWeight += w;
    if (p.controllerId === sideA) bOccupiedByA += w;
  }

  let aTotalWeight = 0;
  let aOccupiedByB = 0;
  for (const p of provsA) {
    const w = p.isCapital ? 3 : 1;
    aTotalWeight += w;
    if (p.controllerId === sideB) aOccupiedByB += w;
  }

  const occScoreA = bTotalWeight > 0 ? (bOccupiedByA / bTotalWeight) * 85 : 0;
  const occScoreB = aTotalWeight > 0 ? (aOccupiedByB / aTotalWeight) * 85 : 0;

  const winsA = rec.battlesWon?.[sideA] || 0;
  const winsB = rec.battlesWon?.[sideB] || 0;
  const battleDiff = Math.max(-20, Math.min(20, (winsA - winsB) * 4));

  // Total annexation bonus if 100% of enemy provinces are occupied
  let score = Math.round(occScoreA - occScoreB + battleDiff);
  if (provsB.length > 0 && bOccupiedByA === bTotalWeight) score = 100;
  if (provsA.length > 0 && aOccupiedByB === aTotalWeight) score = -100;
  score = Math.max(-100, Math.min(100, score));

  // Available Peace Treaty Stars for sideA (always at least 10 on white peace / slight lead, up to 100 on total victory)
  const starsAvailable =
    score >= 100
      ? 999
      : score > 0
        ? Math.max(12, Math.round(12 + score * 0.95))
        : Math.max(0, Math.round(10 + score * 0.5));

  return {
    score,
    starsAvailable,
    bOccupiedCount: provsB.filter((p) => p.controllerId === sideA).length,
    bTotalCount: provsB.length,
    aOccupiedCount: provsA.filter((p) => p.controllerId === sideB).length,
    aTotalCount: provsA.length,
    winsA,
    winsB,
  };
}

export function evaluatePeaceTreaty(state, proposerId, targetId, demandedProvIds = [], warReparations = false) {
  const ws = calculateWarScore(state, proposerId, targetId);
  let starsCost = 0;
  let includesUnoccupied = false;

  const targetTotalProvs = state.provinces.filter((p) => p.ownerId === targetId).length;

  for (const pid of demandedProvIds) {
    const p = state.provinces[pid];
    if (!p || p.ownerId !== targetId) continue;
    starsCost += getProvinceWarCost(p, proposerId, targetTotalProvs);
    if (p.controllerId !== proposerId) includesUnoccupied = true;
  }
  if (warReparations) starsCost += 10;

  // Full occupation => guaranteed total surrender acceptance
  if (ws.score >= 100) {
    return {
      accepted: true,
      starsAvailable: ws.starsAvailable,
      starsCost,
      warScore: ws.score,
      reason: 'Tam zafer! Düşman kayıtsız şartsız teslim oldu.',
    };
  }

  // White peace (no demands)
  if (demandedProvIds.length === 0 && !warReparations) {
    const rec = getRelationRecord(state, proposerId, targetId);
    const duration = state.turn - (rec.warStartTurn || 0);
    const accepted = ws.score >= -15 || duration >= 6;
    return {
      accepted,
      starsAvailable: ws.starsAvailable,
      starsCost: 0,
      warScore: ws.score,
      reason: accepted
        ? 'Beyaz Barış teklifi kabul edilebilir.'
        : 'Düşman şu an üstün olduğu için Beyaz Barışı reddediyor.',
    };
  }

  if (starsCost > ws.starsAvailable) {
    return {
      accepted: false,
      starsAvailable: ws.starsAvailable,
      starsCost,
      warScore: ws.score,
      reason: `Yetersiz Savaş Yıldızı (${starsCost}★ gerekli, ${ws.starsAvailable}★ mevcut). Daha fazla eyalet işgal edin.`,
    };
  }

  if (includesUnoccupied && ws.score < 35) {
    return {
      accepted: false,
      starsAvailable: ws.starsAvailable,
      starsCost,
      warScore: ws.score,
      reason: 'İşgal etmediğiniz eyaletleri almak için en az +%35 savaş skoru gerekir.',
    };
  }

  return {
    accepted: true,
    starsAvailable: ws.starsAvailable,
    starsCost,
    warScore: ws.score,
    reason: 'Antlaşma koşulları kabul edilecek.',
  };
}

export function executePeaceTreaty(state, winnerId, loserId, demandedProvIds = [], warReparations = false) {
  const winner = state.nations[winnerId];
  const loser = state.nations[loserId];
  const rec = getRelationRecord(state, winnerId, loserId);
  if (!winner || !loser || !rec?.atWar) return { ok: false, error: 'Aktif savaş bulunamadı.' };

  const annexedNames = [];
  const demandedSet = new Set(demandedProvIds);

  // 1. Transfer demanded provinces permanently
  for (const pid of demandedSet) {
    const p = state.provinces[pid];
    if (!p || p.ownerId !== loserId) continue;
    p.ownerId = winnerId;
    p.controllerId = winnerId;
    p.isCapital = false;
    p.stability = Math.min(p.stability, 48);
    p.happiness = Math.min(p.happiness, 56);
    annexedNames.push(p.name);
  }

  // Trigger map border mesh & offscreen base cache refresh when peace treaty finishes
  state.mapDirtyVersion = (state.mapDirtyVersion || 0) + 1;
  if (annexedNames.length > 0) {
    state.bordersVersion = (state.bordersVersion || 0) + 1;
  }

  // 2. Restore any non-demanded occupied provinces back to their legal owners
  for (const p of state.provinces) {
    if (p.ownerId === loserId && p.controllerId === winnerId) {
      p.controllerId = loserId;
      // Evacuate winner's occupying army back to winner's nearest province
      if (p.army > 0) {
        const home = findNearestOwnedProvince(state, winnerId, p);
        if (home) home.army += p.army;
        p.army = 0;
      }
    } else if (p.ownerId === winnerId && p.controllerId === loserId) {
      p.controllerId = winnerId;
      if (p.army > 0) {
        const home = findNearestOwnedProvince(state, loserId, p);
        if (home) home.army += p.army;
        p.army = 0;
      }
    }
  }

  // 3. Cancel any planned orders targeting each other
  state.plannedOrders = state.plannedOrders.filter((o) => {
    const to = state.provinces[o.toId];
    if (o.nationId === winnerId && to?.ownerId === loserId) return false;
    if (o.nationId === loserId && to?.ownerId === winnerId) return false;
    return true;
  });

  // 4. Relocate loser's capital or mark loser eliminated
  const loserProvs = state.provinces.filter((p) => p.ownerId === loserId);
  if (loserProvs.length === 0) {
    loser.alive = false;
    loser.capitalId = -1;
    // Release any third-party provinces previously occupied by the eliminated nation back to their owners
    for (const p of state.provinces) {
      if (p.controllerId === loserId && p.ownerId !== loserId) {
        p.controllerId = p.ownerId;
        p.army = 0;
      }
    }
    // Clear all other wars of eliminated nation
    for (const d of Object.values(state.diplomacy)) {
      if (d.a === loserId || d.b === loserId) {
        d.atWar = false;
        d.alliance = false;
      }
    }
  } else {
    if (!loserProvs.some((p) => p.id === loser.capitalId)) {
      loserProvs.sort((a, b) => b.economy - a.economy);
      loserProvs[0].isCapital = true;
      loser.capitalId = loserProvs[0].id;
    }
  }

  // 5. End war & establish truce + optional reparations
  rec.atWar = false;
  rec.truce = 12;
  rec.battlesWon = { [winnerId]: 0, [loserId]: 0 };
  if (warReparations && loser.alive) {
    rec.reparations = {
      payerId: loserId,
      receiverId: winnerId,
      turnsLeft: 12,
      rate: 0.14,
    };
  }

  // Remove any pending peace offers between these two
  state.pendingOffers = state.pendingOffers.filter(
    (o) => !((o.fromId === winnerId && o.toId === loserId) || (o.fromId === loserId && o.toId === winnerId))
  );

  if (!loser.alive) {
    addEventLog(state, 'peace', `${winner.name}, ${loser.name} devletini tamamen ilhak etti! (${annexedNames.length} eyalet)`, '👑');
  } else if (annexedNames.length > 0) {
    const sample = annexedNames.slice(0, 3).join(', ') + (annexedNames.length > 3 ? ` ve +${annexedNames.length - 3}` : '');
    addEventLog(
      state,
      'peace',
      `Barış Antlaşması: ${winner.name}, ${loser.name} devletinden ${annexedNames.length} eyalet aldı (${sample})${warReparations ? ' + Savaş Tazminatı' : ''}.`,
      '🕊️'
    );
  } else {
    addEventLog(state, 'peace', `${winner.name} ve ${loser.name} arasında Beyaz Barış imzalandı.`, '🕊️');
  }

  return { ok: true, annexedCount: annexedNames.length, eliminated: !loser.alive };
}

function findNearestOwnedProvince(state, nationId, fromProv) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.provinces) {
    if (p.controllerId !== nationId) continue;
    const d = (p.lon - fromProv.lon) ** 2 + (p.lat - fromProv.lat) ** 2;
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}
