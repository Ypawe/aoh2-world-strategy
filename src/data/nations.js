// Nations database: Europe, Asia, Africa, and Oceania (all continents except Americas & Greenland)
// Turkish names, contrasting grand-strategy map colors, capital coordinates, and SVG flags.

export const NATIONS_DB = {
  // ==================== AVRUPA & ANADOLU & KAFKASYA ====================
  TUR: { id: 'TUR', name: 'Türkiye', color: '#c8373b', capital: 'Ankara', capitalCoord: [32.86, 39.93], government: 'Cumhuriyet', aggression: 0.62, startTech: 0.46, flag: { type: 'crescent', bg: '#e30a17', fg: '#ffffff' } },
  DEU: { id: 'DEU', name: 'Almanya', color: '#4e5866', capital: 'Berlin', capitalCoord: [13.4, 52.52], government: 'Federal Cumhuriyet', aggression: 0.58, startTech: 0.55, flag: { type: 'h3', colors: ['#111111', '#dd0000', '#ffce00'] } },
  FRA: { id: 'FRA', name: 'Fransa', color: '#3461b5', capital: 'Paris', capitalCoord: [2.35, 48.86], government: 'Cumhuriyet', aggression: 0.6, startTech: 0.54, flag: { type: 'v3', colors: ['#002395', '#ffffff', '#ed2939'] } },
  GBR: { id: 'GBR', name: 'Birleşik Krallık', color: '#b83552', capital: 'Londra', capitalCoord: [-0.12, 51.51], government: 'Meşruti Monarşi', aggression: 0.56, startTech: 0.55, flag: { type: 'union' } },
  ITA: { id: 'ITA', name: 'İtalya', color: '#419655', capital: 'Roma', capitalCoord: [12.49, 41.9], government: 'Cumhuriyet', aggression: 0.52, startTech: 0.5, flag: { type: 'v3', colors: ['#009246', '#ffffff', '#ce2b37'] } },
  ESP: { id: 'ESP', name: 'İspanya', color: '#d9962b', capital: 'Madrid', capitalCoord: [-3.7, 40.42], government: 'Krallık', aggression: 0.5, startTech: 0.49, flag: { type: 'h3w', colors: ['#aa151b', '#f1bf00', '#aa151b'], weights: [1, 2, 1] } },
  PRT: { id: 'PRT', name: 'Portekiz', color: '#2d7a4f', capital: 'Lizbon', capitalCoord: [-9.14, 38.72], government: 'Cumhuriyet', aggression: 0.42, startTech: 0.47, flag: { type: 'v2dot', colors: ['#006600', '#ff0000'], split: 0.4, dot: '#ffcc00' } },
  POL: { id: 'POL', name: 'Polonya', color: '#d46680', capital: 'Varşova', capitalCoord: [21.01, 52.23], government: 'Cumhuriyet', aggression: 0.58, startTech: 0.48, flag: { type: 'h2', colors: ['#ffffff', '#dc143c'] } },
  UKR: { id: 'UKR', name: 'Ukrayna', color: '#d6b63c', capital: 'Kiev', capitalCoord: [30.52, 50.45], government: 'Cumhuriyet', aggression: 0.55, startTech: 0.44, flag: { type: 'h2', colors: ['#0057b7', '#ffd700'] } },
  RUS: { id: 'RUS', name: 'Rusya', color: '#346e3c', capital: 'Moskova', capitalCoord: [37.62, 55.75], government: 'Federasyon', aggression: 0.7, startTech: 0.49, flag: { type: 'h3', colors: ['#ffffff', '#0039a6', '#d52b1e'] } },
  GRC: { id: 'GRC', name: 'Yunanistan', color: '#3c88d9', capital: 'Atina', capitalCoord: [23.73, 37.98], government: 'Cumhuriyet', aggression: 0.54, startTech: 0.46, flag: { type: 'greece' } },
  BGR: { id: 'BGR', name: 'Bulgaristan', color: '#469e68', capital: 'Sofya', capitalCoord: [23.32, 42.7], government: 'Cumhuriyet', aggression: 0.48, startTech: 0.43, flag: { type: 'h3', colors: ['#ffffff', '#00966e', '#d62612'] } },
  ROU: { id: 'ROU', name: 'Romanya', color: '#c9a63a', capital: 'Bükreş', capitalCoord: [26.1, 44.43], government: 'Cumhuriyet', aggression: 0.48, startTech: 0.44, flag: { type: 'v3', colors: ['#002b7f', '#fcd116', '#ce1126'] } },
  SRB: { id: 'SRB', name: 'Sırbistan', color: '#7c5399', capital: 'Belgrad', capitalCoord: [20.46, 44.82], government: 'Cumhuriyet', aggression: 0.55, startTech: 0.43, flag: { type: 'h3', colors: ['#c6363c', '#0c4076', '#ffffff'] } },
  HRV: { id: 'HRV', name: 'Hırvatistan', color: '#5187ba', capital: 'Zagreb', capitalCoord: [15.98, 45.81], government: 'Cumhuriyet', aggression: 0.45, startTech: 0.45, flag: { type: 'h3', colors: ['#ff0000', '#ffffff', '#171796'] } },
  BIH: { id: 'BIH', name: 'Bosna-Hersek', color: '#4f7a9c', capital: 'Saraybosna', capitalCoord: [18.41, 43.86], government: 'Cumhuriyet', aggression: 0.4, startTech: 0.4, flag: { type: 'v2dot', colors: ['#002395', '#fecb00'], split: 0.65, dot: '#ffffff' } },
  ALB: { id: 'ALB', name: 'Arnavutluk', color: '#a8363a', capital: 'Tiran', capitalCoord: [19.82, 41.33], government: 'Cumhuriyet', aggression: 0.44, startTech: 0.4, flag: { type: 'centerDot', bg: '#e41e20', fg: '#111111' } },
  MKD: { id: 'MKD', name: 'K. Makedonya', color: '#cc7b31', capital: 'Üsküp', capitalCoord: [21.43, 41.99], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.4, flag: { type: 'centerDot', bg: '#d20000', fg: '#ffe600' } },
  MNE: { id: 'MNE', name: 'Karadağ', color: '#9e4756', capital: 'Podgoritsa', capitalCoord: [19.26, 42.44], government: 'Cumhuriyet', aggression: 0.36, startTech: 0.41, flag: { type: 'borderDot', bg: '#c40308', border: '#d4af37', fg: '#d4af37' } },
  KOS: { id: 'KOS', name: 'Kosova', color: '#486cb5', capital: 'Priştine', capitalCoord: [21.16, 42.66], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.4, flag: { type: 'centerDot', bg: '#244aa5', fg: '#d0a650' } },
  SVN: { id: 'SVN', name: 'Slovenya', color: '#6ea88c', capital: 'Ljubljana', capitalCoord: [14.51, 46.05], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.48, flag: { type: 'h3', colors: ['#ffffff', '#005da4', '#ed1c24'] } },
  HUN: { id: 'HUN', name: 'Macaristan', color: '#c46c3b', capital: 'Budapeşte', capitalCoord: [19.04, 47.5], government: 'Cumhuriyet', aggression: 0.52, startTech: 0.46, flag: { type: 'h3', colors: ['#ce2939', '#ffffff', '#477050'] } },
  AUT: { id: 'AUT', name: 'Avusturya', color: '#c7bdb0', capital: 'Viyana', capitalCoord: [16.37, 48.21], government: 'Cumhuriyet', aggression: 0.46, startTech: 0.52, flag: { type: 'h3', colors: ['#ed2939', '#ffffff', '#ed2939'] } },
  CHE: { id: 'CHE', name: 'İsviçre', color: '#cf4242', capital: 'Bern', capitalCoord: [7.45, 46.95], government: 'Konfederasyon', aggression: 0.22, startTech: 0.56, flag: { type: 'swiss', bg: '#d52b1e', fg: '#ffffff' } },
  CZE: { id: 'CZE', name: 'Çekya', color: '#5c85b8', capital: 'Prag', capitalCoord: [14.42, 50.08], government: 'Cumhuriyet', aggression: 0.44, startTech: 0.5, flag: { type: 'chevron', top: '#ffffff', bottom: '#d7141a', tri: '#11457e' } },
  SVK: { id: 'SVK', name: 'Slovakya', color: '#7395c2', capital: 'Bratislava', capitalCoord: [17.11, 48.15], government: 'Cumhuriyet', aggression: 0.42, startTech: 0.46, flag: { type: 'h3', colors: ['#ffffff', '#0b4ea2', '#ee1c25'] } },
  NLD: { id: 'NLD', name: 'Hollanda', color: '#db7a2e', capital: 'Amsterdam', capitalCoord: [4.9, 52.37], government: 'Krallık', aggression: 0.44, startTech: 0.55, flag: { type: 'h3', colors: ['#ae1c28', '#ffffff', '#21468b'] } },
  BEL: { id: 'BEL', name: 'Belçika', color: '#b89e3c', capital: 'Brüksel', capitalCoord: [4.35, 50.85], government: 'Krallık', aggression: 0.42, startTech: 0.52, flag: { type: 'v3', colors: ['#111111', '#fae042', '#ed2939'] } },
  LUX: { id: 'LUX', name: 'Lüksemburg', color: '#70b3d1', capital: 'Lüksemburg', capitalCoord: [6.13, 49.61], government: 'Dükalık', aggression: 0.3, startTech: 0.54, flag: { type: 'h3', colors: ['#ed2939', '#ffffff', '#00a1de'] } },
  DNK: { id: 'DNK', name: 'Danimarka', color: '#bf4753', capital: 'Kopenhag', capitalCoord: [12.57, 55.68], government: 'Krallık', aggression: 0.44, startTech: 0.53, flag: { type: 'nordic', bg: '#c60c30', cross: '#ffffff' } },
  NOR: { id: 'NOR', name: 'Norveç', color: '#b54558', capital: 'Oslo', capitalCoord: [10.75, 59.91], government: 'Krallık', aggression: 0.42, startTech: 0.54, flag: { type: 'nordic2', bg: '#ba0c2f', outer: '#ffffff', inner: '#00205b' } },
  SWE: { id: 'SWE', name: 'İsveç', color: '#3e77bd', capital: 'Stokholm', capitalCoord: [18.07, 59.33], government: 'Krallık', aggression: 0.48, startTech: 0.54, flag: { type: 'nordic', bg: '#006aa7', cross: '#fecc00' } },
  FIN: { id: 'FIN', name: 'Finlandiya', color: '#8db4d9', capital: 'Helsinki', capitalCoord: [24.94, 60.17], government: 'Cumhuriyet', aggression: 0.42, startTech: 0.53, flag: { type: 'nordic', bg: '#ffffff', cross: '#003580' } },
  ISL: { id: 'ISL', name: 'İzlanda', color: '#5a82b5', capital: 'Reykjavik', capitalCoord: [-21.9, 64.15], government: 'Cumhuriyet', aggression: 0.25, startTech: 0.52, flag: { type: 'nordic2', bg: '#02529c', outer: '#ffffff', inner: '#dc1e35' } },
  IRL: { id: 'IRL', name: 'İrlanda', color: '#4ea363', capital: 'Dublin', capitalCoord: [-6.26, 53.35], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.51, flag: { type: 'v3', colors: ['#169b62', '#ffffff', '#ff883e'] } },
  EST: { id: 'EST', name: 'Estonya', color: '#5386b8', capital: 'Tallinn', capitalCoord: [24.75, 59.44], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.5, flag: { type: 'h3', colors: ['#0072ce', '#111111', '#ffffff'] } },
  LVA: { id: 'LVA', name: 'Letonya', color: '#8f444f', capital: 'Riga', capitalCoord: [24.11, 56.95], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.47, flag: { type: 'h3w', colors: ['#9e3039', '#ffffff', '#9e3039'], weights: [2, 1, 2] } },
  LTU: { id: 'LTU', name: 'Litvanya', color: '#73944c', capital: 'Vilnius', capitalCoord: [25.28, 54.69], government: 'Cumhuriyet', aggression: 0.42, startTech: 0.47, flag: { type: 'h3', colors: ['#fdb913', '#006a44', '#c1272d'] } },
  BLR: { id: 'BLR', name: 'Belarus', color: '#5f8a65', capital: 'Minsk', capitalCoord: [27.56, 53.9], government: 'Cumhuriyet', aggression: 0.48, startTech: 0.43, flag: { type: 'h2w', colors: ['#c8313e', '#4aa657'], weights: [2, 1] } },
  MDA: { id: 'MDA', name: 'Moldova', color: '#b89448', capital: 'Kişinev', capitalCoord: [28.86, 47.01], government: 'Cumhuriyet', aggression: 0.36, startTech: 0.4, flag: { type: 'v3', colors: ['#0046ae', '#ffd200', '#cc092f'] } },
  GEO: { id: 'GEO', name: 'Gürcistan', color: '#bf6565', capital: 'Tiflis', capitalCoord: [44.8, 41.72], government: 'Cumhuriyet', aggression: 0.45, startTech: 0.42, flag: { type: 'cross', bg: '#ffffff', cross: '#ff0000' } },
  ARM: { id: 'ARM', name: 'Ermenistan', color: '#ba7a43', capital: 'Erivan', capitalCoord: [44.51, 40.18], government: 'Cumhuriyet', aggression: 0.48, startTech: 0.42, flag: { type: 'h3', colors: ['#d90012', '#0033a0', '#f2a800'] } },
  AZE: { id: 'AZE', name: 'Azerbaycan', color: '#3494a6', capital: 'Bakü', capitalCoord: [49.87, 40.41], government: 'Cumhuriyet', aggression: 0.56, startTech: 0.45, flag: { type: 'h3', colors: ['#00b5e2', '#ef3340', '#509e2f'] } },
  CYP: { id: 'CYP', name: 'Kıbrıs', color: '#c98e53', capital: 'Lefkoşa', capitalCoord: [33.38, 35.19], government: 'Cumhuriyet', aggression: 0.35, startTech: 0.46, flag: { type: 'centerDot', bg: '#ffffff', fg: '#d57800' } },

  // ==================== ORTA DOĞU & ORTA ASYA ====================
  IRN: { id: 'IRN', name: 'İran', color: '#2d8a72', capital: 'Tahran', capitalCoord: [51.39, 35.69], government: 'Cumhuriyet', aggression: 0.65, startTech: 0.44, flag: { type: 'h3', colors: ['#239f40', '#ffffff', '#da0000'] } },
  IRQ: { id: 'IRQ', name: 'Irak', color: '#6e8048', capital: 'Bağdat', capitalCoord: [44.37, 33.31], government: 'Cumhuriyet', aggression: 0.56, startTech: 0.4, flag: { type: 'h3', colors: ['#ce1126', '#ffffff', '#111111'] } },
  SYR: { id: 'SYR', name: 'Suriye', color: '#bd9046', capital: 'Şam', capitalCoord: [36.29, 33.51], government: 'Cumhuriyet', aggression: 0.52, startTech: 0.38, flag: { type: 'h3', colors: ['#007a3d', '#ffffff', '#111111'] } },
  JOR: { id: 'JOR', name: 'Ürdün', color: '#8f7d58', capital: 'Amman', capitalCoord: [35.93, 31.95], government: 'Krallık', aggression: 0.42, startTech: 0.42, flag: { type: 'chevron3', colors: ['#111111', '#ffffff', '#007a3d'], tri: '#ce1126' } },
  ISR: { id: 'ISR', name: 'İsrail', color: '#4e85c4', capital: 'Kudüs', capitalCoord: [35.21, 31.77], government: 'Cumhuriyet', aggression: 0.64, startTech: 0.54, flag: { type: 'israel' } },
  PSE: { id: 'PSE', name: 'Filistin', color: '#5a8f63', capital: 'Ramallah', capitalCoord: [35.2, 31.9], government: 'Cumhuriyet', aggression: 0.45, startTech: 0.39, flag: { type: 'chevron3', colors: ['#111111', '#ffffff', '#007a3d'], tri: '#ce1126' } },
  LBN: { id: 'LBN', name: 'Lübnan', color: '#9e5c63', capital: 'Beyrut', capitalCoord: [35.5, 33.89], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.41, flag: { type: 'h3w', colors: ['#ee161f', '#ffffff', '#ee161f'], weights: [1, 2, 1] } },
  SAU: { id: 'SAU', name: 'Suudi Arabistan', color: '#287a4a', capital: 'Riyad', capitalCoord: [46.68, 24.71], government: 'Krallık', aggression: 0.56, startTech: 0.46, flag: { type: 'centerDot', bg: '#006c35', fg: '#ffffff' } },
  KWT: { id: 'KWT', name: 'Kuveyt', color: '#4f9c7c', capital: 'Kuveyt', capitalCoord: [47.98, 29.38], government: 'Emirlik', aggression: 0.36, startTech: 0.48, flag: { type: 'chevron3', colors: ['#007a3d', '#ffffff', '#ce1126'], tri: '#111111' } },
  YEM: { id: 'YEM', name: 'Yemen', color: '#9c5d46', capital: 'Sana', capitalCoord: [44.21, 15.37], government: 'Cumhuriyet', aggression: 0.48, startTech: 0.34, flag: { type: 'h3', colors: ['#ce1126', '#ffffff', '#111111'] } },
  OMN: { id: 'OMN', name: 'Umman', color: '#b56e52', capital: 'Maskat', capitalCoord: [58.59, 23.61], government: 'Sultanlık', aggression: 0.35, startTech: 0.45, flag: { type: 'h3', colors: ['#ffffff', '#db161b', '#008000'] } },
  ARE: { id: 'ARE', name: 'B.A.E.', color: '#589c78', capital: 'Abu Dabi', capitalCoord: [54.37, 24.45], government: 'Federasyon', aggression: 0.44, startTech: 0.52, flag: { type: 'v2dot', colors: ['#ff0000', '#00732f'], split: 0.28, dot: '#ffffff' } },
  QAT: { id: 'QAT', name: 'Katar', color: '#8a344c', capital: 'Doha', capitalCoord: [51.53, 25.29], government: 'Emirlik', aggression: 0.38, startTech: 0.52, flag: { type: 'v2dot', colors: ['#ffffff', '#8d1b3d'], split: 0.32, dot: '#8d1b3d' } },
  KAZ: { id: 'KAZ', name: 'Kazakistan', color: '#469cb8', capital: 'Astana', capitalCoord: [71.43, 51.16], government: 'Cumhuriyet', aggression: 0.48, startTech: 0.45, flag: { type: 'centerDot', bg: '#00afca', fg: '#fec50c' } },
  UZB: { id: 'UZB', name: 'Özbekistan', color: '#4e8ca8', capital: 'Taşkent', capitalCoord: [69.24, 41.3], government: 'Cumhuriyet', aggression: 0.5, startTech: 0.42, flag: { type: 'h3', colors: ['#1eb53a', '#ffffff', '#0099b5'] } },
  TKM: { id: 'TKM', name: 'Türkmenistan', color: '#3f8a69', capital: 'Aşkabat', capitalCoord: [58.38, 37.96], government: 'Cumhuriyet', aggression: 0.4, startTech: 0.4, flag: { type: 'centerDot', bg: '#00843d', fg: '#ffffff' } },
  KGZ: { id: 'KGZ', name: 'Kırgızistan', color: '#ba5643', capital: 'Bişkek', capitalCoord: [74.57, 42.87], government: 'Cumhuriyet', aggression: 0.44, startTech: 0.4, flag: { type: 'centerDot', bg: '#e8112d', fg: '#ffef00' } },
  TJK: { id: 'TJK', name: 'Tacikistan', color: '#7a9e63', capital: 'Duşanbe', capitalCoord: [68.78, 38.56], government: 'Cumhuriyet', aggression: 0.42, startTech: 0.38, flag: { type: 'h3w', colors: ['#cc0000', '#ffffff', '#006600'], weights: [1, 1.6, 1] } },
  AFG: { id: 'AFG', name: 'Afganistan', color: '#6b6457', capital: 'Kabil', capitalCoord: [69.18, 34.53], government: 'Emirlik', aggression: 0.55, startTech: 0.34, flag: { type: 'v3', colors: ['#111111', '#bf0000', '#009900'] } },

  // ==================== GÜNEY, DOĞU & GÜNEYDOĞU ASYA ====================
  CHN: { id: 'CHN', name: 'Çin', color: '#c43b3b', capital: 'Pekin', capitalCoord: [116.4, 39.9], government: 'Halk Cumhuriyeti', aggression: 0.66, startTech: 0.53, flag: { type: 'cantonStar', bg: '#de2910', fg: '#ffde00' } },
  IND: { id: 'IND', name: 'Hindistan', color: '#d9843b', capital: 'Yeni Delhi', capitalCoord: [77.21, 28.61], government: 'Federal Cumhuriyet', aggression: 0.6, startTech: 0.48, flag: { type: 'h3', colors: ['#ff9933', '#ffffff', '#138808'] } },
  PAK: { id: 'PAK', name: 'Pakistan', color: '#2f824e', capital: 'İslamabad', capitalCoord: [73.05, 33.68], government: 'Cumhuriyet', aggression: 0.6, startTech: 0.43, flag: { type: 'v2dot', colors: ['#ffffff', '#01411c'], split: 0.25, dot: '#ffffff' } },
  BGD: { id: 'BGD', name: 'Bangladeş', color: '#2b7a5e', capital: 'Dakka', capitalCoord: [90.41, 23.81], government: 'Cumhuriyet', aggression: 0.44, startTech: 0.4, flag: { type: 'centerDot', bg: '#006a4e', fg: '#f42a41' } },
  LKA: { id: 'LKA', name: 'Sri Lanka', color: '#a85a3b', capital: 'Kolombo', capitalCoord: [79.86, 6.93], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.42, flag: { type: 'borderDot', bg: '#8d153a', border: '#ffbe29', fg: '#ffbe29' } },
  NPL: { id: 'NPL', name: 'Nepal', color: '#9e4762', capital: 'Katmandu', capitalCoord: [85.32, 27.72], government: 'Cumhuriyet', aggression: 0.35, startTech: 0.37, flag: { type: 'centerDot', bg: '#dc143c', fg: '#ffffff' } },
  BTN: { id: 'BTN', name: 'Bhutan', color: '#d48d3b', capital: 'Thimphu', capitalCoord: [89.64, 27.47], government: 'Krallık', aggression: 0.25, startTech: 0.38, flag: { type: 'h2', colors: ['#ffcc33', '#ff4e12'] } },
  MNG: { id: 'MNG', name: 'Moğolistan', color: '#537cb5', capital: 'Ulan Batur', capitalCoord: [106.91, 47.92], government: 'Cumhuriyet', aggression: 0.42, startTech: 0.4, flag: { type: 'v3', colors: ['#da2032', '#0066b3', '#da2032'] } },
  JPN: { id: 'JPN', name: 'Japonya', color: '#d4506a', capital: 'Tokyo', capitalCoord: [139.69, 35.69], government: 'İmparatorluk', aggression: 0.56, startTech: 0.57, flag: { type: 'centerDot', bg: '#ffffff', fg: '#bc002d' } },
  KOR: { id: 'KOR', name: 'Güney Kore', color: '#4576c4', capital: 'Seul', capitalCoord: [126.98, 37.57], government: 'Cumhuriyet', aggression: 0.54, startTech: 0.56, flag: { type: 'centerDot', bg: '#ffffff', fg: '#cd2e3a' } },
  PRK: { id: 'PRK', name: 'Kuzey Kore', color: '#8f323a', capital: 'Pyongyang', capitalCoord: [125.76, 39.04], government: 'Halk Cumhuriyeti', aggression: 0.68, startTech: 0.42, flag: { type: 'h3w', colors: ['#024fa2', '#ed1c27', '#024fa2'], weights: [1, 2.5, 1] } },
  TWN: { id: 'TWN', name: 'Tayvan', color: '#408ec4', capital: 'Taipei', capitalCoord: [121.56, 25.03], government: 'Cumhuriyet', aggression: 0.46, startTech: 0.55, flag: { type: 'cantonStar', bg: '#fe0000', fg: '#000095' } },
  VNM: { id: 'VNM', name: 'Vietnam', color: '#bf4b3b', capital: 'Hanoi', capitalCoord: [105.85, 21.03], government: 'Cumhuriyet', aggression: 0.56, startTech: 0.44, flag: { type: 'centerDot', bg: '#da251d', fg: '#ffff00' } },
  THA: { id: 'THA', name: 'Tayland', color: '#5373b8', capital: 'Bangkok', capitalCoord: [100.5, 13.76], government: 'Krallık', aggression: 0.5, startTech: 0.45, flag: { type: 'h3w', colors: ['#a51931', '#2d2a4a', '#a51931'], weights: [1, 1.5, 1] } },
  MMR: { id: 'MMR', name: 'Myanmar', color: '#789c48', capital: 'Nepido', capitalCoord: [96.13, 19.76], government: 'Cumhuriyet', aggression: 0.5, startTech: 0.37, flag: { type: 'h3', colors: ['#fecb00', '#34b233', '#ea2839'] } },
  LAO: { id: 'LAO', name: 'Laos', color: '#7c5a99', capital: 'Vientiane', capitalCoord: [102.63, 17.97], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.37, flag: { type: 'h3w', colors: ['#ce1126', '#002868', '#ce1126'], weights: [1, 2, 1] } },
  KHM: { id: 'KHM', name: 'Kamboçya', color: '#4f7a9e', capital: 'Phnom Penh', capitalCoord: [104.92, 11.56], government: 'Krallık', aggression: 0.42, startTech: 0.38, flag: { type: 'h3w', colors: ['#032ea1', '#e00025', '#032ea1'], weights: [1, 2, 1] } },
  MYS: { id: 'MYS', name: 'Malezya', color: '#c49635', capital: 'Kuala Lumpur', capitalCoord: [101.69, 3.14], government: 'Federasyon', aggression: 0.48, startTech: 0.47, flag: { type: 'cantonStar', bg: '#cc0001', fg: '#010066' } },
  IDN: { id: 'IDN', name: 'Endonezya', color: '#bf4b5a', capital: 'Cakarta', capitalCoord: [106.85, -6.21], government: 'Cumhuriyet', aggression: 0.55, startTech: 0.45, flag: { type: 'h2', colors: ['#ff0000', '#ffffff'] } },
  PHL: { id: 'PHL', name: 'Filipinler', color: '#4583bd', capital: 'Manila', capitalCoord: [120.98, 14.6], government: 'Cumhuriyet', aggression: 0.48, startTech: 0.43, flag: { type: 'chevron', top: '#0038a8', bottom: '#ce1126', tri: '#ffffff' } },
  TLS: { id: 'TLS', name: 'Doğu Timor', color: '#9e533e', capital: 'Dili', capitalCoord: [125.57, -8.56], government: 'Cumhuriyet', aggression: 0.35, startTech: 0.36, flag: { type: 'chevron', top: '#dc241f', bottom: '#dc241f', tri: '#111111' } },
  BRN: { id: 'BRN', name: 'Brunei', color: '#c4a83b', capital: 'Bandar Seri Begavan', capitalCoord: [114.94, 4.9], government: 'Sultanlık', aggression: 0.32, startTech: 0.48, flag: { type: 'h3', colors: ['#f7e017', '#ffffff', '#111111'] } },

  // ==================== AFRİKA ====================
  EGY: { id: 'EGY', name: 'Mısır', color: '#c99f44', capital: 'Kahire', capitalCoord: [31.24, 30.04], government: 'Cumhuriyet', aggression: 0.58, startTech: 0.44, flag: { type: 'h3', colors: ['#ce1126', '#ffffff', '#111111'] } },
  LBY: { id: 'LBY', name: 'Libya', color: '#73915a', capital: 'Trablus', capitalCoord: [13.19, 32.89], government: 'Cumhuriyet', aggression: 0.46, startTech: 0.39, flag: { type: 'h3w', colors: ['#e70013', '#111111', '#239e46'], weights: [1, 2, 1] } },
  TUN: { id: 'TUN', name: 'Tunus', color: '#b84b4b', capital: 'Tunus', capitalCoord: [10.18, 36.81], government: 'Cumhuriyet', aggression: 0.4, startTech: 0.42, flag: { type: 'crescent', bg: '#e70013', fg: '#ffffff' } },
  DZA: { id: 'DZA', name: 'Cezayir', color: '#3c8a5e', capital: 'Cezayir', capitalCoord: [3.06, 36.75], government: 'Cumhuriyet', aggression: 0.52, startTech: 0.42, flag: { type: 'v2dot', colors: ['#006233', '#ffffff'], split: 0.5, dot: '#d21034' } },
  MAR: { id: 'MAR', name: 'Fas', color: '#ad493d', capital: 'Rabat', capitalCoord: [-6.84, 34.02], government: 'Krallık', aggression: 0.5, startTech: 0.42, flag: { type: 'centerDot', bg: '#c1272d', fg: '#006233' } },
  MRT: { id: 'MRT', name: 'Moritanya', color: '#4d8a68', capital: 'Nuakşot', capitalCoord: [-15.98, 18.09], government: 'Cumhuriyet', aggression: 0.4, startTech: 0.36, flag: { type: 'crescent', bg: '#006233', fg: '#ffc400' } },
  MLI: { id: 'MLI', name: 'Mali', color: '#b59445', capital: 'Bamako', capitalCoord: [-8.0, 12.64], government: 'Cumhuriyet', aggression: 0.46, startTech: 0.35, flag: { type: 'v3', colors: ['#14b53a', '#fcd116', '#ce1126'] } },
  NER: { id: 'NER', name: 'Nijer', color: '#c47b3d', capital: 'Niamey', capitalCoord: [2.11, 13.51], government: 'Cumhuriyet', aggression: 0.44, startTech: 0.35, flag: { type: 'h3', colors: ['#e05206', '#ffffff', '#0db02b'] } },
  TCD: { id: 'TCD', name: 'Çad', color: '#9e8245', capital: 'Encemine', capitalCoord: [15.05, 12.13], government: 'Cumhuriyet', aggression: 0.48, startTech: 0.35, flag: { type: 'v3', colors: ['#002664', '#fecb00', '#c60c30'] } },
  SDN: { id: 'SDN', name: 'Sudan', color: '#8f6c48', capital: 'Hartum', capitalCoord: [32.56, 15.5], government: 'Cumhuriyet', aggression: 0.52, startTech: 0.36, flag: { type: 'chevron3', colors: ['#d21034', '#ffffff', '#111111'], tri: '#007229' } },
  SDS: { id: 'SDS', name: 'Güney Sudan', color: '#58785a', capital: 'Cuba', capitalCoord: [31.58, 4.85], government: 'Cumhuriyet', aggression: 0.46, startTech: 0.34, flag: { type: 'chevron3', colors: ['#111111', '#da121a', '#078930'], tri: '#0f47af' } },
  ERI: { id: 'ERI', name: 'Eritre', color: '#a85a4d', capital: 'Asmara', capitalCoord: [38.93, 15.33], government: 'Cumhuriyet', aggression: 0.5, startTech: 0.35, flag: { type: 'chevron', top: '#12ad2b', bottom: '#4189dd', tri: '#ea0437' } },
  DJI: { id: 'DJI', name: 'Cibuti', color: '#589cb5', capital: 'Cibuti', capitalCoord: [43.15, 11.59], government: 'Cumhuriyet', aggression: 0.36, startTech: 0.37, flag: { type: 'chevron', top: '#6ab2e7', bottom: '#12ad2b', tri: '#ffffff' } },
  ETH: { id: 'ETH', name: 'Etiyopya', color: '#458a58', capital: 'Addis Ababa', capitalCoord: [38.76, 9.03], government: 'Federal Cumhuriyet', aggression: 0.58, startTech: 0.39, flag: { type: 'h3', colors: ['#078930', '#fcdd09', '#da121a'] } },
  SOM: { id: 'SOM', name: 'Somali', color: '#4b8ac4', capital: 'Mogadişu', capitalCoord: [45.32, 2.05], government: 'Federal Cumhuriyet', aggression: 0.48, startTech: 0.34, flag: { type: 'centerDot', bg: '#4189dd', fg: '#ffffff' } },
  SEN: { id: 'SEN', name: 'Senegal', color: '#5a944d', capital: 'Dakar', capitalCoord: [-17.45, 14.72], government: 'Cumhuriyet', aggression: 0.42, startTech: 0.39, flag: { type: 'v3', colors: ['#00853f', '#fdef42', '#e31b23'] } },
  GMB: { id: 'GMB', name: 'Gambiya', color: '#7a5c9e', capital: 'Banjul', capitalCoord: [-16.58, 13.45], government: 'Cumhuriyet', aggression: 0.34, startTech: 0.36, flag: { type: 'h3', colors: ['#ce1126', '#0c1c8c', '#3a7728'] } },
  GNB: { id: 'GNB', name: 'Gine-Bissau', color: '#9e6845', capital: 'Bissau', capitalCoord: [-15.6, 11.86], government: 'Cumhuriyet', aggression: 0.36, startTech: 0.35, flag: { type: 'v2dot', colors: ['#ce1126', '#fcd116'], split: 0.35, dot: '#111111' } },
  GIN: { id: 'GIN', name: 'Gine', color: '#ba6343', capital: 'Konakri', capitalCoord: [-13.71, 9.51], government: 'Cumhuriyet', aggression: 0.42, startTech: 0.36, flag: { type: 'v3', colors: ['#ce1126', '#fcd116', '#009460'] } },
  SLE: { id: 'SLE', name: 'Sierra Leone', color: '#4f9978', capital: 'Freetown', capitalCoord: [-13.23, 8.48], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.36, flag: { type: 'h3', colors: ['#1eb53a', '#ffffff', '#0072c6'] } },
  LBR: { id: 'LBR', name: 'Liberya', color: '#5c78b5', capital: 'Monrovia', capitalCoord: [-10.8, 6.3], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.36, flag: { type: 'cantonStar', bg: '#bf0a30', fg: '#002868' } },
  CIV: { id: 'CIV', name: 'Fildişi Sahili', color: '#cf7c38', capital: 'Yamoussoukro', capitalCoord: [-5.28, 6.82], government: 'Cumhuriyet', aggression: 0.46, startTech: 0.4, flag: { type: 'v3', colors: ['#f77f00', '#ffffff', '#009e60'] } },
  BFA: { id: 'BFA', name: 'Burkina Faso', color: '#8f5a48', capital: 'Ouagadougou', capitalCoord: [-1.52, 12.37], government: 'Cumhuriyet', aggression: 0.45, startTech: 0.36, flag: { type: 'h2', colors: ['#ef2b2d', '#009e49'] } },
  GHA: { id: 'GHA', name: 'Gana', color: '#c49e38', capital: 'Akra', capitalCoord: [-0.19, 5.6], government: 'Cumhuriyet', aggression: 0.46, startTech: 0.41, flag: { type: 'h3', colors: ['#ce1126', '#fcd116', '#006b3f'] } },
  TGO: { id: 'TGO', name: 'Togo', color: '#6b9445', capital: 'Lomé', capitalCoord: [1.22, 6.14], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.37, flag: { type: 'h3', colors: ['#006a4e', '#ffce00', '#006a4e'] } },
  BEN: { id: 'BEN', name: 'Benin', color: '#569c65', capital: 'Porto-Novo', capitalCoord: [2.6, 6.5], government: 'Cumhuriyet', aggression: 0.4, startTech: 0.37, flag: { type: 'v2dot', colors: ['#008751', '#fcd116'], split: 0.4, dot: '#e8112d' } },
  NGA: { id: 'NGA', name: 'Nijerya', color: '#2b8a52', capital: 'Abuja', capitalCoord: [7.49, 9.08], government: 'Federal Cumhuriyet', aggression: 0.58, startTech: 0.42, flag: { type: 'v3', colors: ['#008751', '#ffffff', '#008751'] } },
  CMR: { id: 'CMR', name: 'Kamerun', color: '#588c4b', capital: 'Yaoundé', capitalCoord: [11.52, 3.85], government: 'Cumhuriyet', aggression: 0.46, startTech: 0.38, flag: { type: 'v3', colors: ['#007a5e', '#ce1126', '#fcd116'] } },
  CAF: { id: 'CAF', name: 'Orta Afrika', color: '#786894', capital: 'Bangui', capitalCoord: [18.56, 4.39], government: 'Cumhuriyet', aggression: 0.42, startTech: 0.34, flag: { type: 'h3', colors: ['#003082', '#ffffff', '#289728'] } },
  GNQ: { id: 'GNQ', name: 'Ekvator Ginesi', color: '#4b9485', capital: 'Malabo', capitalCoord: [8.78, 3.75], government: 'Cumhuriyet', aggression: 0.36, startTech: 0.39, flag: { type: 'chevron3', colors: ['#3e9a00', '#ffffff', '#e32118'], tri: '#0073ce' } },
  GAB: { id: 'GAB', name: 'Gabon', color: '#458ca3', capital: 'Libreville', capitalCoord: [9.45, 0.39], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.41, flag: { type: 'h3', colors: ['#009e60', '#fcd116', '#3a75c4'] } },
  COG: { id: 'COG', name: 'Kongo Cumh.', color: '#6b9448', capital: 'Brazzaville', capitalCoord: [15.28, -4.27], government: 'Cumhuriyet', aggression: 0.42, startTech: 0.38, flag: { type: 'h2', colors: ['#009543', '#dc241f'] } },
  COD: { id: 'COD', name: 'Kongo DC', color: '#3b7bb5', capital: 'Kinşasa', capitalCoord: [15.32, -4.32], government: 'Cumhuriyet', aggression: 0.52, startTech: 0.37, flag: { type: 'centerDot', bg: '#007fff', fg: '#f7d618' } },
  UGA: { id: 'UGA', name: 'Uganda', color: '#b87638', capital: 'Kampala', capitalCoord: [32.58, 0.35], government: 'Cumhuriyet', aggression: 0.48, startTech: 0.38, flag: { type: 'h3', colors: ['#111111', '#fcdc04', '#d90000'] } },
  RWA: { id: 'RWA', name: 'Ruanda', color: '#458eb5', capital: 'Kigali', capitalCoord: [30.06, -1.94], government: 'Cumhuriyet', aggression: 0.46, startTech: 0.4, flag: { type: 'h3w', colors: ['#00a1de', '#fad201', '#20603d'], weights: [2, 1, 1] } },
  BDI: { id: 'BDI', name: 'Burundi', color: '#a85358', capital: 'Gitega', capitalCoord: [29.93, -3.43], government: 'Cumhuriyet', aggression: 0.4, startTech: 0.35, flag: { type: 'cross', bg: '#1eb53a', cross: '#ffffff' } },
  KEN: { id: 'KEN', name: 'Kenya', color: '#9c4545', capital: 'Nairobi', capitalCoord: [36.82, -1.29], government: 'Cumhuriyet', aggression: 0.5, startTech: 0.41, flag: { type: 'h3', colors: ['#111111', '#bb0000', '#006600'] } },
  TZA: { id: 'TZA', name: 'Tanzanya', color: '#3c9178', capital: 'Dodoma', capitalCoord: [35.75, -6.16], government: 'Cumhuriyet', aggression: 0.48, startTech: 0.39, flag: { type: 'h2', colors: ['#1eb53a', '#00a3dd'] } },
  AGO: { id: 'AGO', name: 'Angola', color: '#a84245', capital: 'Luanda', capitalCoord: [13.23, -8.84], government: 'Cumhuriyet', aggression: 0.5, startTech: 0.4, flag: { type: 'h2', colors: ['#cc092f', '#111111'] } },
  ZMB: { id: 'ZMB', name: 'Zambiya', color: '#458a4b', capital: 'Lusaka', capitalCoord: [28.28, -15.42], government: 'Cumhuriyet', aggression: 0.42, startTech: 0.38, flag: { type: 'centerDot', bg: '#198a00', fg: '#ef7d00' } },
  MWI: { id: 'MWI', name: 'Malavi', color: '#785a48', capital: 'Lilongwe', capitalCoord: [33.79, -13.97], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.36, flag: { type: 'h3', colors: ['#111111', '#ce1126', '#339e35'] } },
  MOZ: { id: 'MOZ', name: 'Mozambik', color: '#4f8c72', capital: 'Maputo', capitalCoord: [32.57, -25.97], government: 'Cumhuriyet', aggression: 0.44, startTech: 0.37, flag: { type: 'chevron3', colors: ['#007168', '#111111', '#fce100'], tri: '#d21034' } },
  ZWE: { id: 'ZWE', name: 'Zimbabve', color: '#9c8640', capital: 'Harare', capitalCoord: [31.05, -17.83], government: 'Cumhuriyet', aggression: 0.46, startTech: 0.38, flag: { type: 'h3', colors: ['#319208', '#ffd200', '#de2010'] } },
  NAM: { id: 'NAM', name: 'Namibya', color: '#5878a8', capital: 'Windhoek', capitalCoord: [17.08, -22.56], government: 'Cumhuriyet', aggression: 0.38, startTech: 0.41, flag: { type: 'h2', colors: ['#003580', '#009543'] } },
  BWA: { id: 'BWA', name: 'Botsvana', color: '#6ba8c9', capital: 'Gaborone', capitalCoord: [25.92, -24.63], government: 'Cumhuriyet', aggression: 0.36, startTech: 0.43, flag: { type: 'h3w', colors: ['#75aadb', '#111111', '#75aadb'], weights: [2, 1, 2] } },
  ZAF: { id: 'ZAF', name: 'Güney Afrika', color: '#458a6b', capital: 'Pretoria', capitalCoord: [28.19, -25.75], government: 'Cumhuriyet', aggression: 0.55, startTech: 0.47, flag: { type: 'chevron3', colors: ['#e03c31', '#007749', '#001489'], tri: '#111111' } },
  LSO: { id: 'LSO', name: 'Lesotho', color: '#5278b8', capital: 'Maseru', capitalCoord: [27.48, -29.31], government: 'Krallık', aggression: 0.3, startTech: 0.37, flag: { type: 'h3', colors: ['#00209f', '#ffffff', '#009543'] } },
  SWZ: { id: 'SWZ', name: 'Esvatini', color: '#8f5878', capital: 'Mbabane', capitalCoord: [31.13, -26.31], government: 'Krallık', aggression: 0.3, startTech: 0.38, flag: { type: 'h3w', colors: ['#3e5eb9', '#b10c0c', '#3e5eb9'], weights: [1, 2, 1] } },
  MDG: { id: 'MDG', name: 'Madagaskar', color: '#bd6552', capital: 'Antananarivo', capitalCoord: [47.52, -18.88], government: 'Cumhuriyet', aggression: 0.42, startTech: 0.37, flag: { type: 'v2dot', colors: ['#ffffff', '#fc3d32'], split: 0.33, dot: '#007e3a' } },

  // ==================== OKYANUSYA ====================
  AUS: { id: 'AUS', name: 'Avustralya', color: '#c48638', capital: 'Canberra', capitalCoord: [149.13, -35.28], government: 'Federal Monarşi', aggression: 0.5, startTech: 0.54, flag: { type: 'cantonStar', bg: '#00008b', fg: '#ffffff' } },
  NZL: { id: 'NZL', name: 'Yeni Zelanda', color: '#3b739c', capital: 'Wellington', capitalCoord: [174.78, -41.29], government: 'Parlamenter Monarşi', aggression: 0.42, startTech: 0.53, flag: { type: 'cantonStar', bg: '#00247d', fg: '#cc142b' } },
  PNG: { id: 'PNG', name: 'Papua Yeni Gine', color: '#785a42', capital: 'Port Moresby', capitalCoord: [147.18, -9.44], government: 'Parlamenter Monarşi', aggression: 0.4, startTech: 0.37, flag: { type: 'h2', colors: ['#ce1126', '#111111'] } },
};

export const SCENARIOS = [
  {
    id: 'modern_2026',
    name: 'Eski Dünya & Okyanusya (2026)',
    startYear: 2026,
    startMonth: 1,
    monthsPerTurn: 1,
    description: 'Avrupa, Asya, Afrika ve Okyanusya kıtalarının gerçek resmi idari haritası. İstediğiniz devleti seçip kıtalararası imparatorluk kurun.',
    defaultNation: 'TUR',
  },
  {
    id: 'grand_rivalry',
    name: 'Küresel Rekabet (1936)',
    startYear: 1936,
    startMonth: 1,
    monthsPerTurn: 1,
    description: 'Daha büyük başlangıç orduları, yüksek gerilim ve hızlı fetih temposu. Kıtalar boyunca agresif yapay zeka rekabeti.',
    defaultNation: 'TUR',
    armyMultiplier: 1.75,
    treasuryMultiplier: 1.5,
    aggressionBoost: 0.16,
  },
];

export function getNationTemplate(iso) {
  if (NATIONS_DB[iso]) return NATIONS_DB[iso];
  let hash = 0;
  for (let i = 0; i < iso.length; i++) hash = (hash * 31 + iso.charCodeAt(i)) | 0;
  const hue = Math.abs(hash) % 360;
  return {
    id: iso,
    name: iso,
    color: `hsl(${hue}, 46%, 45%)`,
    capital: iso,
    capitalCoord: [0, 0],
    government: 'Cumhuriyet',
    aggression: 0.45,
    startTech: 0.4,
    flag: { type: 'h3', colors: [`hsl(${hue},55%,40%)`, '#ffffff', `hsl(${(hue + 140) % 360},55%,38%)`] },
  };
}

export function renderFlagSvg(nationId, width = 48, height = 32) {
  const tpl = getNationTemplate(nationId);
  const f = tpl.flag || { type: 'h3', colors: ['#445566', '#ffffff', '#cc3333'] };
  let inner = '';

  switch (f.type) {
    case 'h2':
      inner = `<rect width="60" height="20" fill="${f.colors[0]}"/><rect y="20" width="60" height="20" fill="${f.colors[1]}"/>`;
      break;
    case 'h2w': {
      const sum = f.weights[0] + f.weights[1];
      const h0 = (40 * f.weights[0]) / sum;
      inner = `<rect width="60" height="${h0}" fill="${f.colors[0]}"/><rect y="${h0}" width="60" height="${40 - h0}" fill="${f.colors[1]}"/>`;
      break;
    }
    case 'h3':
      inner = `<rect width="60" height="13.4" fill="${f.colors[0]}"/><rect y="13.3" width="60" height="13.4" fill="${f.colors[1]}"/><rect y="26.6" width="60" height="13.4" fill="${f.colors[2]}"/>`;
      break;
    case 'h3w': {
      const sum = f.weights[0] + f.weights[1] + f.weights[2];
      const h0 = (40 * f.weights[0]) / sum;
      const h1 = (40 * f.weights[1]) / sum;
      inner = `<rect width="60" height="${h0}" fill="${f.colors[0]}"/><rect y="${h0}" width="60" height="${h1}" fill="${f.colors[1]}"/><rect y="${h0 + h1}" width="60" height="${40 - h0 - h1}" fill="${f.colors[2]}"/>`;
      break;
    }
    case 'v3':
      inner = `<rect width="20.2" height="40" fill="${f.colors[0]}"/><rect x="20" width="20.2" height="40" fill="${f.colors[1]}"/><rect x="40" width="20" height="40" fill="${f.colors[2]}"/>`;
      break;
    case 'v2dot': {
      const x = 60 * f.split;
      inner = `<rect width="${x}" height="40" fill="${f.colors[0]}"/><rect x="${x}" width="${60 - x}" height="40" fill="${f.colors[1]}"/><circle cx="${x}" cy="20" r="6.2" fill="${f.dot}"/>`;
      break;
    }
    case 'cantonStar':
      inner = `<rect width="60" height="40" fill="${f.bg}"/>
        <polygon points="14,6 16.2,12 22.5,12 17.4,15.8 19.3,22 14,18.2 8.7,22 10.6,15.8 5.5,12 11.8,12" fill="${f.fg}"/>`;
      break;
    case 'crescent':
      inner = `<rect width="60" height="40" fill="${f.bg}"/>
        <circle cx="25" cy="20" r="10.5" fill="${f.fg}"/>
        <circle cx="28" cy="20" r="8.4" fill="${f.bg}"/>
        <polygon points="37,20 39.2,17.2 38.4,20.4 41.2,21.8 37.8,21.8 37,25 36.2,21.8 32.8,21.8 35.6,20.4 34.8,17.2" fill="${f.fg}" transform="translate(1,-1) scale(0.98)"/>`;
      break;
    case 'nordic':
      inner = `<rect width="60" height="40" fill="${f.bg}"/><rect x="18" width="8" height="40" fill="${f.cross}"/><rect y="16" width="60" height="8" fill="${f.cross}"/>`;
      break;
    case 'nordic2':
      inner = `<rect width="60" height="40" fill="${f.bg}"/><rect x="16" width="12" height="40" fill="${f.outer}"/><rect y="14" width="60" height="12" fill="${f.outer}"/><rect x="19" width="6" height="40" fill="${f.inner}"/><rect y="17" width="60" height="6" fill="${f.inner}"/>`;
      break;
    case 'cross':
      inner = `<rect width="60" height="40" fill="${f.bg}"/><rect x="26" width="8" height="40" fill="${f.cross}"/><rect y="16" width="60" height="8" fill="${f.cross}"/>`;
      break;
    case 'swiss':
      inner = `<rect width="60" height="40" fill="${f.bg}"/><rect x="25.5" y="8" width="9" height="24" fill="${f.fg}"/><rect x="18" y="15.5" width="24" height="9" fill="${f.fg}"/>`;
      break;
    case 'union':
      inner = `<rect width="60" height="40" fill="#012169"/><path d="M0,0 L60,40 M60,0 L0,40" stroke="#ffffff" stroke-width="7"/><path d="M0,0 L60,40 M60,0 L0,40" stroke="#c8102e" stroke-width="3"/><rect x="24" width="12" height="40" fill="#ffffff"/><rect y="14" width="60" height="12" fill="#ffffff"/><rect x="26.5" width="7" height="40" fill="#c8102e"/><rect y="16.5" width="60" height="7" fill="#c8102e"/>`;
      break;
    case 'greece':
      inner = `<rect width="60" height="40" fill="#0d5eaf"/><rect y="4.4" width="60" height="4.4" fill="#ffffff"/><rect y="13.3" width="60" height="4.4" fill="#ffffff"/><rect y="22.2" width="60" height="4.4" fill="#ffffff"/><rect y="31.1" width="60" height="4.4" fill="#ffffff"/><rect width="24" height="22.2" fill="#0d5eaf"/><rect x="9.5" width="5" height="22.2" fill="#ffffff"/><rect y="8.6" width="24" height="5" fill="#ffffff"/>`;
      break;
    case 'chevron':
      inner = `<rect width="60" height="20" fill="${f.top}"/><rect y="20" width="60" height="20" fill="${f.bottom}"/><polygon points="0,0 28,20 0,40" fill="${f.tri}"/>`;
      break;
    case 'chevron3':
      inner = `<rect width="60" height="13.4" fill="${f.colors[0]}"/><rect y="13.3" width="60" height="13.4" fill="${f.colors[1]}"/><rect y="26.6" width="60" height="13.4" fill="${f.colors[2]}"/><polygon points="0,0 24,20 0,40" fill="${f.tri}"/>`;
      break;
    case 'israel':
      inner = `<rect width="60" height="40" fill="#ffffff"/><rect y="5" width="60" height="5" fill="#0038b8"/><rect y="30" width="60" height="5" fill="#0038b8"/><polygon points="30,13 36,24 24,24" fill="none" stroke="#0038b8" stroke-width="1.8"/><polygon points="30,27 36,16 24,16" fill="none" stroke="#0038b8" stroke-width="1.8"/>`;
      break;
    case 'borderDot':
      inner = `<rect width="60" height="40" fill="${f.bg}" stroke="${f.border}" stroke-width="4"/><circle cx="30" cy="20" r="6" fill="${f.fg}"/>`;
      break;
    case 'centerDot':
    default:
      inner = `<rect width="60" height="40" fill="${f.bg}"/><circle cx="30" cy="20" r="7.5" fill="${f.fg}"/>`;
      break;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 60 40">${inner}</svg>`;
}

const flagImgCache = new Map();
const flagUrlCache = new Map();

export function getFlagDataUrl(nationId) {
  if (flagUrlCache.has(nationId)) return flagUrlCache.get(nationId);
  const svg = renderFlagSvg(nationId, 60, 40);
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  flagUrlCache.set(nationId, url);
  return url;
}

export function getFlagImage(nationId) {
  if (flagImgCache.has(nationId)) return flagImgCache.get(nationId);
  const img = new Image();
  img.src = getFlagDataUrl(nationId);
  flagImgCache.set(nationId, img);
  return img;
}
