#!/usr/bin/env node
/**
 * Builds the FULL official administrative province map for ALL continents EXCEPT
 * the Americas and Greenland — Europe, Asia, Africa, and Oceania (Australia,
 * New Zealand, Papua New Guinea) — excluding tiny islands and micro-island states!
 *
 * Uses Natural Earth 1:10m Admin-1 States & Provinces GeoJSON.
 * Falls back automatically to built-in multi-province Europe/Middle East map if offline.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as topojsonServer from 'topojson-server';
import * as topojsonClient from 'topojson-client';
import * as topojsonSimplify from 'topojson-simplify';
import { geoArea, geoCentroid, geoBounds } from 'd3-geo';
import { NATIONS_DB } from '../src/data/nations.js';
import { buildFallbackMapData } from '../src/data/fallbackMap.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CACHE_PATH = path.join(__dirname, '.cache', 'ne_10m_admin_1.geojson');
const OUT_PATH = path.join(ROOT, 'public', 'data', 'provinces.topo.json');

const SOURCES = [
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson',
  'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/geojson/ne_10m_admin_1_states_provinces.geojson',
];

// Normalize micro-territories & disputed enclave codes cleanly into host nations
const ISO_NORMALIZE = {
  ALD: 'FIN',
  CYN: 'CYP',
  ESB: 'CYP',
  WSB: 'CYP',
  PSX: 'PSE',
  GGY: 'GBR',
  JEY: 'GBR',
  IMN: 'GBR',
  GIB: 'ESP',
  AND: 'ESP',
  MCO: 'FRA',
  SMR: 'ITA',
  VAT: 'ITA',
  LIE: 'AUT',
  HKG: 'CHN',
  MAC: 'CHN',
  KAS: 'IND',
  SOL: 'SOM',
  SAH: 'MAR',
  KAB: 'KAZ',
  SGP: 'MYS',
};

// Realistic national baselines (AoH2 scale: Population & Economy distributed across admin-1 provinces)
const NATIONAL_BASELINES = {
  // Major global & continental powers
  CHN: { pop: 11500000, eco: 4800000 },
  IND: { pop: 11200000, eco: 2450000 },
  RUS: { pop: 5200000, eco: 1450000 },
  IDN: { pop: 5800000, eco: 1150000 },
  PAK: { pop: 5200000, eco: 560000 },
  NGA: { pop: 5100000, eco: 680000 },
  BGD: { pop: 4200000, eco: 520000 },
  JPN: { pop: 4400000, eco: 2650000 },
  EGY: { pop: 3900000, eco: 540000 },
  ETH: { pop: 3600000, eco: 340000 },
  PHL: { pop: 3400000, eco: 560000 },
  VNM: { pop: 3200000, eco: 620000 },
  COD: { pop: 3100000, eco: 250000 },
  TUR: { pop: 3400000, eco: 920000 },
  IRN: { pop: 3350000, eco: 580000 },
  DEU: { pop: 3350000, eco: 1950000 },
  FRA: { pop: 2750000, eco: 1550000 },
  GBR: { pop: 2750000, eco: 1580000 },
  THA: { pop: 2600000, eco: 640000 },
  ITA: { pop: 2400000, eco: 1220000 },
  ZAF: { pop: 2350000, eco: 540000 },
  TZA: { pop: 2250000, eco: 240000 },
  MMR: { pop: 2050000, eco: 220000 },
  KOR: { pop: 2150000, eco: 1280000 },
  KEN: { pop: 2050000, eco: 260000 },
  ESP: { pop: 1950000, eco: 980000 },
  SDN: { pop: 1850000, eco: 195000 },
  DZA: { pop: 1800000, eco: 380000 },
  UGA: { pop: 1750000, eco: 185000 },
  IRQ: { pop: 1750000, eco: 380000 },
  AFG: { pop: 1650000, eco: 145000 },
  UKR: { pop: 1650000, eco: 360000 },
  POL: { pop: 1600000, eco: 720000 },
  MAR: { pop: 1550000, eco: 310000 },
  SAU: { pop: 1500000, eco: 860000 },
  UZB: { pop: 1450000, eco: 240000 },
  MYS: { pop: 1450000, eco: 560000 },
  YEM: { pop: 1350000, eco: 135000 },
  GHA: { pop: 1350000, eco: 220000 },
  MOZ: { pop: 1300000, eco: 140000 },
  AGO: { pop: 1400000, eco: 235000 },
  NPL: { pop: 1200000, eco: 145000 },
  MDG: { pop: 1180000, eco: 125000 },
  CIV: { pop: 1150000, eco: 210000 },
  CMR: { pop: 1120000, eco: 180000 },
  AUS: { pop: 1250000, eco: 1150000 },
  NER: { pop: 1050000, eco: 115000 },
  PRK: { pop: 1080000, eco: 195000 },
  TWN: { pop: 1100000, eco: 760000 },
  SYR: { pop: 960000, eco: 175000 },
  MLI: { pop: 940000, eco: 125000 },
  BFA: { pop: 920000, eco: 120000 },
  LKA: { pop: 920000, eco: 215000 },
  MWI: { pop: 850000, eco: 105000 },
  ZMB: { pop: 860000, eco: 145000 },
  KAZ: { pop: 920000, eco: 420000 },
  ROU: { pop: 850000, eco: 360000 },
  SEN: { pop: 820000, eco: 155000 },
  TCD: { pop: 790000, eco: 110000 },
  SOM: { pop: 780000, eco: 105000 },
  NLD: { pop: 760000, eco: 680000 },
  KHM: { pop: 740000, eco: 155000 },
  ZWE: { pop: 720000, eco: 135000 },
  GIN: { pop: 620000, eco: 115000 },
  RWA: { pop: 610000, eco: 115000 },
  BEN: { pop: 580000, eco: 115000 },
  BDI: { pop: 540000, eco: 85000 },
  TUN: { pop: 540000, eco: 165000 },
  BEL: { pop: 520000, eco: 440000 },
  SDS: { pop: 520000, eco: 90000 },
  JOR: { pop: 500000, eco: 160000 },
  CZE: { pop: 490000, eco: 320000 },
  GRC: { pop: 480000, eco: 280000 },
  SWE: { pop: 480000, eco: 460000 },
  PRT: { pop: 470000, eco: 280000 },
  AZE: { pop: 460000, eco: 195000 },
  HUN: { pop: 450000, eco: 260000 },
  ARE: { pop: 480000, eco: 520000 },
  ISR: { pop: 450000, eco: 460000 },
  AUT: { pop: 430000, eco: 420000 },
  BLR: { pop: 420000, eco: 175000 },
  CHE: { pop: 420000, eco: 620000 },
  PNG: { pop: 440000, eco: 120000 },
  TJK: { pop: 440000, eco: 105000 },
  TGO: { pop: 410000, eco: 95000 },
  SLE: { pop: 390000, eco: 88000 },
  LAO: { pop: 370000, eco: 110000 },
  LBY: { pop: 360000, eco: 165000 },
  SRB: { pop: 340000, eco: 165000 },
  BGR: { pop: 330000, eco: 185000 },
  KGZ: { pop: 330000, eco: 105000 },
  TKM: { pop: 320000, eco: 155000 },
  DNK: { pop: 310000, eco: 340000 },
  FIN: { pop: 300000, eco: 310000 },
  NOR: { pop: 295000, eco: 420000 },
  SVK: { pop: 285000, eco: 190000 },
  IRL: { pop: 280000, eco: 360000 },
  NZL: { pop: 290000, eco: 285000 },
  COG: { pop: 290000, eco: 105000 },
  LBN: { pop: 270000, eco: 105000 },
  CAF: { pop: 265000, eco: 78000 },
  LBR: { pop: 260000, eco: 82000 },
  PSE: { pop: 250000, eco: 76000 },
  OMN: { pop: 260000, eco: 215000 },
  MRT: { pop: 250000, eco: 92000 },
  KWT: { pop: 250000, eco: 260000 },
  HRV: { pop: 220000, eco: 155000 },
  GEO: { pop: 215000, eco: 110000 },
  ERI: { pop: 210000, eco: 76000 },
  MNG: { pop: 210000, eco: 120000 },
  BIH: { pop: 195000, eco: 95000 },
  ARM: { pop: 180000, eco: 95000 },
  ALB: { pop: 175000, eco: 90000 },
  LTU: { pop: 175000, eco: 140000 },
  QAT: { pop: 190000, eco: 275000 },
  NAM: { pop: 165000, eco: 110000 },
  BWA: { pop: 165000, eco: 125000 },
  MDA: { pop: 160000, eco: 78000 },
  GAB: { pop: 155000, eco: 115000 },
  GMB: { pop: 145000, eco: 68000 },
  SVN: { pop: 145000, eco: 135000 },
  MKD: { pop: 140000, eco: 78000 },
  LVA: { pop: 135000, eco: 110000 },
  LSO: { pop: 135000, eco: 65000 },
  GNB: { pop: 130000, eco: 65000 },
  KOS: { pop: 125000, eco: 64000 },
  EST: { pop: 115000, eco: 112000 },
  GNQ: { pop: 110000, eco: 90000 },
  TLS: { pop: 105000, eco: 60000 },
  CYP: { pop: 105000, eco: 96000 },
  SWZ: { pop: 95000, eco: 65000 },
  DJI: { pop: 90000, eco: 68000 },
  BTN: { pop: 85000, eco: 62000 },
  MNE: { pop: 75000, eco: 54000 },
  LUX: { pop: 75000, eco: 135000 },
  ISL: { pop: 75000, eco: 125000 },
  BRN: { pop: 65000, eco: 95000 },
};

// Countries whose Natural Earth dataset lists micro-municipalities/boroughs instead of Admin-1 regions
const FOLD_TO_OFFICIAL_REGION = new Set([
  'GBR', 'SVN', 'AZE', 'KOS', 'LVA', 'MKD',
  'PHL', 'UGA', 'BFA', 'GIN', 'MWI', 'LKA',
]);

const REGION_TR_NAMES = {
  'Greater London': 'Londra',
  'Northern Ireland': 'Kuzey İrlanda',
  'Highlands and Islands': 'İskoçya (Kuzey)',
  'South Western': 'İskoçya (Güneybatı)',
  'North Eastern': 'İskoçya (Kuzeydoğu)',
  'East Wales': 'Doğu Galler',
  'West Wales and the Valleys': 'Batı Galler',
  'North West': 'Kuzeybatı İngiltere',
  'North East': 'Kuzeydoğu İngiltere',
  'South East': 'Güneydoğu İngiltere',
  'South West': 'Güneybatı İngiltere',
  'West Midlands': 'Batı Midlands',
  'East Midlands': 'Doğu Midlands',
  'Yorkshire and the Humber': 'Yorkshire',
  'East': 'Doğu İngiltere',
  'Absheron Economic Region': 'Bakü (Abşeron)',
  'Naxçıvan Autonomous Republic': 'Nahçıvan',
  'Ganja-Gazakh Economic Region': 'Gence-Kazah',
  'Yukhari Garabakh Economic Region': 'Yukarı Karabağ',
  'Kalbajar-Lachin Economic Region': 'Kelbecer-Laçın',
  'Shaki-Zaqatala Economic Region': 'Şeki-Zakatala',
  'Guba-Khachmaz Economic Region': 'Kuba-Haçmaz',
  'Lankaran Economic Region': 'Lenkeran',
  'Aran Economic Region': 'Aran',
  'Daghlig Shirvan Economic Region': 'Dağlık Şirvan',
  'Pristina': 'Priştine',
  'Peć': 'İpek',
  'Kosovska Mitrovica': 'Mitroviça',
  'Gnjilane': 'Gilan',
  'Đakovica': 'Yakova',
  'Uroševac': 'Ferizovik',
  'Skopje': 'Üsküp',
  'Greater Skopje': 'Üsküp',
  'Pelagonia': 'Pelagonya',
  'Southwestern': 'Güneybatı Makedonya',
  'Southeastern': 'Güneydoğu Makedonya',
  'Northeastern': 'Kuzeydoğu Makedonya',
  'Eastern': 'Doğu Makedonya',
};

const METROPOLIS_BOOST = new Set([
  'İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Antalya', 'Adana', 'Konya', 'Kocaeli', 'Gaziantep', 'Şanlıurfa', 'Mersin', 'Diyarbakır', 'Hatay', 'Kayseri', 'Samsun', 'Trabzon', 'Erzurum',
  'Berlin', 'Bavyera', 'Kuzey Ren-Vestfalya', 'Baden-Württemberg', 'Hamburg', 'Hessen',
  'Paris', 'Nord', 'Rhône', 'Bouches-du-Rhône', 'Gironde',
  'Milano', 'Roma', 'Napoli', 'Torino', 'Venedik', 'Floransa', 'Bologna', 'Palermo',
  'Madrid', 'Barselona', 'Barcelona', 'Valensiya', 'Valencia', 'Sevilla',
  'Londra', 'Moskova', 'Sankt-Peterburg', 'Krasnodar Krayı', 'Tataristan', 'Rostov Oblastı', 'Primorski Krayı', 'Novosibirsk Oblastı', 'Sverdlovsk Oblastı',
  'Kiev', 'Harkiv Oblastı', 'Odessa Oblastı', 'Lviv Oblastı',
  'Tahran', 'İsfahan', 'Fars', 'Doğu Azerbaycan', 'Razavi Horasan', 'Huzistan',
  'Kahire', 'İskenderiye', 'Gize', 'Bağdat', 'Basra', 'Nineve', 'Erbil', 'Şam', 'Halep', 'Riyad', 'Mekke',
  'Pekin', 'Şanghay', 'Guangdong', 'Jiangsu', 'Zhejiang', 'Sichuan', 'Shandong', 'Henan', 'Hubei', 'Liaoning',
  'Delhi', 'Maharashtra', 'Uttar Pradeş', 'Tamil Nadu', 'Karnataka', 'Gujarat', 'Batı Bengal', 'Racastan',
  'Tokyo', 'Osaka', 'Kanagawa', 'Aichi', 'Hokkaido', 'Fukuoka', 'Kyoto',
  'Seul', 'Busan', 'Gyeonggi', 'Pyongyang', 'Taipei',
  'Cakarta', 'Batı Cava', 'Doğu Cava', 'Orta Cava', 'Kuzey Sumatra', 'Bangkok', 'Hanoi', 'Ho Chi Minh',
  'Lagos', 'Kano', 'Rivers', 'Gauteng', 'Batı Kap', 'KwaZulu-Natal', 'Nairobi', 'Addis Ababa', 'Kazablanka', 'Cezayir',
  'Yeni Güney Galler', 'Victoria', 'Queensland', 'Batı Avustralya', 'Auckland', 'Wellington',
  'Almatı', 'Astana', 'Taşkent', 'Karaçi', 'Sind', 'Pencap', 'Dakka',
]);

// Global maritime crossings across straits, narrow seas & major island links (Europe, Asia, Africa, Oceania)
const MARITIME_CORRIDORS = [
  // Europe & Atlantic/North Sea/Baltic
  [[-1.0, 50.8], [0.2, 49.5]],       // England <-> France
  [[1.2, 51.1], [2.2, 50.9]],        // Dover <-> Calais
  [[-5.0, 53.3], [-6.2, 53.3]],      // Wales <-> Dublin
  [[-5.5, 55.2], [-6.1, 55.0]],      // Scotland <-> Northern Ireland
  [[-2.0, 57.2], [5.3, 60.4]],       // Scotland <-> Norway
  [[-15.0, 64.5], [-4.5, 58.2]],     // Iceland <-> Scotland
  [[-14.5, 65.2], [6.0, 62.5]],      // Iceland <-> Norway
  [[1.3, 52.6], [4.5, 52.3]],        // England <-> Netherlands
  [[12.5, 55.7], [13.1, 55.6]],      // Copenhagen <-> Sweden
  [[10.2, 57.5], [10.6, 59.3]],      // Jutland <-> Norway
  [[18.8, 59.5], [22.2, 60.4]],      // Stockholm <-> Finland
  [[24.9, 60.1], [24.7, 59.4]],      // Helsinki <-> Tallinn
  [[15.5, 56.1], [17.0, 54.5]],      // Sweden <-> Poland
  [[11.8, 54.6], [12.1, 54.1]],      // Denmark <-> Germany
  // Mediterranean & Black Sea
  [[-5.4, 36.0], [-5.4, 35.7]],      // Gibraltar: Spain <-> Morocco
  [[-0.5, 38.3], [3.0, 36.8]],       // Spain <-> Algeria
  [[5.4, 43.3], [8.9, 40.5]],        // France <-> Sardinia
  [[9.2, 40.5], [12.2, 41.9]],       // Sardinia <-> Lazio
  [[13.5, 37.8], [10.3, 36.8]],      // Sicily <-> Tunisia
  [[15.6, 38.2], [15.7, 38.1]],      // Sicily <-> Calabria
  [[16.5, 41.2], [19.4, 41.3]],      // Italy <-> Albania
  [[14.0, 43.5], [16.4, 43.5]],      // Italy <-> Croatia
  [[18.1, 40.2], [20.5, 39.2]],      // Italy <-> Greece
  [[23.8, 37.9], [26.8, 38.4]],      // Attica <-> Izmir
  [[24.5, 35.3], [27.5, 36.9]],      // Crete <-> Mugla
  [[24.5, 35.3], [23.5, 37.5]],      // Crete <-> Peloponnese
  [[25.2, 35.2], [29.9, 31.2]],      // Crete <-> Alexandria
  [[33.3, 35.3], [33.5, 36.5]],      // Cyprus <-> Mersin
  [[33.9, 35.1], [35.5, 33.9]],      // Cyprus <-> Lebanon
  [[32.8, 34.7], [31.3, 31.2]],      // Cyprus <-> Egypt
  [[26.4, 40.1], [26.6, 40.1]],      // Dardanelles
  [[29.0, 41.1], [29.2, 41.0]],      // Bosphorus
  [[36.3, 41.4], [34.1, 44.6]],      // Samsun <-> Crimea
  [[31.8, 41.5], [28.7, 44.2]],      // West Black Sea <-> Romania
  [[39.7, 41.0], [39.7, 43.6]],      // Trabzon <-> Krasnodar
  // Red Sea, Persian Gulf & Caspian
  [[49.9, 40.4], [52.8, 40.0]],      // Baku <-> Turkmenistan
  [[49.9, 40.4], [51.3, 37.5]],      // Baku <-> Iran
  [[43.3, 12.6], [43.2, 11.9]],      // Bab el-Mandeb: Yemen <-> Djibouti
  [[44.5, 13.0], [45.0, 10.5]],      // Yemen <-> Somalia
  [[39.0, 21.5], [37.2, 19.6]],      // Jeddah <-> Port Sudan
  [[56.3, 26.2], [56.3, 27.1]],      // Strait of Hormuz: Oman/UAE <-> Iran
  [[58.5, 23.6], [66.5, 25.2]],      // Oman <-> Pakistan
  // Indian Ocean & Africa
  [[44.2, -16.0], [40.5, -15.0]],    // Madagascar <-> Mozambique
  [[47.5, -25.0], [32.8, -26.0]],    // South Madagascar <-> South Africa/Mozambique
  [[79.8, 9.6], [79.2, 9.3]],        // Sri Lanka <-> Tamil Nadu (India)
  // East Asia & Pacific Rim
  [[129.0, 35.1], [130.4, 33.6]],    // Busan (Korea) <-> Kyushu (Japan)
  [[141.5, 45.4], [142.0, 46.5]],    // Hokkaido <-> Sakhalin (Russia)
  [[140.7, 41.5], [140.7, 41.2]],    // Hokkaido <-> Honshu
  [[130.9, 33.9], [130.9, 34.0]],    // Kyushu <-> Honshu
  [[134.0, 34.3], [134.0, 34.6]],    // Shikoku <-> Honshu
  [[120.2, 24.5], [118.8, 25.2]],    // Taiwan <-> Fujian (China)
  [[120.8, 22.0], [121.0, 18.4]],    // Taiwan <-> Luzon (Philippines)
  [[110.3, 20.0], [110.3, 20.3]],    // Hainan <-> Guangdong
  [[121.8, 31.2], [130.0, 32.8]],    // Shanghai <-> Kyushu
  // Southeast Asia & Maritime Archipelago
  [[103.8, 1.3], [104.0, 1.0]],      // Malaysia <-> Sumatra/Riau
  [[102.0, 2.5], [101.4, 1.6]],      // Malacca Strait: Malaysia <-> Sumatra
  [[105.7, -5.9], [105.9, -6.1]],    // Sunda Strait: Sumatra <-> Java
  [[114.4, -8.1], [114.6, -8.2]],    // Java <-> Bali
  [[112.7, -7.2], [114.6, -3.3]],    // Java <-> Kalimantan (Borneo)
  [[117.5, -1.0], [119.5, -1.0]],    // Kalimantan <-> Sulawesi
  [[118.0, 4.5], [122.0, 7.0]],      // Sabah (Borneo) <-> Mindanao (Philippines)
  [[124.8, 1.5], [125.5, 6.0]],      // Sulawesi <-> Mindanao
  [[123.5, 12.8], [124.2, 12.5]],    // Luzon <-> Visayas
  [[125.0, 10.2], [125.5, 9.8]],     // Visayas <-> Mindanao
  [[127.5, -1.0], [131.5, -1.0]],    // Maluku <-> Papua
  // Oceania: Australia, PNG & New Zealand
  [[142.5, -10.8], [142.8, -9.2]],   // Cape York (Australia) <-> Papua New Guinea
  [[130.8, -12.4], [125.6, -8.6]],   // Darwin (Australia) <-> East Timor / Nusa Tenggara
  [[146.5, -39.0], [146.8, -41.0]],  // Victoria <-> Tasmania
  [[151.2, -33.8], [174.5, -36.8]],  // Sydney <-> Auckland (New Zealand)
  [[174.8, -41.3], [174.0, -41.5]],  // NZ North Island <-> South Island
];

function distSq(a, b) {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return dx * dx + dy * dy;
}

// Keep only substantial land polygons in Old World + Oceania (exclude Americas, Greenland, Antarctica, and tiny detached sea islets!)
function filterOldWorldGeometry(feature, iso) {
  const geom = feature.geometry;
  if (!geom) return null;

  const evalRing = (ring) => {
    let sx = 0, sy = 0, minLon = 999, maxLon = -999;
    for (const pt of ring) {
      sx += pt[0];
      sy += pt[1];
      if (pt[0] < minLon) minLon = pt[0];
      if (pt[0] > maxLon) maxLon = pt[0];
    }
    const cx = sx / ring.length;
    const cy = sy / ring.length;
    // Exclude Americas, Greenland, Antarctica, and antimeridian-crossing west-hemisphere Russia tip
    if (cx < -25.0 || cx > 179.6 || cy < -47.5 || cy > 74.0) return null;
    // Exclude Atlantic/Arctic/Indian overseas tiny islands (Canary, Azores, Madeira, Svalbard, Reunion, etc.)
    if (iso === 'ESP' && cx < -10.5) return null;
    if (iso === 'PRT' && cx < -10.5) return null;
    if (iso === 'FRA' && (cy < 41.0 || cx < -6.0 || cx > 10.5)) return null;
    if (iso === 'NOR' && cy > 71.5) return null;
    if (iso === 'RUS' && cy > 74.0) return null;
    if (iso === 'AUS' && (cx < 112.0 || cx > 155.0 || cy < -44.2)) return null;
    if (iso === 'NZL' && (cx < 165.0 || cx > 179.0 || cy < -47.5)) return null;
    if (iso === 'ZAF' && cy < -35.5) return null;
    if (iso === 'IND' && cx > 90.0 && cy < 15.0) return null; // Tiny Andaman/Nicobar dots
    if (iso === 'IND' && cx < 74.0 && cy < 13.0) return null; // Lakshadweep dots
    if (iso === 'JPN' && (cy < 26.0 || cx > 146.0)) return null; // Tiny remote Pacific islets
    if (iso === 'YEM' && cx > 52.0 && cy < 13.2) return null; // Socotra tiny island
    // Prevent polygon wrap if a single ring spans > 180 deg across antimeridian
    if (maxLon - minLon > 180) return null;
    return { cx, cy };
  };

  if (geom.type === 'Polygon') {
    if (!geom.coordinates.length || !evalRing(geom.coordinates[0])) return null;
    return feature;
  }

  if (geom.type === 'MultiPolygon') {
    const candidates = [];
    for (const poly of geom.coordinates) {
      if (!poly.length || !evalRing(poly[0])) continue;
      const a = geoArea({ type: 'Polygon', coordinates: poly });
      candidates.push({ poly, area: a });
    }
    if (!candidates.length) return null;
    candidates.sort((a, b) => b.area - a.area);
    const maxA = candidates[0].area;
    // Strip tiny satellite islets (< 0.000035 steradians ≈ 1,400 km²) unless it's the largest piece of the province
    const kept = candidates
      .filter((c, i) => i === 0 || c.area >= 0.000035 || c.area >= maxA * 0.12)
      .map((c) => c.poly);
    return {
      ...feature,
      geometry:
        kept.length === 1
          ? { type: 'Polygon', coordinates: kept[0] }
          : { type: 'MultiPolygon', coordinates: kept },
    };
  }
  return null;
}

function classifyTerrain(lon, lat, iso, isCapital, name) {
  if (isCapital || METROPOLIS_BOOST.has(name)) return 'urban';

  // Major desert belts: Sahara, Arabia, Central/SE Iran, Thar, Taklamakan/Gobi, Outback Australia, Kalahari/Namib
  if (lat >= 15.0 && lat <= 31.5 && lon >= -17.0 && lon <= 38.0 && !(iso === 'EGY' && lat > 30.2 && lon > 29 && lon < 32.5)) return 'desert';
  if (lat >= 12.0 && lat <= 33.0 && lon >= 37.0 && lon <= 60.5 && iso !== 'YEM' && !(iso === 'IRQ' && lon > 43 && lon < 47 && lat > 30.5)) return 'desert';
  if (iso === 'SAU' || iso === 'OMN' || iso === 'ARE' || iso === 'QAT' || iso === 'KWT' || iso === 'LBY' || iso === 'MRT' || iso === 'NAM' || iso === 'BWA' || iso === 'TKM') return 'desert';
  if (iso === 'AUS' && lon > 118 && lon < 144 && lat > -32 && lat < -18) return 'desert';
  if ((iso === 'CHN' || iso === 'MNG') && lon >= 75 && lon <= 108 && lat >= 37 && lat <= 46) return 'desert';
  if (iso === 'PAK' && lon < 68 && lat < 30) return 'desert';

  // Major mountain ranges: Himalayas/Tibet, Alps, Caucasus, Eastern Anatolia, Zagros, Hindu Kush, Ethiopian Highlands, Altai, Japan Alps, NZ Southern Alps
  if (lon >= 68 && lon <= 103 && lat >= 27 && lat <= 39.5 && (iso === 'CHN' || iso === 'NPL' || iso === 'BTN' || iso === 'IND' || iso === 'PAK' || iso === 'AFG' || iso === 'TJK' || iso === 'KGZ')) return 'mountain';
  if (lon >= 5.5 && lon <= 16.5 && lat >= 45.2 && lat <= 47.8) return 'mountain';
  if (lon >= 39.5 && lon <= 49.0 && lat >= 40.0 && lat <= 43.5) return 'mountain';
  if (iso === 'TUR' && lon >= 37.8 && lat >= 37.2) return 'mountain';
  if (iso === 'IRN' && lon >= 45 && lon <= 54 && lat >= 30 && lat <= 38) return 'mountain';
  if (iso === 'CHE' || iso === 'AUT' || iso === 'ARM' || iso === 'GEO' || iso === 'AFG' || iso === 'TJK' || iso === 'KGZ' || iso === 'NPL' || iso === 'BTN' || iso === 'LSO') return 'mountain';
  if (iso === 'ETH' && lat > 6 && lat < 14 && lon > 36 && lon < 41) return 'mountain';
  if (iso === 'NOR' && lat > 60) return 'mountain';
  if (iso === 'JPN' || iso === 'TWN' || iso === 'PRK' || iso === 'NZL') return Math.abs(Math.sin(lon * 2.1 + lat * 1.9)) > 0.35 ? 'mountain' : 'hills';

  // Tropical & Boreal forests: Congo Basin, SE Asia, Indonesia, PNG, Siberia, Scandinavia, Northern Europe
  if (lat >= -8 && lat <= 8 && lon >= 8 && lon <= 30) return 'forest'; // Congo rainforest
  if (lat >= -10 && lat <= 22 && lon >= 94 && lon <= 152) return 'forest'; // SE Asia & PNG jungle
  if (lat >= 54.0) return 'forest'; // Taiga & Northern forests
  if (iso === 'TUR' && lat >= 40.7 && lon >= 31 && lon < 37.8) return 'forest';

  // Hills
  if (iso === 'TUR' && lat <= 37.4 && lon >= 28 && lon <= 36.8) return 'hills';
  if (iso === 'YEM' || iso === 'GRC' || iso === 'ALB' || iso === 'BIH' || iso === 'MNE' || iso === 'ESP' || iso === 'ITA' || iso === 'KOR' || iso === 'MDG') {
    return Math.abs(Math.sin(lon * 1.7 + lat * 2.3)) > 0.42 ? 'hills' : 'plains';
  }
  if (lat >= 46 && lat < 54 && lon >= 4 && lon <= 140) {
    return Math.abs(Math.cos(lon * 1.3 + lat * 1.9)) > 0.48 ? 'forest' : 'plains';
  }
  return 'plains';
}

async function fetchRawGeoJSON() {
  if (fs.existsSync(CACHE_PATH)) {
    console.log('[fetch-map] Yerel önbellek bulundu:', CACHE_PATH);
    return JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
  }
  fs.mkdirSync(path.dirname(CACHE_PATH), { recursive: true });
  for (const url of SOURCES) {
    try {
      console.log('[fetch-map] İndiriliyor:', url);
      const res = await fetch(url, { signal: AbortSignal.timeout(45000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const json = JSON.parse(text);
      fs.writeFileSync(CACHE_PATH, text);
      return json;
    } catch (err) {
      console.warn('[fetch-map] Kaynak başarısız:', url, err.message);
    }
  }
  return null;
}

function cleanAdminName(rawName, iso) {
  let name = String(rawName || iso).trim();
  if (iso !== 'RUS' && iso !== 'UKR') {
    name = name.replace(/\s+(ili|Eyaleti|Vilayeti|İlçesi|Kontluğu|Rayonu|Belediyesi|Belediye|Bölgesi)$/i, '');
  }
  return name.trim() || iso;
}

function buildOldWorldAndOceania(raw) {
  const filtered = [];

  for (const feat of raw.features) {
    const p = feat.properties || {};
    let iso = ISO_NORMALIZE[p.adm0_a3] || p.adm0_a3;
    // Include ONLY our curated Old World + Oceania nations (excludes Americas, Greenland, Antarctica & tiny island nations!)
    if (!NATIONAL_BASELINES[iso] || !NATIONS_DB[iso]) continue;

    const cleanFeat = filterOldWorldGeometry(feat, iso);
    if (!cleanFeat) continue;

    const c = geoCentroid(cleanFeat);
    if (!Number.isFinite(c[0]) || !Number.isFinite(c[1])) continue;
    const area = geoArea(cleanFeat);
    if (area <= 0) continue;

    filtered.push({
      type: 'Feature',
      properties: {
        iso,
        name: cleanAdminName(p.name_tr || p.name || p.name_en || iso, iso),
        region: p.region || '',
        typeEn: p.type_en || '',
      },
      geometry: cleanFeat.geometry,
    });
  }

  console.log(`[fetch-map] Eski Dünya + Okyanusya ham idari birim: ${filtered.length}`);

  let topo = topojsonServer.topology({ raw: { type: 'FeatureCollection', features: filtered } }, 1e5);
  const rawGeoms = topo.objects.raw.geometries;
  const rawNeighbors = topojsonClient.neighbors(rawGeoms);

  const byCountry = new Map();
  rawGeoms.forEach((g, idx) => {
    const iso = g.properties.iso;
    if (!byCountry.has(iso)) byCountry.set(iso, []);
    byCountry.get(iso).push(idx);
  });

  const adminFeatures = [];

  for (const [iso, indices] of byCountry.entries()) {
    // Brunei: fold 4 tiny micro-districts into 1 Brunei
    if (iso === 'BRN') {
      const mergedGeom = topojsonClient.merge(topo, indices.map((i) => rawGeoms[i]));
      adminFeatures.push({ type: 'Feature', properties: { iso: 'BRN', name: 'Brunei' }, geometry: mergedGeom });
      continue;
    }

    // Fold micro-municipality datasets to their official Admin-1 `region` field
    if (FOLD_TO_OFFICIAL_REGION.has(iso)) {
      const regMap = new Map();
      const orphans = [];
      for (const idx of indices) {
        let reg = rawGeoms[idx].properties.region;
        if (iso === 'MKD' && reg === 'Greater Skopje') reg = 'Skopje';
        if (!reg) {
          orphans.push(idx);
          continue;
        }
        if (!regMap.has(reg)) regMap.set(reg, []);
        regMap.get(reg).push(idx);
      }
      for (const oIdx of orphans) {
        let attached = false;
        for (const nIdx of rawNeighbors[oIdx]) {
          const nReg = rawGeoms[nIdx]?.properties?.region;
          if (rawGeoms[nIdx]?.properties?.iso === iso && nReg && regMap.has(nReg)) {
            regMap.get(nReg).push(oIdx);
            attached = true;
            break;
          }
        }
        if (!attached) {
          const firstKey = regMap.keys().next().value;
          if (firstKey) regMap.get(firstKey).push(oIdx);
        }
      }

      for (const [regName, idxs] of regMap.entries()) {
        const mergedGeom = topojsonClient.merge(topo, idxs.map((i) => rawGeoms[i]));
        const displayName =
          iso === 'GBR' && regName === 'Eastern'
            ? 'İskoçya (Doğu)'
            : REGION_TR_NAMES[regName] || regName;
        adminFeatures.push({
          type: 'Feature',
          properties: { iso, name: displayName },
          geometry: mergedGeom,
        });
      }
      continue;
    }

    // Hungary: fold embedded `Urban county` dots into parent `County` (exact 20 official counties)
    if (iso === 'HUN') {
      const parents = indices.filter((i) => rawGeoms[i].properties.typeEn !== 'Urban county');
      const urbanDots = indices.filter((i) => rawGeoms[i].properties.typeEn === 'Urban county');
      const groups = new Map(parents.map((i) => [i, [i]]));

      for (const uIdx of urbanDots) {
        let targetParent = parents[0];
        for (const nIdx of rawNeighbors[uIdx]) {
          if (groups.has(nIdx)) {
            targetParent = nIdx;
            break;
          }
        }
        groups.get(targetParent).push(uIdx);
      }
      for (const [pIdx, idxs] of groups.entries()) {
        const mergedGeom = topojsonClient.merge(topo, idxs.map((i) => rawGeoms[i]));
        adminFeatures.push({
          type: 'Feature',
          properties: { iso: 'HUN', name: rawGeoms[pIdx].properties.name },
          geometry: mergedGeom,
        });
      }
      continue;
    }

    // ALL OTHER COUNTRIES: preserve 100% of their official administrative divisions!
    for (const idx of indices) {
      const f = topojsonClient.feature(topo, rawGeoms[idx]);
      if (geoArea(f) <= 0) continue;
      adminFeatures.push({
        type: 'Feature',
        properties: { iso, name: rawGeoms[idx].properties.name },
        geometry: f.geometry,
      });
    }
  }

  console.log(`[fetch-map] Toplam resmi idari eyalet sayısı (Eski Dünya + Okyanusya): ${adminFeatures.length}`);

  // Build unified TopoJSON, simplify crisply (keep top 20% most important vertices), and quantize
  let finalTopo = topojsonServer.topology({
    provinces: { type: 'FeatureCollection', features: adminFeatures },
  });
  finalTopo = topojsonSimplify.presimplify(finalTopo);
  const minWeight = topojsonSimplify.quantile(finalTopo, 0.2);
  finalTopo = topojsonSimplify.simplify(finalTopo, minWeight);
  finalTopo = topojsonClient.quantize(finalTopo, 1e4);

  const finalGeoms = finalTopo.objects.provinces.geometries;
  const landNeighbors = topojsonClient.neighbors(finalGeoms);
  const finalGeoFeatures = topojsonClient.feature(finalTopo, finalTopo.objects.provinces).features;

  const centroids = finalGeoFeatures.map((f) => geoCentroid(f));
  const areas = finalGeoFeatures.map((f) => geoArea(f));
  const boundsList = finalGeoFeatures.map((f) => geoBounds(f));

  const countryProvs = new Map();
  finalGeoms.forEach((g, idx) => {
    const iso = g.properties.iso;
    if (!countryProvs.has(iso)) countryProvs.set(iso, []);
    countryProvs.get(iso).push(idx);
  });

  // Identify exact capital province for each nation using NATIONS_DB capitalCoord
  const capitalIdxSet = new Set();
  for (const [iso, idxs] of countryProvs.entries()) {
    const capCoord = NATIONS_DB[iso]?.capitalCoord;
    let best = idxs[0];
    if (capCoord) {
      let bestD = Infinity;
      for (const i of idxs) {
        const d = distSq(centroids[i], capCoord);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    capitalIdxSet.add(best);
  }

  // Maritime strait & island crossings
  const seaNeighbors = finalGeoms.map(() => new Set());
  const findNearestProvince = (coord) => {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < centroids.length; i++) {
      const b = boundsList[i];
      const clampedX = Math.max(b[0][0], Math.min(b[1][0], coord[0]));
      const clampedY = Math.max(b[0][1], Math.min(b[1][1], coord[1]));
      const d = distSq([clampedX, clampedY], coord) + distSq(centroids[i], coord) * 0.025;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };

  for (const [cA, cB] of MARITIME_CORRIDORS) {
    const a = findNearestProvince(cA);
    const b = findNearestProvince(cB);
    if (a !== -1 && b !== -1 && a !== b && !landNeighbors[a].includes(b)) {
      seaNeighbors[a].add(b);
      seaNeighbors[b].add(a);
    }
  }

  // Guarantee zero isolated provinces (connect any remaining island province to its closest neighbor)
  for (let i = 0; i < finalGeoms.length; i++) {
    if (landNeighbors[i].length === 0 && seaNeighbors[i].size === 0) {
      let best = -1;
      let bestD = Infinity;
      for (let j = 0; j < finalGeoms.length; j++) {
        if (i === j) continue;
        const d = distSq(centroids[i], centroids[j]);
        if (d < bestD) {
          bestD = d;
          best = j;
        }
      }
      if (best !== -1) {
        seaNeighbors[i].add(best);
        seaNeighbors[best].add(i);
      }
    }
  }

  // Distribute realistic national Population & Economy across each nation's administrative provinces
  for (const [iso, idxs] of countryProvs.entries()) {
    let sumPopW = 0;
    let sumEcoW = 0;
    const items = [];

    for (const i of idxs) {
      const name = finalGeoms[i].properties.name;
      const isCap = capitalIdxSet.has(i);
      const isMetro = METROPOLIS_BOOST.has(name);
      const [lon, lat] = centroids[i];
      const terrain = classifyTerrain(lon, lat, iso, isCap, name);

      const areaW = Math.pow(Math.max(1e-6, areas[i]), 0.36);
      const terrainPopM = terrain === 'desert' ? 0.5 : terrain === 'mountain' ? 0.78 : terrain === 'urban' ? 1.5 : 1.0;
      const terrainEcoM = terrain === 'desert' ? 0.62 : terrain === 'urban' ? 1.7 : 1.0;
      const cityBoost = isCap ? 3.2 : isMetro ? 2.4 : 1.0;

      const pw = areaW * terrainPopM * cityBoost;
      const ew = areaW * terrainEcoM * (isCap ? 3.6 : isMetro ? 2.8 : 1.0);
      items.push([i, pw, ew, terrain, isCap, isMetro]);
      sumPopW += pw;
      sumEcoW += ew;
    }

    const base = NATIONAL_BASELINES[iso] || { pop: 300000, eco: 120000 };
    for (const [i, pw, ew, terrain, isCap, isMetro] of items) {
      const g = finalGeoms[i];
      const [lon, lat] = centroids[i];
      const basePop = Math.max(9500, Math.round((base.pop * pw) / sumPopW));
      const baseEco = Math.max(2800, Math.round((base.eco * ew) / sumEcoW));

      g.id = i;
      g.properties = {
        id: i,
        iso,
        name: g.properties.name,
        isCapital: isCap,
        isMajor: isCap || isMetro,
        terrain,
        lon: Number(lon.toFixed(3)),
        lat: Number(lat.toFixed(3)),
        basePop,
        baseEco,
        neighbors: landNeighbors[i],
        seaNeighbors: [...seaNeighbors[i]],
      };
    }
  }

  return finalTopo;
}

async function main() {
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  const raw = await fetchRawGeoJSON();
  let topo;
  if (raw) {
    topo = buildOldWorldAndOceania(raw);
    topo.meta = {
      source: 'natural-earth-10m-oldworld-oceania',
      generatedAt: new Date().toISOString(),
    };
  } else {
    console.warn('[fetch-map] Çevrimiçi indirme başarısız! Yedek harita oluşturuluyor...');
    const fallbackGeo = buildFallbackMapData();
    topo = topojsonServer.topology({ provinces: fallbackGeo }, 1e4);
    topo.meta = {
      source: 'builtin-fallback',
      generatedAt: new Date().toISOString(),
    };
  }

  const serialized = JSON.stringify(topo);
  fs.writeFileSync(OUT_PATH, serialized);
  const sizeKB = (Buffer.byteLength(serialized, 'utf8') / 1024).toFixed(1);
  console.log(`[fetch-map] Başarıyla yazıldı: ${OUT_PATH} (${sizeKB} KB, ${topo.objects.provinces.geometries.length} eyalet)`);
}

main().catch((err) => {
  console.error('[fetch-map] Hata:', err);
  process.exit(1);
});
