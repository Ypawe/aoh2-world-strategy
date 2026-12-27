// Buildings available in provinces (Age of History II style)

export const BUILDINGS = {
  farm: {
    id: 'farm',
    name: 'Çiftlik',
    icon: '🌾',
    maxLevel: 3,
    baseCost: 180,
    costScale: 1.65,
    mpCost: 0.4,
    summary: 'Nüfus artış hızını artırır (+%25 / seviye)',
    effectText: (lvl) => `Nüfus artışı +%${lvl * 25}`,
  },
  workshop: {
    id: 'workshop',
    name: 'Atölye',
    icon: '⚙️',
    maxLevel: 3,
    baseCost: 240,
    costScale: 1.7,
    mpCost: 0.4,
    summary: 'Eyalet ekonomisini ve vergi verimini artırır (+%18 / seviye)',
    effectText: (lvl) => `Ekonomi üretimi +%${lvl * 18}`,
  },
  fort: {
    id: 'fort',
    name: 'Kale',
    icon: '🏰',
    maxLevel: 3,
    baseCost: 300,
    costScale: 1.8,
    mpCost: 0.5,
    summary: 'Eyalet savunma bonusunu büyük ölçüde artırır (+%20 / seviye)',
    effectText: (lvl) => `Savunma bonusu +%${lvl * 20}`,
  },
  library: {
    id: 'library',
    name: 'Kütüphane',
    icon: '📚',
    maxLevel: 3,
    baseCost: 260,
    costScale: 1.7,
    mpCost: 0.4,
    summary: 'Ülke araştırma puanı üretimini hızlandırır (+%12 / seviye)',
    effectText: (lvl) => `Araştırma katkısı +${lvl * 12}`,
  },
  armory: {
    id: 'armory',
    name: 'Cephanelik',
    icon: '⚔️',
    maxLevel: 3,
    baseCost: 250,
    costScale: 1.65,
    mpCost: 0.4,
    summary: 'Asker basma maliyetini düşürür (-%10 / seviye) ve ordu bakımını azaltır',
    effectText: (lvl) => `Asker maliyeti -%${lvl * 10}`,
  },
  tower: {
    id: 'tower',
    name: 'Gözetleme Kulesi',
    icon: '🗼',
    maxLevel: 2,
    baseCost: 160,
    costScale: 1.6,
    mpCost: 0.3,
    summary: 'Eyalet istikrarını ve mutluluğunu korur, komşu düşmanları gözetler',
    effectText: (lvl) => `İstikrar +${lvl * 3}/tur`,
  },
};

export const BUILDING_LIST = Object.values(BUILDINGS);

export function getBuildingCost(buildingId, currentLevel) {
  const b = BUILDINGS[buildingId];
  if (!b) return 99999;
  return Math.round(b.baseCost * Math.pow(b.costScale, currentLevel));
}
