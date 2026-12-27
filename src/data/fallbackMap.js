// High-detail built-in fallback Europe & Middle East multi-province Voronoi/polygon map generator.
// Used automatically if external Natural Earth map download fails or local TopoJSON is unavailable.

const SEED_PROVINCES = [
  // Türkiye (12 provinces)
  { iso: 'TUR', name: 'İstanbul (Trakya)', lon: 28.5, lat: 41.2, terrain: 'urban', isCapital: false, pop: 185000, eco: 52000 },
  { iso: 'TUR', name: 'Bursa (Marmara)', lon: 29.0, lat: 40.0, terrain: 'plains', isCapital: false, pop: 120000, eco: 34000 },
  { iso: 'TUR', name: 'İzmir (Ege)', lon: 27.6, lat: 38.4, terrain: 'hills', isCapital: false, pop: 135000, eco: 38000 },
  { iso: 'TUR', name: 'Ankara', lon: 32.8, lat: 39.9, terrain: 'urban', isCapital: true, pop: 170000, eco: 48000 },
  { iso: 'TUR', name: 'Konya', lon: 32.6, lat: 37.9, terrain: 'plains', isCapital: false, pop: 95000, eco: 24000 },
  { iso: 'TUR', name: 'Antalya', lon: 30.7, lat: 37.0, terrain: 'hills', isCapital: false, pop: 105000, eco: 30000 },
  { iso: 'TUR', name: 'Adana (Çukurova)', lon: 35.3, lat: 37.1, terrain: 'plains', isCapital: false, pop: 112000, eco: 29000 },
  { iso: 'TUR', name: 'Samsun (Karadeniz)', lon: 36.2, lat: 41.2, terrain: 'forest', isCapital: false, pop: 92000, eco: 23000 },
  { iso: 'TUR', name: 'Sivas (İç Doğu)', lon: 37.0, lat: 39.7, terrain: 'hills', isCapital: false, pop: 78000, eco: 19000 },
  { iso: 'TUR', name: 'Trabzon', lon: 40.0, lat: 40.9, terrain: 'mountain', isCapital: false, pop: 84000, eco: 22000 },
  { iso: 'TUR', name: 'Erzurum', lon: 41.4, lat: 39.6, terrain: 'mountain', isCapital: false, pop: 72000, eco: 17000 },
  { iso: 'TUR', name: 'Diyarbakır', lon: 40.2, lat: 37.8, terrain: 'hills', isCapital: false, pop: 96000, eco: 22000 },
  { iso: 'TUR', name: 'Van', lon: 43.3, lat: 38.5, terrain: 'mountain', isCapital: false, pop: 68000, eco: 15000 },
  // Yunanistan
  { iso: 'GRC', name: 'Atina', lon: 23.7, lat: 38.1, terrain: 'urban', isCapital: true, pop: 120000, eco: 33000 },
  { iso: 'GRC', name: 'Selanik', lon: 22.9, lat: 40.6, terrain: 'hills', isCapital: false, pop: 90000, eco: 24000 },
  { iso: 'GRC', name: 'Mora', lon: 22.1, lat: 37.3, terrain: 'hills', isCapital: false, pop: 68000, eco: 18000 },
  { iso: 'GRC', name: 'Girit', lon: 24.9, lat: 35.2, terrain: 'hills', isCapital: false, pop: 56000, eco: 15000 },
  // Balkanlar
  { iso: 'BGR', name: 'Sofya', lon: 23.5, lat: 42.7, terrain: 'urban', isCapital: true, pop: 98000, eco: 26000 },
  { iso: 'BGR', name: 'Varna', lon: 27.1, lat: 43.0, terrain: 'plains', isCapital: false, pop: 76000, eco: 20000 },
  { iso: 'ROU', name: 'Bükreş', lon: 26.1, lat: 44.5, terrain: 'urban', isCapital: true, pop: 135000, eco: 36000 },
  { iso: 'ROU', name: 'Transilvanya', lon: 23.8, lat: 46.5, terrain: 'mountain', isCapital: false, pop: 102000, eco: 26000 },
  { iso: 'ROU', name: 'Moldavya', lon: 27.4, lat: 47.0, terrain: 'plains', isCapital: false, pop: 84000, eco: 21000 },
  { iso: 'SRB', name: 'Belgrad', lon: 20.5, lat: 44.6, terrain: 'urban', isCapital: true, pop: 108000, eco: 27000 },
  { iso: 'SRB', name: 'Niş', lon: 21.8, lat: 43.2, terrain: 'hills', isCapital: false, pop: 72000, eco: 18000 },
  { iso: 'HRV', name: 'Zagreb', lon: 16.0, lat: 45.7, terrain: 'urban', isCapital: true, pop: 94000, eco: 27000 },
  { iso: 'HRV', name: 'Dalmaçya', lon: 16.5, lat: 43.8, terrain: 'hills', isCapital: false, pop: 66000, eco: 19000 },
  { iso: 'BIH', name: 'Saraybosna', lon: 18.2, lat: 44.0, terrain: 'mountain', isCapital: true, pop: 82000, eco: 19000 },
  { iso: 'ALB', name: 'Tiran', lon: 20.0, lat: 41.2, terrain: 'mountain', isCapital: true, pop: 74000, eco: 17000 },
  { iso: 'MKD', name: 'Üsküp', lon: 21.6, lat: 41.7, terrain: 'hills', isCapital: true, pop: 62000, eco: 15000 },
  // Orta Avrupa
  { iso: 'HUN', name: 'Budapeşte', lon: 19.2, lat: 47.4, terrain: 'urban', isCapital: true, pop: 128000, eco: 35000 },
  { iso: 'HUN', name: 'Debrecen', lon: 21.3, lat: 47.4, terrain: 'plains', isCapital: false, pop: 82000, eco: 22000 },
  { iso: 'AUT', name: 'Viyana', lon: 16.2, lat: 48.1, terrain: 'urban', isCapital: true, pop: 132000, eco: 45000 },
  { iso: 'AUT', name: 'Tirol', lon: 11.8, lat: 47.2, terrain: 'mountain', isCapital: false, pop: 88000, eco: 30000 },
  { iso: 'CHE', name: 'Bern', lon: 8.2, lat: 46.8, terrain: 'mountain', isCapital: true, pop: 118000, eco: 52000 },
  { iso: 'CZE', name: 'Prag', lon: 14.5, lat: 50.0, terrain: 'urban', isCapital: true, pop: 126000, eco: 38000 },
  { iso: 'SVK', name: 'Bratislava', lon: 18.8, lat: 48.7, terrain: 'hills', isCapital: true, pop: 92000, eco: 26000 },
  // Almanya
  { iso: 'DEU', name: 'Berlin', lon: 13.4, lat: 52.5, terrain: 'urban', isCapital: true, pop: 195000, eco: 62000 },
  { iso: 'DEU', name: 'Bavyera', lon: 11.5, lat: 48.8, terrain: 'hills', isCapital: false, pop: 168000, eco: 54000 },
  { iso: 'DEU', name: 'Renanya', lon: 7.4, lat: 51.1, terrain: 'plains', isCapital: false, pop: 184000, eco: 58000 },
  { iso: 'DEU', name: 'Hamburg', lon: 9.8, lat: 53.6, terrain: 'plains', isCapital: false, pop: 145000, eco: 46000 },
  { iso: 'DEU', name: 'Saksonya', lon: 12.8, lat: 50.9, terrain: 'forest', isCapital: false, pop: 130000, eco: 40000 },
  // Benelüks
  { iso: 'NLD', name: 'Amsterdam', lon: 5.3, lat: 52.3, terrain: 'urban', isCapital: true, pop: 162000, eco: 55000 },
  { iso: 'BEL', name: 'Brüksel', lon: 4.5, lat: 50.6, terrain: 'urban', isCapital: true, pop: 138000, eco: 46000 },
  // Fransa
  { iso: 'FRA', name: 'Paris', lon: 2.3, lat: 48.8, terrain: 'urban', isCapital: true, pop: 210000, eco: 68000 },
  { iso: 'FRA', name: 'Normandiya', lon: -0.6, lat: 49.0, terrain: 'plains', isCapital: false, pop: 125000, eco: 38000 },
  { iso: 'FRA', name: 'Akitanya', lon: -0.4, lat: 44.9, terrain: 'plains', isCapital: false, pop: 132000, eco: 40000 },
  { iso: 'FRA', name: 'Lyon (Burgonya)', lon: 4.9, lat: 46.2, terrain: 'hills', isCapital: false, pop: 140000, eco: 43000 },
  { iso: 'FRA', name: 'Provence', lon: 5.4, lat: 43.7, terrain: 'hills', isCapital: false, pop: 136000, eco: 42000 },
  { iso: 'FRA', name: 'Alsace-Lorraine', lon: 6.4, lat: 48.8, terrain: 'forest', isCapital: false, pop: 128000, eco: 39000 },
  // İberya
  { iso: 'ESP', name: 'Madrid', lon: -3.7, lat: 40.4, terrain: 'urban', isCapital: true, pop: 172000, eco: 50000 },
  { iso: 'ESP', name: 'Katalonya', lon: 1.6, lat: 41.6, terrain: 'hills', isCapital: false, pop: 148000, eco: 45000 },
  { iso: 'ESP', name: 'Endülüs', lon: -4.5, lat: 37.5, terrain: 'hills', isCapital: false, pop: 136000, eco: 37000 },
  { iso: 'ESP', name: 'Galiçya', lon: -7.5, lat: 42.6, terrain: 'hills', isCapital: false, pop: 105000, eco: 29000 },
  { iso: 'PRT', name: 'Lizbon', lon: -8.6, lat: 39.2, terrain: 'urban', isCapital: true, pop: 122000, eco: 35000 },
  // İtalya
  { iso: 'ITA', name: 'Roma (Lazio)', lon: 12.6, lat: 42.0, terrain: 'urban', isCapital: true, pop: 165000, eco: 49000 },
  { iso: 'ITA', name: 'Lombardiya', lon: 9.7, lat: 45.4, terrain: 'plains', isCapital: false, pop: 175000, eco: 56000 },
  { iso: 'ITA', name: 'Venedik', lon: 12.2, lat: 45.6, terrain: 'plains', isCapital: false, pop: 132000, eco: 41000 },
  { iso: 'ITA', name: 'Napoli', lon: 15.1, lat: 40.7, terrain: 'hills', isCapital: false, pop: 138000, eco: 36000 },
  { iso: 'ITA', name: 'Sicilya', lon: 14.1, lat: 37.6, terrain: 'hills', isCapital: false, pop: 105000, eco: 27000 },
  // Britanya & İrlanda
  { iso: 'GBR', name: 'Londra', lon: -0.3, lat: 51.5, terrain: 'urban', isCapital: true, pop: 215000, eco: 70000 },
  { iso: 'GBR', name: 'Kuzey İngiltere', lon: -2.0, lat: 54.0, terrain: 'hills', isCapital: false, pop: 155000, eco: 46000 },
  { iso: 'GBR', name: 'İskoçya', lon: -4.2, lat: 56.8, terrain: 'mountain', isCapital: false, pop: 112000, eco: 36000 },
  { iso: 'IRL', name: 'Dublin', lon: -7.5, lat: 53.3, terrain: 'plains', isCapital: true, pop: 118000, eco: 42000 },
  // Polonya & Baltık
  { iso: 'POL', name: 'Varşova', lon: 21.0, lat: 52.3, terrain: 'urban', isCapital: true, pop: 164000, eco: 46000 },
  { iso: 'POL', name: 'Krakov', lon: 19.6, lat: 50.1, terrain: 'plains', isCapital: false, pop: 132000, eco: 36000 },
  { iso: 'POL', name: 'Gdansk', lon: 17.6, lat: 54.0, terrain: 'plains', isCapital: false, pop: 118000, eco: 34000 },
  { iso: 'LTU', name: 'Vilnius', lon: 24.1, lat: 55.2, terrain: 'forest', isCapital: true, pop: 88000, eco: 25000 },
  { iso: 'LVA', name: 'Riga', lon: 24.8, lat: 56.9, terrain: 'forest', isCapital: true, pop: 78000, eco: 23000 },
  { iso: 'EST', name: 'Tallinn', lon: 25.3, lat: 58.8, terrain: 'forest', isCapital: true, pop: 72000, eco: 24000 },
  // İskandinavya
  { iso: 'DNK', name: 'Kopenhag', lon: 10.5, lat: 55.9, terrain: 'urban', isCapital: true, pop: 122000, eco: 44000 },
  { iso: 'NOR', name: 'Oslo', lon: 9.8, lat: 60.4, terrain: 'mountain', isCapital: true, pop: 115000, eco: 45000 },
  { iso: 'NOR', name: 'Trondheim', lon: 12.2, lat: 64.5, terrain: 'mountain', isCapital: false, pop: 74000, eco: 28000 },
  { iso: 'SWE', name: 'Stokholm', lon: 17.2, lat: 59.3, terrain: 'urban', isCapital: true, pop: 142000, eco: 49000 },
  { iso: 'SWE', name: 'Göteborg', lon: 13.8, lat: 57.3, terrain: 'forest', isCapital: false, pop: 105000, eco: 35000 },
  { iso: 'SWE', name: 'Norrland', lon: 18.2, lat: 64.2, terrain: 'forest', isCapital: false, pop: 72000, eco: 24000 },
  { iso: 'FIN', name: 'Helsinki', lon: 25.4, lat: 61.2, terrain: 'forest', isCapital: true, pop: 118000, eco: 40000 },
  { iso: 'FIN', name: 'Oulu', lon: 26.8, lat: 65.2, terrain: 'forest', isCapital: false, pop: 68000, eco: 22000 },
  // Doğu Avrupa & Rusya
  { iso: 'BLR', name: 'Minsk', lon: 27.6, lat: 53.7, terrain: 'forest', isCapital: true, pop: 128000, eco: 30000 },
  { iso: 'UKR', name: 'Kiev', lon: 30.6, lat: 50.4, terrain: 'urban', isCapital: true, pop: 162000, eco: 38000 },
  { iso: 'UKR', name: 'Lviv', lon: 24.6, lat: 49.8, terrain: 'plains', isCapital: false, pop: 124000, eco: 29000 },
  { iso: 'UKR', name: 'Odessa', lon: 31.2, lat: 46.8, terrain: 'plains', isCapital: false, pop: 118000, eco: 28000 },
  { iso: 'UKR', name: 'Harkiv', lon: 36.4, lat: 49.4, terrain: 'plains', isCapital: false, pop: 136000, eco: 31000 },
  { iso: 'RUS', name: 'Moskova', lon: 37.6, lat: 55.7, terrain: 'urban', isCapital: true, pop: 235000, eco: 64000 },
  { iso: 'RUS', name: 'St. Petersburg', lon: 31.0, lat: 59.8, terrain: 'forest', isCapital: false, pop: 175000, eco: 48000 },
  { iso: 'RUS', name: 'Rostov', lon: 40.5, lat: 47.4, terrain: 'plains', isCapital: false, pop: 144000, eco: 36000 },
  { iso: 'RUS', name: 'Krasnodar (Kafkas)', lon: 41.2, lat: 44.5, terrain: 'hills', isCapital: false, pop: 132000, eco: 33000 },
  { iso: 'RUS', name: 'Volgograd', lon: 44.8, lat: 49.0, terrain: 'plains', isCapital: false, pop: 125000, eco: 31000 },
  { iso: 'RUS', name: 'Kazan', lon: 48.2, lat: 55.5, terrain: 'forest', isCapital: false, pop: 148000, eco: 37000 },
  { iso: 'RUS', name: 'Karelya', lon: 34.0, lat: 64.0, terrain: 'forest', isCapital: false, pop: 82000, eco: 22000 },
  // Kafkasya
  { iso: 'GEO', name: 'Tiflis', lon: 43.8, lat: 42.1, terrain: 'mountain', isCapital: true, pop: 86000, eco: 21000 },
  { iso: 'ARM', name: 'Erivan', lon: 44.8, lat: 40.2, terrain: 'mountain', isCapital: true, pop: 74000, eco: 18000 },
  { iso: 'AZE', name: 'Bakü', lon: 48.5, lat: 40.4, terrain: 'hills', isCapital: true, pop: 112000, eco: 30000 },
  // Orta Doğu
  { iso: 'SYR', name: 'Şam', lon: 36.8, lat: 33.7, terrain: 'desert', isCapital: true, pop: 112000, eco: 22000 },
  { iso: 'SYR', name: 'Halep', lon: 38.0, lat: 36.1, terrain: 'plains', isCapital: false, pop: 98000, eco: 20000 },
  { iso: 'IRQ', name: 'Bağdat', lon: 44.4, lat: 33.2, terrain: 'plains', isCapital: true, pop: 152000, eco: 33000 },
  { iso: 'IRQ', name: 'Musul', lon: 43.2, lat: 36.2, terrain: 'hills', isCapital: false, pop: 114000, eco: 25000 },
  { iso: 'IRQ', name: 'Basra', lon: 47.0, lat: 30.8, terrain: 'desert', isCapital: false, pop: 108000, eco: 27000 },
  { iso: 'IRN', name: 'Tahran', lon: 51.4, lat: 35.7, terrain: 'urban', isCapital: true, pop: 185000, eco: 44000 },
  { iso: 'IRN', name: 'Tebriz', lon: 46.8, lat: 37.8, terrain: 'mountain', isCapital: false, pop: 126000, eco: 29000 },
  { iso: 'IRN', name: 'İsfahan', lon: 51.6, lat: 32.4, terrain: 'mountain', isCapital: false, pop: 132000, eco: 31000 },
  { iso: 'IRN', name: 'Huzistan', lon: 49.0, lat: 31.3, terrain: 'desert', isCapital: false, pop: 115000, eco: 30000 },
  { iso: 'JOR', name: 'Amman', lon: 36.5, lat: 31.3, terrain: 'desert', isCapital: true, pop: 96000, eco: 23000 },
  { iso: 'ISR', name: 'Kudüs', lon: 35.1, lat: 31.9, terrain: 'urban', isCapital: true, pop: 116000, eco: 42000 },
  { iso: 'LBN', name: 'Beyrut', lon: 35.6, lat: 33.9, terrain: 'hills', isCapital: true, pop: 74000, eco: 21000 },
  { iso: 'CYP', name: 'Lefkoşa', lon: 33.3, lat: 35.1, terrain: 'hills', isCapital: true, pop: 58000, eco: 20000 },
  { iso: 'SAU', name: 'Riyad', lon: 45.2, lat: 26.5, terrain: 'desert', isCapital: true, pop: 158000, eco: 48000 },
  { iso: 'SAU', name: 'Hicaz', lon: 39.2, lat: 26.8, terrain: 'desert', isCapital: false, pop: 124000, eco: 36000 },
  // Kuzey Afrika
  { iso: 'EGY', name: 'Kahire', lon: 31.3, lat: 30.2, terrain: 'urban', isCapital: true, pop: 192000, eco: 42000 },
  { iso: 'EGY', name: 'İskenderiye', lon: 28.4, lat: 30.8, terrain: 'plains', isCapital: false, pop: 135000, eco: 31000 },
  { iso: 'EGY', name: 'Sina', lon: 33.8, lat: 29.5, terrain: 'desert', isCapital: false, pop: 68000, eco: 17000 },
  { iso: 'LBY', name: 'Trablus', lon: 14.5, lat: 31.8, terrain: 'desert', isCapital: true, pop: 102000, eco: 26000 },
  { iso: 'LBY', name: 'Bingazi', lon: 21.5, lat: 31.2, terrain: 'desert', isCapital: false, pop: 84000, eco: 21000 },
  { iso: 'TUN', name: 'Tunus', lon: 9.8, lat: 35.8, terrain: 'plains', isCapital: true, pop: 108000, eco: 26000 },
  { iso: 'DZA', name: 'Cezayir', lon: 3.2, lat: 35.8, terrain: 'hills', isCapital: true, pop: 148000, eco: 34000 },
  { iso: 'DZA', name: 'Oran', lon: -0.8, lat: 34.8, terrain: 'hills', isCapital: false, pop: 112000, eco: 26000 },
  { iso: 'MAR', name: 'Rabat', lon: -6.2, lat: 33.8, terrain: 'hills', isCapital: true, pop: 138000, eco: 31000 },
];

// Deterministic organic hexagonal/polygonal cell clipped cleanly against nearby seeds
function buildCellPolygon(seedIdx, seeds) {
  const s = seeds[seedIdx];
  const radius = 2.65;
  const pts = [];
  const steps = 12;
  for (let k = 0; k < steps; k++) {
    const ang = (k / steps) * Math.PI * 2;
    const jitter = 0.88 + 0.16 * Math.sin(seedIdx * 3.7 + k * 2.1);
    let r = radius * jitter;
    const dx = Math.cos(ang) * 1.18;
    const dy = Math.sin(ang);

    // Clip ray halfway to every closer neighbor seed so provinces tile cleanly without overlap
    for (let j = 0; j < seeds.length; j++) {
      if (j === seedIdx) continue;
      const o = seeds[j];
      const vx = o.lon - s.lon;
      const vy = o.lat - s.lat;
      const proj = vx * dx + vy * dy;
      if (proj > 0) {
        const dist2 = vx * vx + vy * vy;
        const limit = (dist2 * 0.5) / proj;
        if (limit < r) r = limit;
      }
    }
    r = Math.max(0.55, Math.min(r, 3.1));
    pts.push([Number((s.lon + dx * r).toFixed(3)), Number((s.lat + dy * r).toFixed(3))]);
  }
  pts.push(pts[0]);
  return [pts];
}

export function buildFallbackMapData() {
  const features = SEED_PROVINCES.map((s, idx) => {
    const landN = [];
    const seaN = [];
    for (let j = 0; j < SEED_PROVINCES.length; j++) {
      if (idx === j) continue;
      const o = SEED_PROVINCES[j];
      const d = Math.hypot((s.lon - o.lon) * 0.85, s.lat - o.lat);
      if (d < 4.7) landN.push(j);
      else if (d < 6.8 && (s.iso === 'GBR' || o.iso === 'GBR' || s.iso === 'CYP' || o.iso === 'CYP' || s.name === 'Girit' || o.name === 'Girit' || s.name === 'Sicilya' || o.name === 'Sicilya')) {
        seaN.push(j);
      }
    }
    if (landN.length === 0 && seaN.length === 0) {
      let best = 0;
      let bestD = Infinity;
      for (let j = 0; j < SEED_PROVINCES.length; j++) {
        if (j === idx) continue;
        const d = Math.hypot(s.lon - SEED_PROVINCES[j].lon, s.lat - SEED_PROVINCES[j].lat);
        if (d < bestD) {
          bestD = d;
          best = j;
        }
      }
      seaN.push(best);
    }

    return {
      type: 'Feature',
      id: idx,
      properties: {
        id: idx,
        iso: s.iso,
        name: s.name,
        isCapital: s.isCapital,
        terrain: s.terrain,
        lon: s.lon,
        lat: s.lat,
        basePop: s.pop,
        baseEco: s.eco,
        neighbors: landN,
        seaNeighbors: seaN,
      },
      geometry: {
        type: 'Polygon',
        coordinates: buildCellPolygon(idx, SEED_PROVINCES),
      },
    };
  });

  // Symmetrize neighbors
  for (const f of features) {
    for (const n of f.properties.neighbors) {
      if (!features[n].properties.neighbors.includes(f.id)) {
        features[n].properties.neighbors.push(f.id);
      }
    }
    for (const n of f.properties.seaNeighbors) {
      if (!features[n].properties.seaNeighbors.includes(f.id) && !features[n].properties.neighbors.includes(f.id)) {
        features[n].properties.seaNeighbors.push(f.id);
      }
    }
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}
