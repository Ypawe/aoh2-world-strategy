// Regional Climate Zones, Seasonal Modifiers, Acclimatization Matrix & Conquest Difficulty
// Makes conquering foreign provinces depend realistically on climate shock, season, terrain & supply distance!
// Example: A winter-adapted Russian army conquers Cairo (desert heat + distant supply) much harder than Ankara!

import { getTerrain } from './terrains.js';

export const CLIMATES = {
  arctic: {
    id: 'arctic',
    name: 'Sert Kış / Arktik',
    shortName: 'Sert Kış',
    icon: '❄️',
    color: '#88b6d9',
    baseDifficulty: 18,
    winterHardship: 14,
    summerHardship: 0,
  },
  continental: {
    id: 'continental',
    name: 'Karasal İklim',
    shortName: 'Karasal',
    icon: '🌨️',
    color: '#6d9b7e',
    baseDifficulty: 8,
    winterHardship: 9,
    summerHardship: 0,
  },
  mediterranean: {
    id: 'mediterranean',
    name: 'Ilıman / Akdeniz',
    shortName: 'Ilıman',
    icon: '☀️',
    color: '#a3b55c',
    baseDifficulty: 4,
    winterHardship: 2,
    summerHardship: 4,
  },
  desert: {
    id: 'desert',
    name: 'Çöl / Aşırı Sıcak',
    shortName: 'Çöl',
    icon: '🔥',
    color: '#d9a44e',
    baseDifficulty: 20,
    winterHardship: 0,
    summerHardship: 14,
  },
  tropical: {
    id: 'tropical',
    name: 'Tropikal / Muson',
    shortName: 'Tropikal',
    icon: '🌴',
    color: '#2d8a59',
    baseDifficulty: 18,
    winterHardship: 4,
    summerHardship: 8,
  },
  highland: {
    id: 'highland',
    name: 'Yüksek Dağ / Yayla',
    shortName: 'Yüksek Dağ',
    icon: '🏔️',
    color: '#8c8396',
    baseDifficulty: 22,
    winterHardship: 12,
    summerHardship: 0,
  },
};

// Base attack penalty (negative fraction) when an army adapted to `attackerClimate` fights in `targetClimate`
// Notice: arctic/continental Russia attacking desert Cairo suffers -28%..-32%, whereas attacking Ankara (continental/med) suffers only -4%..-8%!
const ACCLIMATIZATION_PENALTY = {
  arctic: {
    arctic: 0.0,
    continental: -0.04,
    mediterranean: -0.1,
    highland: -0.12,
    desert: -0.32,
    tropical: -0.28,
  },
  continental: {
    arctic: -0.08,
    continental: 0.0,
    mediterranean: -0.06,
    highland: -0.12,
    desert: -0.26,
    tropical: -0.24,
  },
  mediterranean: {
    arctic: -0.22,
    continental: -0.08,
    mediterranean: 0.0,
    highland: -0.14,
    desert: -0.16,
    tropical: -0.2,
  },
  desert: {
    arctic: -0.34,
    continental: -0.22,
    mediterranean: -0.08,
    highland: -0.22,
    desert: 0.0,
    tropical: -0.18,
  },
  tropical: {
    arctic: -0.36,
    continental: -0.24,
    mediterranean: -0.1,
    highland: -0.24,
    desert: -0.16,
    tropical: 0.0,
  },
  highland: {
    arctic: -0.1,
    continental: -0.06,
    mediterranean: -0.08,
    highland: 0.0,
    desert: -0.22,
    tropical: -0.22,
  },
};

// Classify any of the 2,577 provinces cleanly into its authentic real-world climate zone
export function getProvinceClimateId(prov) {
  if (!prov) return 'mediterranean';
  if (prov._climateId) return prov._climateId;

  const lon = prov.lon ?? 20;
  const lat = prov.lat ?? 40;
  const iso = prov.originalOwnerId || prov.ownerId || '';
  const terrain = prov.terrain || 'plains';

  let id = 'mediterranean';

  // 1. Arctic / Harsh Subarctic Winter (Siberia, Northern Russia, Northern Scandinavia, Iceland)
  if (lat >= 58.0 || (iso === 'RUS' && (lat >= 54.0 || lon >= 55.0)) || iso === 'ISL') {
    id = 'arctic';
  }
  // 2. Desert / Extreme Heat (Egypt/Cairo, Sahara, Arabia, Iraq/Syria desert, Central Iran, Outback, Namibia/Botswana)
  else if (
    terrain === 'desert' ||
    iso === 'EGY' ||
    iso === 'SAU' ||
    iso === 'LBY' ||
    iso === 'OMN' ||
    iso === 'ARE' ||
    iso === 'QAT' ||
    iso === 'KWT' ||
    iso === 'MRT' ||
    iso === 'NAM' ||
    iso === 'BWA' ||
    iso === 'TKM' ||
    iso === 'JOR' ||
    (iso === 'IRQ' && lat < 35.0) ||
    (iso === 'DZA' && lat < 34.5) ||
    (iso === 'AUS' && lon > 118 && lon < 144 && lat > -32 && lat < -18)
  ) {
    id = 'desert';
  }
  // 3. High Altitude / Alpine / Himalayan / Afghan / Caucasus / Eastern Anatolia Highlands
  else if (
    terrain === 'mountain' &&
    (iso === 'NPL' ||
      iso === 'BTN' ||
      iso === 'AFG' ||
      iso === 'TJK' ||
      iso === 'KGZ' ||
      iso === 'CHE' ||
      iso === 'AUT' ||
      iso === 'ARM' ||
      iso === 'GEO' ||
      iso === 'ETH' ||
      iso === 'LSO' ||
      (iso === 'CHN' && lon < 103 && lat >= 27 && lat <= 39) ||
      (iso === 'TUR' && lon >= 38.5))
  ) {
    id = 'highland';
  }
  // 4. Tropical / Monsoon / Equatorial Rainforest (Sub-Saharan Africa, India, SE Asia, Indonesia, Philippines, PNG)
  else if (
    (lat >= -22 && lat <= 23.5 && lon >= -18 && lon <= 52 && iso !== 'EGY' && iso !== 'SAU' && iso !== 'YEM' && iso !== 'OMN' && iso !== 'ARE' && iso !== 'LBY' && iso !== 'MRT' && iso !== 'NAM' && iso !== 'BWA') ||
    (lat >= -12 && lat <= 25.5 && lon >= 68 && lon <= 155)
  ) {
    id = 'tropical';
  }
  // 5. Continental / Cold Winter (European Russia, Central/Eastern Europe, Central Asia, Northern China, Korea, Mongolia, Interior Anatolia)
  else if (
    lat >= 44.5 ||
    iso === 'RUS' ||
    iso === 'KAZ' ||
    iso === 'MNG' ||
    iso === 'UKR' ||
    iso === 'BLR' ||
    iso === 'POL' ||
    iso === 'DEU' ||
    iso === 'CZE' ||
    iso === 'SVK' ||
    iso === 'HUN' ||
    iso === 'ROU' ||
    iso === 'PRK' ||
    iso === 'KOR' ||
    iso === 'UZB' ||
    (iso === 'CHN' && lat >= 33) ||
    (iso === 'TUR' && lon >= 31.5 && lat >= 38.2 && lat <= 40.8)
  ) {
    id = 'continental';
  }
  // 6. Temperate / Mediterranean (Western/Southern Turkey, Greece, Italy, Spain, France, UK, South Australia, NZ, South Africa, Japan)
  else {
    id = 'mediterranean';
  }

  prov._climateId = id;
  return id;
}

export function getProvinceClimate(prov) {
  return CLIMATES[getProvinceClimateId(prov)] || CLIMATES.mediterranean;
}

export function getSeasonInfo(month, lat = 40) {
  const m = ((month - 1) % 12) + 1;
  // Southern Hemisphere (Australia, South Africa, New Zealand, etc.) has inverted seasons!
  const effectiveMonth = lat < 0 ? ((m + 5) % 12) + 1 : m;

  if (effectiveMonth === 12 || effectiveMonth <= 2) {
    return { id: 'winter', name: 'Kış', icon: '❄️' };
  }
  if (effectiveMonth >= 3 && effectiveMonth <= 5) {
    return { id: 'spring', name: 'İlkbahar', icon: '🌸' };
  }
  if (effectiveMonth >= 6 && effectiveMonth <= 8) {
    return { id: 'summer', name: 'Yaz', icon: '☀️' };
  }
  return { id: 'autumn', name: 'Sonbahar', icon: '🍂' };
}

// Determine the native climate a nation's soldiers are trained/acclimatized in
export function getNationNativeClimateId(state, nationId) {
  const nation = state?.nations?.[nationId];
  if (!nation) return 'mediterranean';
  // Russia's military identity is classic harsh-winter / arctic-continental
  if (nationId === 'RUS' || nationId === 'NOR' || nationId === 'FIN' || nationId === 'SWE' || nationId === 'ISL') {
    return 'arctic';
  }
  const cap = nation.capitalId >= 0 ? state.provinces[nation.capitalId] : null;
  if (cap) return getProvinceClimateId(cap);
  return 'mediterranean';
}

/**
 * Full regional conquest difficulty & combat modifier breakdown for `attackerId` assaulting `targetProv`.
 * Returns transparent percentages for both combat resolution AND UI previews!
 */
export function evaluateConquestDifficulty(state, attackerId, targetProv) {
  const terrain = getTerrain(targetProv.terrain);
  const targetClimate = getProvinceClimate(targetProv);
  const attackerClimateId = getNationNativeClimateId(state, attackerId);
  const attackerClimate = CLIMATES[attackerClimateId] || CLIMATES.mediterranean;
  const season = getSeasonInfo(state.month || 1, targetProv.lat ?? 40);

  // 1. Climate Acclimatization Penalty (e.g. Russia arctic -> Cairo desert = -32%, Russia -> Ankara continental = -4%)
  const baseAcclim = ACCLIMATIZATION_PENALTY[attackerClimateId]?.[targetClimate.id] ?? -0.06;

  // 2. Seasonal Hardship Penalty (applied when attacker is NOT native to that harsh climate!)
  let seasonalPenalty = 0;
  let seasonalLabel = '';
  if (season.id === 'winter' && targetClimate.winterHardship > 0 && attackerClimateId !== targetClimate.id) {
    // Arctic armies don't freeze in continental winter; warm armies suffer heavy winter shock!
    const resist = attackerClimateId === 'arctic' ? 0.0 : attackerClimateId === 'continental' || attackerClimateId === 'highland' ? 0.35 : 1.0;
    seasonalPenalty = -((targetClimate.winterHardship / 100) * resist);
    if (seasonalPenalty <= -0.04) seasonalLabel = 'Kış Zorluğu';
  } else if (season.id === 'summer' && targetClimate.summerHardship > 0 && attackerClimateId !== targetClimate.id) {
    const resist = attackerClimateId === 'desert' ? 0.0 : attackerClimateId === 'tropical' || attackerClimateId === 'mediterranean' ? 0.45 : 1.0;
    seasonalPenalty = -((targetClimate.summerHardship / 100) * resist);
    if (seasonalPenalty <= -0.04) seasonalLabel = 'Yaz Sıcağı';
  }

  // 3. Regional Supply Distance Penalty (distance from attacker's capital to target province)
  let logisticsPenalty = 0;
  const attackerNation = state.nations[attackerId];
  const attCap = attackerNation && attackerNation.capitalId >= 0 ? state.provinces[attackerNation.capitalId] : null;
  if (attCap) {
    const degDist = Math.hypot((targetProv.lon - attCap.lon) * Math.cos(((targetProv.lat || 35) * Math.PI) / 180), targetProv.lat - attCap.lat);
    // Beyond ~10 degrees (~1,100 km), extended supply lines gradually add difficulty up to -14%
    if (degDist > 10) {
      logisticsPenalty = -Math.min(0.14, ((degDist - 10) / 55) * 0.14);
    }
  }

  // 4. Local Urban / Population Resistance Bonus for the defender (megacities & dense cores are harder to conquer!)
  const popResistance = targetProv.population >= 8_000_000 ? 0.12 : targetProv.population >= 2_500_000 ? 0.07 : targetProv.population >= 1_000_000 ? 0.03 : 0;
  const fortBonus = (targetProv.buildings?.fort || 0) * 0.2;
  const capitalBonus = targetProv.isCapital ? 0.12 : 0;

  // Total attacker combat multiplier from climate + season + supply (clamped safely to min 0.48 so nothing is literally impossible)
  const rawAttackerMod = 1 + baseAcclim + seasonalPenalty + logisticsPenalty;
  const attackerEnvMult = Number(Math.max(0.48, Math.min(1.0, rawAttackerMod)).toFixed(3));
  const totalEnvPenaltyPct = Math.round((1 - attackerEnvMult) * 100);

  // Total defender bonus (terrain + fort + capital + local population resistance)
  const defenderTotalBonus = terrain.defenseBonus + fortBonus + capitalBonus + popResistance;
  const defenderTotalBonusPct = Math.round(defenderTotalBonus * 100);

  // Overall Conquest Difficulty Score (0..100) & clear Turkish tier label
  const difficultyScore = Math.min(
    100,
    Math.round(totalEnvPenaltyPct * 1.25 + defenderTotalBonusPct * 0.85)
  );

  let tier = { label: 'Kolay', color: '#43c67a' };
  if (difficultyScore >= 68) tier = { label: 'Aşırı Zor', color: '#ff4757' };
  else if (difficultyScore >= 48) tier = { label: 'Çok Zor', color: '#ff6b6b' };
  else if (difficultyScore >= 30) tier = { label: 'Zor', color: '#f0a83a' };
  else if (difficultyScore >= 16) tier = { label: 'Orta', color: '#e4ba64' };

  return {
    attackerClimate,
    targetClimate,
    season,
    climatePenaltyPct: Math.round(Math.abs(baseAcclim) * 100),
    seasonalPenaltyPct: Math.round(Math.abs(seasonalPenalty) * 100),
    seasonalLabel,
    logisticsPenaltyPct: Math.round(Math.abs(logisticsPenalty) * 100),
    popResistancePct: Math.round(popResistance * 100),
    totalEnvPenaltyPct,
    attackerEnvMult,
    defenderTotalBonus,
    defenderTotalBonusPct,
    difficultyScore,
    tier,
  };
}
