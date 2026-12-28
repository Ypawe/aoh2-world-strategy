#!/usr/bin/env node
/**
 * Applies realistic 2026 UN national populations + exact TÜİK 81 Turkish province populations
 * + major world administrative province populations directly onto public/data/provinces.topo.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as topojson from 'topojson-client';
import { geoArea } from 'd3-geo';
import {
  GLOBAL_PROVINCE_POPULATIONS,
  REAL_COUNTRY_POPULATIONS,
  TURKEY_81_POPULATIONS,
} from '../src/data/realPopulations.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TOPO_PATH = path.resolve(__dirname, '..', 'public', 'data', 'provinces.topo.json');

const topo = JSON.parse(fs.readFileSync(TOPO_PATH, 'utf8'));
const geoms = topo.objects.provinces.geometries;
const features = topojson.feature(topo, topo.objects.provinces).features;

const byCountry = new Map();
geoms.forEach((g, idx) => {
  const iso = g.properties.iso;
  if (!byCountry.has(iso)) byCountry.set(iso, []);
  byCountry.get(iso).push(idx);
});

for (const [iso, idxs] of byCountry.entries()) {
  const targetTotal = REAL_COUNTRY_POPULATIONS[iso] || 5000000;

  // Separate provinces that have exact real-world known populations from those distributed by weight
  const fixedMap = new Map();
  let fixedSum = 0;
  const remaining = [];

  for (const i of idxs) {
    const p = geoms[i].properties;
    let exact = null;
    if (iso === 'TUR' && TURKEY_81_POPULATIONS[p.name]) {
      exact = TURKEY_81_POPULATIONS[p.name];
    } else if (GLOBAL_PROVINCE_POPULATIONS[`${iso}:${p.name}`]) {
      exact = GLOBAL_PROVINCE_POPULATIONS[`${iso}:${p.name}`];
    }
    if (exact !== null) {
      fixedMap.set(i, exact);
      fixedSum += exact;
    } else {
      remaining.push(i);
    }
  }

  // Apply fixed exact populations (if fixedSum > targetTotal * 0.96, normalize gently only when remaining > 0)
  for (const [i, pop] of fixedMap.entries()) {
    geoms[i].properties.basePop = pop;
  }

  if (remaining.length > 0) {
    const remBudget = Math.max(remaining.length * 45000, targetTotal - fixedSum);
    let weightSum = 0;
    const weights = [];

    for (const i of remaining) {
      const p = geoms[i].properties;
      const area = Math.max(1e-6, geoArea(features[i]));
      const areaW = Math.pow(area, 0.34);
      const terrainM =
        p.terrain === 'desert' ? 0.38 : p.terrain === 'mountain' ? 0.65 : p.terrain === 'urban' ? 1.85 : 1.0;
      const boost = p.isCapital ? 4.2 : p.isMajor ? 2.6 : 1.0;
      const w = areaW * terrainM * boost;
      weights.push([i, w]);
      weightSum += w;
    }

    for (const [i, w] of weights) {
      geoms[i].properties.basePop = Math.max(25000, Math.round((remBudget * w) / Math.max(1e-9, weightSum)));
    }
  }
}

fs.writeFileSync(TOPO_PATH, JSON.stringify(topo));

// Print verification report
const totals = {};
for (const g of geoms) {
  totals[g.properties.iso] = (totals[g.properties.iso] || 0) + g.properties.basePop;
}
console.log('=== Gerçekçi 2026 Nüfus Doğrulaması ===');
for (const iso of ['IND', 'CHN', 'IDN', 'PAK', 'NGA', 'RUS', 'JPN', 'EGY', 'IRN', 'TUR', 'DEU', 'FRA', 'GBR', 'ITA', 'AUS', 'GRC', 'SYR', 'ISL']) {
  console.log(`${iso}: ${(totals[iso] || 0).toLocaleString('tr-TR')}`);
}
const turTop = geoms
  .filter((g) => g.properties.iso === 'TUR')
  .sort((a, b) => b.properties.basePop - a.properties.basePop);
console.log(
  'TUR İlk 6:',
  turTop.slice(0, 6).map((g) => `${g.properties.name}: ${g.properties.basePop.toLocaleString('tr-TR')}`).join(' | ')
);
console.log(
  'TUR Son 4:',
  turTop.slice(-4).map((g) => `${g.properties.name}: ${g.properties.basePop.toLocaleString('tr-TR')}`).join(' | ')
);
