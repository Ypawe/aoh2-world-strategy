// Terrain definitions with AoH2-inspired combat, economy, and visual properties

export const TERRAINS = {
  plains: {
    id: 'plains',
    name: 'Ova',
    icon: '🌾',
    defenseBonus: 0.0,
    movementCost: 1.0,
    popGrowthMod: 1.18,
    economyMod: 1.1,
    color: '#6e8c58',
    description: 'Verimli tarım arazisi. Nüfus ve ekonomi hızlı büyür, savunma bonusu yoktur.',
  },
  forest: {
    id: 'forest',
    name: 'Orman',
    icon: '🌲',
    defenseBonus: 0.15,
    movementCost: 1.2,
    popGrowthMod: 0.98,
    economyMod: 1.0,
    color: '#3f6a46',
    description: 'Sık ormanlık alan. Savunan ordulara +%15 savunma avantajı sağlar.',
  },
  hills: {
    id: 'hills',
    name: 'Tepe',
    icon: '⛰️',
    defenseBonus: 0.22,
    movementCost: 1.3,
    popGrowthMod: 0.92,
    economyMod: 0.98,
    color: '#8b7b56',
    description: 'Engebeli tepeler. Savunan ordulara +%22 savunma avantajı sağlar.',
  },
  mountain: {
    id: 'mountain',
    name: 'Dağ',
    icon: '🏔️',
    defenseBonus: 0.35,
    movementCost: 1.5,
    popGrowthMod: 0.82,
    economyMod: 0.88,
    color: '#6b6763',
    description: 'Sarp dağlık geçitler. Savunmada +%35 büyük avantaj sağlar, saldırı zordur.',
  },
  desert: {
    id: 'desert',
    name: 'Çöl',
    icon: '🏜️',
    defenseBonus: 0.1,
    movementCost: 1.35,
    popGrowthMod: 0.78,
    economyMod: 0.9,
    color: '#b89b66',
    description: 'Kurak çöl ve bozkır. Savunmada +%10 bonus, düşük nüfus artışı.',
  },
  urban: {
    id: 'urban',
    name: 'Metropol',
    icon: '🏛️',
    defenseBonus: 0.25,
    movementCost: 1.0,
    popGrowthMod: 1.15,
    economyMod: 1.35,
    color: '#8f7d6e',
    description: 'Yoğun şehirleşmiş başkent/ticaret merkezi. Yüksek ekonomi ve +%25 şehir savunması.',
  },
};

export function getTerrain(id) {
  return TERRAINS[id] || TERRAINS.plains;
}
