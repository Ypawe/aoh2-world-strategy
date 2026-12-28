// Core game state loader & initializer (real Natural Earth 10m full Admin-1 TopoJSON -> automatic fallback)

import * as topojson from 'topojson-client';
import { SCENARIOS, getNationTemplate } from '../data/nations.js';
import { buildFallbackMapData } from '../data/fallbackMap.js';
import { addEventLog, getRelationRecord } from './diplomacy.js';

export async function loadMapGeoJSON() {
  try {
    const res = await fetch('/data/provinces.topo.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const topo = await res.json();
    const fc = topojson.feature(topo, topo.objects.provinces);
    if (!fc?.features?.length) throw new Error('Boş TopoJSON');
    return {
      topo,
      geo: fc,
      source: topo.meta?.source || 'natural-earth-10m-admin-1-full',
    };
  } catch (err) {
    console.warn('[map] Harita yüklenemedi, yerleşik Avrupa/Orta Doğu yedek haritası kullanılıyor:', err.message);
    return {
      topo: null,
      geo: buildFallbackMapData(),
      source: 'builtin-fallback',
    };
  }
}

export function computeNationMaxMp(controlledCount) {
  return Number(Math.min(28, 7.5 + Math.sqrt(Math.max(1, controlledCount)) * 2.1).toFixed(1));
}

export function computeNationMaxDp(ownedCount) {
  return Number(Math.min(10, 4.5 + Math.sqrt(Math.max(1, ownedCount)) * 0.65).toFixed(1));
}

export function createInitialGameState(mapData, scenarioId = 'modern_2026', playerNationId = 'TUR') {
  const scenario = SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[0];
  const armyMult = scenario.armyMultiplier || 1.0;
  const treasuryMult = scenario.treasuryMultiplier || 1.0;
  const aggBoost = scenario.aggressionBoost || 0.0;

  const provinces = [];
  const nationMap = {};

  // Build provinces from GeoJSON features
  mapData.geo.features.forEach((feat, idx) => {
    const p = feat.properties || {};
    const iso = p.iso || 'UNK';
    const neighbors = Array.isArray(p.neighbors) ? [...p.neighbors] : [];
    const seaNeighbors = Array.isArray(p.seaNeighbors) ? [...p.seaNeighbors] : [];
    const allNeighbors = [...new Set([...neighbors, ...seaNeighbors])];

    const isCapital = Boolean(p.isCapital);
    const isMajor = Boolean(p.isMajor || isCapital);
    const population = Math.max(20000, Math.round(p.basePop || 650000));
    const economy = Math.max(2800, Math.round(p.baseEco || 12000));

    const prov = {
      id: idx,
      name: p.name || `Eyalet ${idx + 1}`,
      ownerId: iso,
      controllerId: iso,
      originalOwnerId: iso,
      isCapital,
      isMajor,
      terrain: p.terrain || 'plains',
      lon: p.lon ?? 20,
      lat: p.lat ?? 42,
      neighbors,
      seaNeighbors,
      allNeighbors,
      population,
      economy,
      happiness: isCapital ? 82 : 76,
      stability: 95,
      army: 0,
      buildings: {
        farm: isCapital ? 1 : 0,
        workshop: isCapital ? 1 : 0,
        fort: 0,
        library: 0,
        armory: 0,
        tower: 0,
      },
      assimilating: 0,
      feature: feat,
    };
    provinces.push(prov);

    if (!nationMap[iso]) {
      const tpl = getNationTemplate(iso);
      nationMap[iso] = {
        id: iso,
        name: tpl.name,
        color: tpl.color,
        government: tpl.government || 'Cumhuriyet',
        aggression: Math.min(0.95, (tpl.aggression || 0.5) + aggBoost),
        isPlayer: iso === playerNationId,
        alive: true,
        capitalId: isCapital ? idx : -1,
        treasury: 0,
        mp: 8.0,
        maxMp: 8.0,
        dp: 4.5,
        maxDp: 5.0,
        sliders: {
          tax: 0.16,
          goods: 0.12,
          investments: 0.1,
          research: 0.12,
        },
        techLevel: tpl.startTech || 0.45,
        techProgress: 20,
        techPoints: 2,
        techBonus: {
          attack: 0,
          defense: 0,
          economy: 0,
          tax: 0,
          popGrowth: 0,
          upkeep: 0,
        },
        lastTurnIncome: {
          taxIncome: 0,
          productionIncome: 0,
          armyUpkeep: 0,
          goodsCost: 0,
          investmentCost: 0,
          researchCost: 0,
          reparationsNet: 0,
          netIncome: 0,
        },
      };
    }
    if (isCapital) nationMap[iso].capitalId = idx;
  });

  // Assign capitals, realistic starting treasuries, MP/DP caps, and strategic garrisons
  for (const nation of Object.values(nationMap)) {
    const owned = provinces.filter((p) => p.ownerId === nation.id);
    if (nation.capitalId === -1 && owned.length > 0) {
      owned[0].isCapital = true;
      owned[0].isMajor = true;
      nation.capitalId = owned[0].id;
    }

    const totalPop = owned.reduce((s, p) => s + p.population, 0);
    const totalEco = owned.reduce((s, p) => s + p.economy, 0);
    nation.treasury = Math.round((1100 + totalEco * 0.0085) * treasuryMult);
    nation.maxMp = computeNationMaxMp(owned.length);
    nation.mp = nation.maxMp;
    nation.maxDp = computeNationMaxDp(owned.length);
    nation.dp = nation.maxDp;

    // Distribute realistic national standing army to capital + major cities + key border cities
    const totalStartArmy = Math.round((900 + totalPop * 0.00024 + totalEco * 0.008) * armyMult);
    const capProv = provinces[nation.capitalId];
    if (capProv) {
      const capShare = owned.length <= 2 ? 0.72 : 0.28;
      capProv.army = Math.round(totalStartArmy * capShare);
      let remaining = totalStartArmy - capProv.army;

      const others = owned.filter((p) => p.id !== nation.capitalId);
      if (others.length > 0 && remaining > 0) {
        // Pick strategic garrison hubs (major cities + foreign border provinces, max 12 hubs)
        const scored = others.map((p) => {
          const touchesForeign = p.allNeighbors.some((nid) => provinces[nid]?.ownerId !== nation.id);
          const score = (p.isMajor ? 4 : 0) + (touchesForeign ? 2.5 : 0) + p.economy / Math.max(1, totalEco) * 15;
          return { p, score };
        });
        scored.sort((a, b) => b.score - a.score);
        const hubCount = Math.min(others.length, Math.max(2, Math.min(12, Math.round(Math.sqrt(owned.length) * 1.35))));
        const hubs = scored.slice(0, hubCount);
        const sumScore = hubs.reduce((s, h) => s + Math.max(0.5, h.score), 0);

        for (const h of hubs) {
          h.p.army = Math.max(180, Math.round((remaining * Math.max(0.5, h.score)) / sumScore));
        }
      }
    }
  }

  const resolvedPlayerId = nationMap[playerNationId] ? playerNationId : Object.keys(nationMap)[0];
  for (const n of Object.values(nationMap)) n.isPlayer = n.id === resolvedPlayerId;

  const state = {
    phase: 'select', // 'select' | 'planning' | 'resolving'
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    mapSource: mapData.source,
    topo: mapData.topo || null,
    bordersVersion: 1,
    mapDirtyVersion: 1,
    turn: 1,
    year: scenario.startYear,
    month: scenario.startMonth,
    monthsPerTurn: scenario.monthsPerTurn || 1,
    playerNationId: resolvedPlayerId,
    provinces,
    nations: nationMap,
    diplomacy: {},
    plannedOrders: [],
    orderSeq: 0,
    pendingOffers: [],
    offerSeq: 0,
    eventLog: [],
    eventSeq: 0,
    lastBattles: [],
    selectedProvinceId: nationMap[resolvedPlayerId]?.capitalId ?? 0,
  };

  seedInitialDiplomacy(state, scenario.id);

  for (const n of Object.values(state.nations)) {
    n.lastTurnIncome = computeNationEconomyPreview(state, n.id);
  }

  addEventLog(
    state,
    'system',
    `${scenario.name} başladı (${provinces.length} resmi idari eyalet). ${state.nations[resolvedPlayerId].name} yönetimindesiniz!`,
    '🌍'
  );

  return state;
}

function seedInitialDiplomacy(state, scenarioId) {
  const friendlyPairs = [
    ['TUR', 'AZE', 78, true],
    ['FRA', 'DEU', 62, true],
    ['GBR', 'FRA', 48, false],
    ['GBR', 'POL', 45, false],
    ['ESP', 'PRT', 60, false],
    ['SWE', 'NOR', 72, true],
    ['SWE', 'FIN', 68, true],
    ['POL', 'UKR', 55, false],
    ['GRC', 'CYP', 78, true],
    ['RUS', 'BLR', 70, true],
    ['AUT', 'DEU', 62, false],
    ['NLD', 'BEL', 68, false],
    ['CZE', 'SVK', 70, false],
    ['EGY', 'SAU', 45, false],
    ['IRN', 'SYR', 48, false],
    ['SRB', 'RUS', 48, false],
    ['AUS', 'NZL', 82, true],
    ['GBR', 'AUS', 65, false],
    ['CHN', 'RUS', 52, false],
    ['CHN', 'PAK', 65, true],
    ['JPN', 'KOR', 42, false],
    ['JPN', 'AUS', 55, false],
    ['IND', 'JPN', 48, false],
    ['ZAF', 'NAM', 55, false],
    ['KEN', 'TZA', 52, false],
    ['IDN', 'MYS', 45, false],
  ];

  const rivalPairs = [
    ['TUR', 'GRC', -28],
    ['TUR', 'SYR', -32],
    ['RUS', 'UKR', -65],
    ['RUS', 'POL', -48],
    ['ARM', 'AZE', -60],
    ['IRN', 'ISR', -75],
    ['IRN', 'SAU', -40],
    ['SRB', 'KOS', -65],
    ['ISR', 'SYR', -60],
    ['MAR', 'DZA', -42],
    ['IND', 'PAK', -72],
    ['CHN', 'TWN', -78],
    ['CHN', 'IND', -45],
    ['PRK', 'KOR', -85],
    ['ETH', 'ERI', -55],
    ['ETH', 'EGY', -35],
    ['SDN', 'SDS', -42],
  ];

  for (const [a, b, rel, ally] of friendlyPairs) {
    if (!state.nations[a] || !state.nations[b]) continue;
    const rec = getRelationRecord(state, a, b);
    rec.relation = rel;
    if (ally && scenarioId === 'modern_2026') rec.alliance = true;
  }

  for (const [a, b, rel] of rivalPairs) {
    if (!state.nations[a] || !state.nations[b]) continue;
    const rec = getRelationRecord(state, a, b);
    rec.relation = scenarioId === 'grand_rivalry' ? Math.max(-95, rel - 20) : rel;
  }
}

export function getNationStats(state, nationId) {
  let provincesCount = 0;
  let controlledCount = 0;
  let occupiedCount = 0;
  let population = 0;
  let economy = 0;
  let army = 0;
  let happinessSum = 0;
  let stabilitySum = 0;
  let libraryLevels = 0;

  for (const p of state.provinces) {
    if (p.ownerId === nationId) {
      provincesCount++;
      if (p.controllerId !== nationId) occupiedCount++;
    }
    if (p.controllerId === nationId) {
      controlledCount++;
      population += p.population;
      economy += p.economy;
      army += p.army;
      happinessSum += p.happiness;
      stabilitySum += p.stability;
      libraryLevels += p.buildings.library || 0;
    }
  }

  return {
    provincesCount,
    controlledCount,
    occupiedCount,
    population,
    economy,
    army,
    avgHappiness: controlledCount > 0 ? Math.round(happinessSum / controlledCount) : 0,
    avgStability: controlledCount > 0 ? Math.round(stabilitySum / controlledCount) : 0,
    libraryLevels,
  };
}

export function computeNationEconomyPreview(state, nationId) {
  const nation = state.nations[nationId];
  if (!nation || !nation.alive) {
    return {
      taxIncome: 0,
      productionIncome: 0,
      grossIncome: 0,
      armyUpkeep: 0,
      goodsCost: 0,
      investmentCost: 0,
      researchCost: 0,
      reparationsNet: 0,
      netIncome: 0,
      happinessDelta: 0,
      researchGain: 0,
    };
  }

  let taxBase = 0;
  let prodBase = 0;
  let totalArmy = 0;
  let totalArmory = 0;
  let libraryBonus = 0;
  let provCount = 0;

  for (const p of state.provinces) {
    if (p.controllerId !== nationId) continue;
    provCount++;
    const stabFactor = 0.35 + (p.stability / 100) * 0.65;
    const happyFactor = 0.6 + (p.happiness / 100) * 0.4;
    const workshopMult = 1 + (p.buildings.workshop || 0) * 0.18;
    const occPenalty = p.ownerId === nationId ? 1.0 : 0.4;

    taxBase += p.population * 0.000088 * stabFactor * happyFactor * occPenalty;
    prodBase += p.economy * 0.0056 * workshopMult * stabFactor * occPenalty;
    totalArmy += p.army;
    totalArmory += p.buildings.armory || 0;
    libraryBonus += (p.buildings.library || 0) * 1.4;
  }

  const taxMult = 1 + nation.techBonus.tax * 0.08;
  const ecoMult = 1 + nation.techBonus.economy * 0.07;

  const taxIncome = Math.round(taxBase * (nation.sliders.tax / 0.16) * taxMult);
  const productionIncome = Math.round(prodBase * ecoMult);
  const grossIncome = taxIncome + productionIncome;

  const upkeepDiscount = Math.max(0.55, 1 - nation.techBonus.upkeep * 0.06 - Math.min(0.22, totalArmory * 0.02));
  const armyUpkeep = Math.round(totalArmy * 0.055 * upkeepDiscount);

  const goodsCost = Math.round(grossIncome * nation.sliders.goods);
  const investmentCost = Math.round(grossIncome * nation.sliders.investments);
  const researchCost = Math.round(grossIncome * nation.sliders.research);

  let reparationsNet = 0;
  for (const rec of Object.values(state.diplomacy)) {
    if (!rec.reparations || rec.reparations.turnsLeft <= 0) continue;
    if (rec.reparations.payerId === nationId) {
      reparationsNet -= Math.round(grossIncome * rec.reparations.rate);
    } else if (rec.reparations.receiverId === nationId) {
      const payerStats = getNationStats(state, rec.reparations.payerId);
      reparationsNet += Math.round(payerStats.economy * 0.0056 * rec.reparations.rate);
    }
  }

  const netIncome = grossIncome - armyUpkeep - goodsCost - investmentCost - researchCost + reparationsNet;

  const taxStrain = (nation.sliders.tax - 0.16) * 42;
  const goodsBoost = (nation.sliders.goods - 0.1) * 34;
  const happinessDelta = Number((goodsBoost - taxStrain).toFixed(1));

  const researchGain = Number(
    (
      (nation.sliders.research * 55 + libraryBonus * 1.2 + Math.min(10, Math.sqrt(provCount) * 1.2)) *
      (1 + nation.techLevel * 0.25)
    ).toFixed(1)
  );

  return {
    taxIncome,
    productionIncome,
    grossIncome,
    armyUpkeep,
    goodsCost,
    investmentCost,
    researchCost,
    reparationsNet,
    netIncome,
    happinessDelta,
    researchGain,
  };
}
