// Full Age of History II style HUD: Single-Player, Dynamic On-Demand Multiplayer Lobby/Chat,
// Interactive Tutorial Overlay, Peace Treaties, City Search, and AoH2 Controls.

import { BUILDING_LIST, BUILDINGS, getBuildingCost } from '../data/buildings.js';
import { evaluateConquestDifficulty, getProvinceClimate, getSeasonInfo } from '../data/climates.js';
import { getFlagDataUrl, SCENARIOS } from '../data/nations.js';
import { getTerrain } from '../data/terrains.js';
import {
  areAtWar,
  calculateWarScore,
  evaluatePeaceTreaty,
  formatGameDate,
  getActiveWars,
  getProvinceWarCost,
  getRelationRecord,
} from '../engine/diplomacy.js';
import { computeNationEconomyPreview, getNationStats } from '../engine/gameState.js';
import {
  getAvailableTroops,
  getMaxRecruitable,
  getMoveMpCost,
  getRecruitUnitCost,
  getReservedTroops,
} from '../engine/turnEngine.js';

const TECH_BRANCHES = [
  { id: 'attack', name: 'Askeri Saldırı', icon: '⚔️', desc: 'Tüm saldırı gücü +%6 / seviye' },
  { id: 'defense', name: 'Askeri Savunma', icon: '🛡️', desc: 'Tüm savunma gücü +%6 / seviye' },
  { id: 'tax', name: 'Vergi Yönetimi', icon: '💰', desc: 'Vergi geliri +%8 / seviye' },
  { id: 'economy', name: 'Ekonomi Üretimi', icon: '🏭', desc: 'Üretim geliri +%7 / seviye' },
  { id: 'popGrowth', name: 'Nüfus Artışı', icon: '👥', desc: 'Nüfus büyümesi +%8 / seviye' },
  { id: 'upkeep', name: 'Ordu Lojistiği', icon: '📦', desc: 'Ordu bakım maliyeti -%6 / seviye' },
];

const QUICK_START_NATIONS = [
  'TUR', 'DEU', 'FRA', 'GBR', 'ITA', 'RUS',
  'CHN', 'IND', 'JPN', 'KOR', 'IDN', 'IRN',
  'EGY', 'NGA', 'ZAF', 'AUS',
];

function fmt(n) {
  return Math.round(n || 0).toLocaleString('tr-TR');
}

function fmtCompactPop(n) {
  const v = Math.round(n || 0);
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2).replace('.', ',')} Mr`;
  if (v >= 10_000_000) return `${(v / 1_000_000).toFixed(1).replace('.', ',')} Mn`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2).replace('.', ',')} Mn`;
  return v.toLocaleString('tr-TR');
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class GameHUD {
  constructor(root, controller) {
    this.root = root;
    this.ctrl = controller;

    // Start screen state
    this.startTab = 'single'; // 'single' | 'multi'
    this.mpForm = {
      nickname: `Komutan${Math.floor(10 + Math.random() * 89)}`,
      createCode: '',
      joinCode: '',
      maxPlayers: 32,
      turnSeconds: 60,
      hotJoin: true,
    };

    // Gameplay HUD state
    this.budgetCollapsed = false;
    this.activeDrawer = null; // null | 'diplomacy' | 'cities' | 'tech' | 'rankings' | 'log' | 'chat'
    this.diploTargetId = null;
    this.diploSearch = '';
    this.citySearch = '';
    this.cityFilterOwnOnly = false;

    // Popovers & modes
    this.activePopover = null;
    this.moveSourceId = null;
    this.peaceModal = null;

    // Toasts & Tooltip
    this.toasts = [];
    this.toastSeq = 0;

    this.tooltipEl = document.createElement('div');
    this.tooltipEl.className = 'map-tooltip';
    document.body.appendChild(this.tooltipEl);

    this.toastEl = document.createElement('div');
    this.toastEl.className = 'toast-stack';
    document.body.appendChild(this.toastEl);
  }

  toast(message, kind = 'info') {
    const id = ++this.toastSeq;
    this.toasts.push({ id, message, kind });
    if (this.toasts.length > 4) this.toasts.shift();
    this.renderToasts();
    setTimeout(() => {
      this.toasts = this.toasts.filter((t) => t.id !== id);
      this.renderToasts();
    }, 4200);
  }

  renderToasts() {
    this.toastEl.innerHTML = this.toasts
      .map((t) => `<div class="toast ${t.kind}">${escapeHtml(t.message)}</div>`)
      .join('');
  }

  updateTooltip(state, provId, x, y) {
    if (!state || provId < 0 || !state.provinces[provId]) {
      this.tooltipEl.style.display = 'none';
      return;
    }
    const p = state.provinces[provId];
    const owner = state.nations[p.ownerId];
    const ctrl = state.nations[p.controllerId];
    const terrain = getTerrain(p.terrain);
    const climate = getProvinceClimate(p);
    const claimedBy = this.ctrl.mpRoom?.players?.find((pl) => pl.nationId === p.ownerId);

    const occupiedLine =
      p.controllerId !== p.ownerId
        ? `<div style="color:#ff9b9b;font-weight:700">İşgal Eden: ${escapeHtml(ctrl?.name || p.controllerId)}</div>`
        : '';
    const humanLine = claimedBy
      ? `<div style="color:#7ef0ae;font-weight:700">👤 Oyuncu: ${escapeHtml(claimedBy.nickname)}${claimedBy.online ? '' : ' (🤖 Bot Savunması)'}</div>`
      : '';
    let diffLine = '';
    if ((state.phase === 'planning' || state.phase === 'resolving') && p.controllerId !== state.playerNationId) {
      const diff = evaluateConquestDifficulty(state, state.playerNationId, p);
      diffLine = `<div style="color:${diff.tier.color};font-weight:700">🎯 Fetih Zorluğu: ${diff.tier.label}${diff.totalEnvPenaltyPct > 0 ? ` (İklim/Bölge -%${diff.totalEnvPenaltyPct})` : ''}</div>`;
    }
    const armyLine =
      state.phase === 'planning' || state.phase === 'resolving'
        ? `<div style="color:#ffd980">Ordu: ${fmt(p.army)} • Nüfus: ${fmt(p.population)} • Eko: ${fmt(p.economy)}</div>`
        : `<div style="color:#9aa7bc">${escapeHtml(owner?.name || p.ownerId)} — Seçmek için tıklayın</div>`;

    this.tooltipEl.innerHTML = `
      <div style="font-weight:700;color:#f7d683">${p.isCapital ? '★ ' : ''}${escapeHtml(p.name)} <span style="color:#9aa7bc;font-weight:500">(${escapeHtml(owner?.name || p.ownerId)})</span></div>
      ${humanLine}
      ${occupiedLine}
      <div>${terrain.icon} ${terrain.name} (+%${Math.round(terrain.defenseBonus * 100)}) • ${climate.icon} ${climate.shortName}</div>
      ${diffLine}
      ${armyLine}
    `;
    const pad = 14;
    this.tooltipEl.style.left = `${Math.min(window.innerWidth - 270, x + pad)}px`;
    this.tooltipEl.style.top = `${Math.min(window.innerHeight - 120, y + pad)}px`;
    this.tooltipEl.style.display = 'block';
  }

  enterMoveMode(provId) {
    this.activePopover = null;
    this.moveSourceId = provId;
    this.ctrl.onMoveModeChanged(provId);
    this.render();
  }

  exitMoveMode() {
    this.moveSourceId = null;
    this.ctrl.onMoveModeChanged(null);
    this.render();
  }

  openPeaceModal(targetId) {
    const state = this.ctrl.state;
    if (!areAtWar(state, state.playerNationId, targetId)) {
      this.toast('Bu devletle savaş halinde değilsiniz.', 'error');
      return;
    }
    this.activeDrawer = null;
    this.activePopover = null;
    this.exitMoveMode();
    const ws = calculateWarScore(state, state.playerNationId, targetId);
    const allEnemyProvs = state.provinces.filter((p) => p.ownerId === targetId);
    const occupied = allEnemyProvs
      .filter((p) => p.controllerId === state.playerNationId)
      .sort((a, b) => b.economy - a.economy);
    const demandedIds = new Set();
    let spent = 0;
    for (const p of occupied) {
      const c = getProvinceWarCost(p, state.playerNationId, allEnemyProvs.length);
      if (spent + c <= ws.starsAvailable) {
        demandedIds.add(p.id);
        spent += c;
      }
    }
    this.peaceModal = { targetId, demandedIds, warReparations: false };
    this.ctrl.onPeaceModeChanged({ targetNationId: targetId, demandedSet: demandedIds });
    this.render();
  }

  closePeaceModal() {
    this.peaceModal = null;
    this.ctrl.onPeaceModeChanged(null);
    this.render();
  }

  togglePeaceDemand(provId) {
    if (!this.peaceModal) return;
    const p = this.ctrl.state.provinces[provId];
    if (!p || p.ownerId !== this.peaceModal.targetId) return;
    if (this.peaceModal.demandedIds.has(provId)) this.peaceModal.demandedIds.delete(provId);
    else this.peaceModal.demandedIds.add(provId);
    this.render();
  }

  handleMapProvinceClick(provId) {
    const state = this.ctrl.state;
    const prov = state.provinces[provId];
    if (!prov) return;

    if (state.phase === 'select' || state.phase === 'mp_lobby') {
      this.ctrl.selectStartingNation(prov.ownerId);
      return;
    }

    if (this.peaceModal && prov.ownerId === this.peaceModal.targetId) {
      this.togglePeaceDemand(provId);
      return;
    }

    if (this.moveSourceId !== null) {
      if (provId === this.moveSourceId) {
        this.exitMoveMode();
        return;
      }
      const from = state.provinces[this.moveSourceId];
      if (!from.allNeighbors.includes(provId)) {
        this.toast('Sadece parlak işaretli komşu eyaletlere hareket edebilirsiniz.', 'error');
        return;
      }
      const avail = getAvailableTroops(state, this.moveSourceId);
      if (avail <= 0) {
        this.toast('Bu eyalette hareket ettirilecek asker kalmadı.', 'error');
        this.exitMoveMode();
        return;
      }
      const needsWar = prov.controllerId !== state.playerNationId && !areAtWar(state, state.playerNationId, prov.controllerId);
      this.activePopover = {
        type: 'move',
        fromId: this.moveSourceId,
        toId: provId,
        count: Math.max(1, Math.round(avail * 0.75)),
        needsWar,
      };
      this.moveSourceId = null;
      this.ctrl.onMoveModeChanged(null);
      this.render();
      return;
    }

    state.selectedProvinceId = provId;
    this.activePopover = null;
    if (this.activeDrawer === 'diplomacy' && prov.ownerId !== state.playerNationId) {
      this.diploTargetId = prov.ownerId;
    }
    this.ctrl.tutorial.notifyAction('select_province');
    this.render();
  }

  render() {
    const state = this.ctrl.state;
    if (!state) return;

    if (state.phase === 'select') {
      this.root.innerHTML = this.renderStartScreen(state);
      this.bindStartEvents();
      return;
    }

    if (state.phase === 'mp_lobby') {
      this.root.innerHTML = this.renderMultiplayerLobby(state);
      this.bindLobbyEvents();
      return;
    }

    const nation = state.nations[state.playerNationId];
    const fin = computeNationEconomyPreview(state, nation.id);
    const activeWars = getActiveWars(state, nation.id);

    this.root.innerHTML = `
      ${this.renderTopBar(state, nation, fin, activeWars)}
      ${this.renderBudgetPanel(state, nation, fin)}
      ${this.renderTopRightStack(state, nation)}
      ${this.moveSourceId !== null ? this.renderMoveModeBanner(state) : ''}
      ${this.ctrl.autoConquestActive ? this.renderAutoConquestBanner(state, nation) : ''}
      ${this.renderWorldVictoryModal(state, nation)}
      ${this.activeDrawer ? this.renderSideDrawer(state, nation) : ''}
      ${this.peaceModal ? this.renderPeaceModal(state) : ''}
      ${this.activePopover ? this.renderActionPopover(state, nation) : ''}
      ${this.renderBottomProvinceBar(state, nation)}
      ${this.renderZoomControls()}
      ${this.ctrl.tutorial.renderHtml()}
    `;

    this.bindGameplayEvents();
    this.ctrl.tutorial.applyHighlight(this.root);
  }

  // ---------- START SCREEN (Single-Player + Dynamic Multiplayer Rooms + Tutorial) ----------
  renderStartScreen(state) {
    const picked = state.nations[state.playerNationId];
    const stats = getNationStats(state, picked.id);
    const totalNations = Object.keys(state.nations).length;
    const sourceLabel =
      state.mapSource === 'builtin-fallback'
        ? 'Yerleşik Yedek Harita'
        : 'Natural Earth 10m (Avrupa, Asya, Afrika, Okyanusya)';

    const singleTabHtml = `
      <div>
        <div class="mp-field-label">1. Senaryo Seçin</div>
        ${SCENARIOS.map(
          (sc) => `
          <div class="scenario-option ${state.scenarioId === sc.id ? 'active' : ''}" data-scenario="${sc.id}">
            <div style="font-weight:700;color:var(--text-main);font-size:12.5px">${escapeHtml(sc.name)}</div>
            <div style="font-size:11px;color:var(--text-muted);margin-top:2px;line-height:1.35">${escapeHtml(sc.description)}</div>
          </div>`
        ).join('')}
      </div>

      <div>
        <div class="mp-field-label">2. Ülkenizi Seçin (Haritadan da tıklayabilirsiniz)</div>
        <div class="selected-nation-preview">
          <div class="flag-box" style="width:62px;height:42px"><img src="${getFlagDataUrl(picked.id)}" alt="${escapeHtml(picked.name)}" /></div>
          <div style="flex:1">
            <div style="font-family:var(--font-display);font-size:17px;font-weight:700;color:var(--gold-bright)">${escapeHtml(picked.name)}</div>
            <div style="font-size:11px;color:var(--text-muted)">${escapeHtml(picked.government)} • ${stats.provincesCount} Eyalet</div>
            <div style="font-size:11.5px;margin-top:4px;color:var(--text-main)">
              👥 ${fmtCompactPop(stats.population)} &nbsp;•&nbsp; 🏭 ${fmt(stats.economy)} &nbsp;•&nbsp; ⚔️ ${fmt(stats.army)}
            </div>
          </div>
        </div>
        <div class="quick-pick-chips" style="margin-top:8px">
          ${QUICK_START_NATIONS.filter((id) => state.nations[id])
            .map(
              (id) => `
              <button class="btn btn-sm ${id === picked.id ? 'active' : ''}" data-pick-nation="${id}">
                <span class="flag-sm"><img src="${getFlagDataUrl(id)}" alt="" /></span>
                ${escapeHtml(state.nations[id].name)}
              </button>`
            )
            .join('')}
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:7px">
        <button class="btn btn-gold" id="btn-start-game" style="width:100%;padding:11px;font-family:var(--font-display);font-size:14.5px;letter-spacing:0.06em">
          ⚔️ OYUNU BAŞLAT
        </button>
        <button class="btn" id="btn-start-tutorial" style="width:100%;padding:8px;border-color:var(--gold)">
          📖 Öğretici Rehber ile Başla (Adım Adım)
        </button>
      </div>
    `;

    const roomsListHtml = this.ctrl.publicRooms.length
      ? `
        <div>
          <div class="mp-field-label">Açık / Kayıtlı Odalar (Tıklayıp Katıl)</div>
          <div style="display:flex;flex-direction:column;gap:4px;max-height:110px;overflow-y:auto">
            ${this.ctrl.publicRooms
              .map(
                (r) => `
                <div class="mp-player-row" style="cursor:pointer" data-quick-join="${escapeHtml(r.code)}">
                  <div>
                    <b style="color:var(--gold-bright);letter-spacing:0.08em">${escapeHtml(r.code)}</b>
                    <span style="font-size:10.5px;color:var(--text-muted)"> • ${r.status === 'playing' ? `Tur ${r.turn}` : 'Lobi'}</span>
                  </div>
                  <div style="font-size:11px">
                    <span style="color:var(--green);font-weight:700">${r.playerCount}/${r.maxPlayers}</span>
                    <span style="color:var(--text-muted)"> (+${Math.max(0, r.totalNations - r.playerCount)} Bot)</span>
                  </div>
                </div>`
              )
              .join('')}
          </div>
        </div>`
      : '';

    const multiTabHtml = `
      <div class="mp-form-grid">
        <div>
          <label class="mp-field-label" for="mp-nickname">Oyuncu Adınız</label>
          <input type="text" class="search-input" id="mp-nickname" maxlength="20" value="${escapeHtml(this.mpForm.nickname)}" placeholder="Takma adınız..." />
        </div>

        <div class="diplo-card" style="display:flex;flex-direction:column;gap:8px">
          <div style="font-weight:700;color:var(--gold-bright);font-size:12.5px">🔑 Oda Koduyla Katıl (örn: QWERTY)</div>
          <div style="display:flex;gap:6px">
            <input type="text" class="search-input" id="mp-join-code" maxlength="12" value="${escapeHtml(this.mpForm.joinCode)}" placeholder="ODA KODU (örn. QWERTY)" style="text-transform:uppercase;letter-spacing:0.08em;font-weight:700" />
            <button class="btn btn-success" id="btn-mp-join">Katıl</button>
          </div>
        </div>

        <div class="diplo-card" style="display:flex;flex-direction:column;gap:8px">
          <div style="font-weight:700;color:var(--gold-bright);font-size:12.5px">➕ Yeni Oda Kur (Değişken Oyuncu + Kalanlar Bot)</div>
          <div>
            <label class="mp-field-label" for="mp-create-code">Özel Oda Kodu (Boş bırakılırsa otomatik üretilir)</label>
            <input type="text" class="search-input" id="mp-create-code" maxlength="12" value="${escapeHtml(this.mpForm.createCode)}" placeholder="Örn: QWERTY veya boş bırak" style="text-transform:uppercase;letter-spacing:0.08em" />
          </div>
          <div>
            <div class="slider-top">
              <span style="font-size:11px;font-weight:600">Maksimum Oyuncu Kapasitesi</span>
              <span class="slider-val" id="mp-max-val">${this.mpForm.maxPlayers} Oyuncu (Min sınır yok)</span>
            </div>
            <input type="range" class="aoh-slider" id="mp-max-players" min="2" max="${totalNations}" value="${this.mpForm.maxPlayers}" />
            <div style="font-size:10px;color:var(--text-muted)">Kaç kişi katılırsa (2, 6, 24, 32...) onlarla başlar; seçilmeyen tüm ülkeleri botlar yönetir.</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <div style="flex:1">
              <label class="mp-field-label" for="mp-turn-sec">Tur Süresi</label>
              <select id="mp-turn-sec" class="search-input">
                <option value="30" ${this.mpForm.turnSeconds === 30 ? 'selected' : ''}>30 saniye</option>
                <option value="60" ${this.mpForm.turnSeconds === 60 ? 'selected' : ''}>60 saniye</option>
                <option value="90" ${this.mpForm.turnSeconds === 90 ? 'selected' : ''}>90 saniye</option>
                <option value="120" ${this.mpForm.turnSeconds === 120 ? 'selected' : ''}>120 saniye</option>
                <option value="0" ${this.mpForm.turnSeconds === 0 ? 'selected' : ''}>Süresiz (Herkes hazır olunca)</option>
              </select>
            </div>
            <label style="display:flex;align-items:center;gap:6px;font-size:11px;margin-top:14px;cursor:pointer">
              <input type="checkbox" id="mp-hot-join" ${this.mpForm.hotJoin ? 'checked' : ''} />
              <span>Geç Katılım</span>
            </label>
          </div>
          <button class="btn btn-gold" id="btn-mp-create" style="width:100%;padding:9px;font-family:var(--font-display);font-size:13.5px">
            🌐 ODA KUR VE LOBİYE GİR
          </button>
        </div>

        ${roomsListHtml}
      </div>
    `;

    return `
      <div class="start-card">
        <div>
          <div class="game-logo">AGE OF HISTORY II</div>
          <div class="game-subtitle">Avrupa, Asya, Afrika & Okyanusya • ${fmt(state.provinces.length)} İdari Şehir • ${totalNations} Devlet</div>
        </div>

        <div class="mode-tabs">
          <button class="mode-tab ${this.startTab === 'single' ? 'active' : ''}" data-start-tab="single">🎮 Tek Oyunculu</button>
          <button class="mode-tab ${this.startTab === 'multi' ? 'active' : ''}" data-start-tab="multi">🌐 Çok Oyunculu</button>
        </div>

        ${this.startTab === 'single' ? singleTabHtml : multiTabHtml}

        <div style="font-size:10.5px;color:var(--text-dim);display:flex;justify-content:space-between;align-items:center">
          <span>🗺️ ${sourceLabel}</span>
        </div>
      </div>
    `;
  }

  // ---------- MULTIPLAYER LOBBY SCREEN ----------
  renderMultiplayerLobby(state) {
    const room = this.ctrl.mpRoom;
    const self = this.ctrl.mpSelf;
    if (!room) return '';
    const isHost = Boolean(self?.isHost);
    const myNation = state.nations[self?.nationId || 'TUR'];

    return `
      <div class="start-card" style="width:min(410px, calc(100vw - 32px))">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div class="game-logo" style="font-size:17px">🌐 ÇOK OYUNCULU LOBİ</div>
            <div class="game-subtitle">${room.players.length} / ${room.maxPlayers} Oyuncu • ${room.botCount} Ülke Yapay Zeka Bot</div>
          </div>
          <button class="btn btn-sm btn-danger" id="btn-lobby-leave">Ayrıl</button>
        </div>

        <div class="mp-code-pill">
          <div>
            <div style="font-size:10px;color:var(--text-muted);text-transform:uppercase">Oda Kodu (Arkadaşlarınla Paylaş)</div>
            <div class="mp-code-text" id="lobby-code-text">${escapeHtml(room.code)}</div>
          </div>
          <button class="btn btn-sm btn-gold" id="btn-copy-code">📋 Kopyala</button>
        </div>

        <div style="font-size:11.5px;color:#cfe2ff;background:rgba(78,161,243,0.14);border:1px solid var(--blue);padding:7px 9px;border-radius:7px">
          🗺️ Seçili ülkeniz: <b>${escapeHtml(myNation?.name || '-')}</b> — Değiştirmek için haritadan boşta herhangi bir ülkeye tıklayın!
        </div>

        <div>
          <div class="mp-field-label">Odadaki Oyuncular (${room.players.length} İnsan + ${room.botCount} Bot)</div>
          <div style="display:flex;flex-direction:column;gap:4px;max-height:145px;overflow-y:auto">
            ${room.players
              .map((pl) => {
                const n = state.nations[pl.nationId];
                return `
                  <div class="mp-player-row">
                    <div style="display:flex;align-items:center;gap:7px">
                      <span class="online-dot ${pl.online ? 'on' : 'off'}"></span>
                      <span class="flag-sm"><img src="${getFlagDataUrl(pl.nationId || 'TUR')}" alt="" /></span>
                      <b>${escapeHtml(pl.nickname)}</b>
                      ${pl.isHost ? '<span class="tag truce" style="padding:1px 5px;font-size:9.5px">Kurucu</span>' : ''}
                    </div>
                    <span style="color:var(--gold-bright);font-weight:700;font-size:11.5px">${escapeHtml(n?.name || pl.nationId || '-')}</span>
                  </div>`;
              })
              .join('')}
          </div>
        </div>

        ${
          isHost
            ? `
          <div class="diplo-card" style="display:flex;flex-direction:column;gap:6px">
            <div class="slider-top">
              <span style="font-size:11px;font-weight:600">Kapasite: Maks ${room.maxPlayers} Oyuncu</span>
              <span style="font-size:11px;color:var(--text-muted)">Tur: ${room.turnSeconds > 0 ? `${room.turnSeconds}sn` : 'Süresiz'}</span>
            </div>
            <input type="range" class="aoh-slider" id="lobby-max-players" min="${Math.max(2, room.players.length)}" max="${room.totalNations}" value="${room.maxPlayers}" />
          </div>`
            : `<div style="font-size:11px;color:var(--text-muted);text-align:center">Kurucunun oyunu başlatması bekleniyor... (Tur süresi: ${room.turnSeconds > 0 ? `${room.turnSeconds} sn` : 'Süresiz'})</div>`
        }

        <div>
          <div class="mp-field-label">💬 Lobi Sohbeti</div>
          <div class="chat-feed" id="lobby-chat-feed">
            ${(room.chat || [])
              .map(
                (m) =>
                  `<div class="chat-msg ${m.sender === 'Sistem' ? 'sys' : ''}">
                    ${m.sender === 'Sistem' ? escapeHtml(m.text) : `<b>${escapeHtml(m.sender)}:</b> ${escapeHtml(m.text)}`}
                  </div>`
              )
              .join('')}
          </div>
          <div class="chat-input-row">
            <input type="text" class="search-input" id="lobby-chat-input" placeholder="Mesaj yaz..." maxlength="240" />
            <button class="btn btn-sm btn-gold" id="btn-lobby-chat-send">Gönder</button>
          </div>
        </div>

        ${
          isHost
            ? `<button class="btn btn-gold" id="btn-mp-start-game" style="width:100%;padding:11px;font-family:var(--font-display);font-size:14px">
                ⚔️ OYUNU BAŞLAT (${room.players.length} Oyuncu + ${room.botCount} Bot)
              </button>`
            : ''
        }
      </div>
    `;
  }

  // ---------- TOP BAR ----------
  renderTopBar(state, nation, fin, activeWars) {
    const mpPct = Math.min(100, (nation.mp / Math.max(1, nation.maxMp)) * 100);
    const dpPct = Math.min(100, (nation.dp / Math.max(1, nation.maxDp)) * 100);
    const deltaCls = fin.netIncome >= 0 ? 'pos' : 'neg';
    const deltaSign = fin.netIncome >= 0 ? '+' : '';
    const orderCount = state.plannedOrders.length;

    const isMP = this.ctrl.isMultiplayer;
    const room = this.ctrl.mpRoom;
    const isReady = Boolean(this.ctrl.mpSelf?.ready);

    const turnBtnHtml = isMP
      ? `<button class="btn ${isReady ? 'btn-success' : 'btn-gold'} btn-next-turn" id="btn-next-turn">
          ${isReady ? `✓ HAZIR (${room?.readyCount || 0}/${room?.onlineCount || 1})` : `✓ HAZIRIM (${room?.readyCount || 0}/${room?.onlineCount || 1})`}
        </button>`
      : `<button class="btn btn-gold btn-next-turn" id="btn-next-turn" ${state.phase === 'resolving' ? 'disabled' : ''}>
          ${state.phase === 'resolving' ? '⏳ İŞLENİYOR...' : `▶ TURU GEÇ${orderCount > 0 ? ` (${orderCount})` : ''}`}
        </button>`;

    return `
      <header class="top-bar ${isMP ? 'mp-mode' : ''}">
        <div class="top-left-group">
          <div class="nation-identity" id="btn-focus-capital" title="Başkente odaklan">
            <div class="flag-box"><img src="${getFlagDataUrl(nation.id)}" alt="${escapeHtml(nation.name)}" /></div>
            <div class="nation-title-col">
              <span class="nation-name">${escapeHtml(nation.name)}</span>
              <span class="nation-gov">${isMP ? `🌐 ${escapeHtml(room?.code || '')}` : escapeHtml(nation.government)}</span>
            </div>
          </div>

          <div class="res-pill" title="Hazine ve Tur Başına Net Gelir">
            <span class="res-icon">💰</span>
            <div class="res-meta">
              <span class="res-label">Hazine</span>
              <span class="res-value" id="hud-treasury">
                ${fmt(nation.treasury)}
                <span class="res-delta ${deltaCls}" id="hud-net-income">(${deltaSign}${fmt(fin.netIncome)})</span>
              </span>
            </div>
          </div>

          <div class="res-pill" title="Hareket Puanı">
            <span class="res-icon">⚡</span>
            <div class="res-meta">
              <span class="res-label">Hareket (MP)</span>
              <span class="res-value">${nation.mp.toFixed(1)} / ${nation.maxMp.toFixed(1)}</span>
              <div class="mini-bar-wrap"><div class="mini-bar-fill mp" style="width:${mpPct}%"></div></div>
            </div>
          </div>

          <div class="res-pill" title="Diplomasi Puanı">
            <span class="res-icon">🕊️</span>
            <div class="res-meta">
              <span class="res-label">Diplomasi (DP)</span>
              <span class="res-value">${nation.dp.toFixed(1)} / ${nation.maxDp.toFixed(1)}</span>
              <div class="mini-bar-wrap"><div class="mini-bar-fill dp" style="width:${dpPct}%"></div></div>
            </div>
          </div>

          <div class="res-pill clickable" data-open-drawer="tech" title="Teknoloji ağacı ve puan dağıtımı">
            <span class="res-icon">🔬</span>
            <div class="res-meta">
              <span class="res-label">Teknoloji</span>
              <span class="res-value">
                ${nation.techLevel.toFixed(2)}
                ${nation.techPoints > 0 ? `<span class="badge-count gold">+${nation.techPoints}</span>` : ''}
              </span>
            </div>
          </div>
        </div>

        <div class="top-right-group">
          ${
            isMP && room?.turnSeconds > 0
              ? `<span class="mp-timer-chip ${(room.secondsLeft ?? 60) <= 10 ? 'urgent' : ''}" id="mp-timer-chip" title="Tur geri sayımı">⏱️ ${room.secondsLeft ?? room.turnSeconds}s</span>`
              : ''
          }
          ${
            isMP
              ? `<button class="btn ${this.activeDrawer === 'chat' ? 'active' : ''}" data-open-drawer="chat">
                  💬 Sohbet
                  ${this.ctrl.unreadChat > 0 ? `<span class="badge-count">${this.ctrl.unreadChat}</span>` : ''}
                </button>`
              : ''
          }
          <button class="btn ${this.activeDrawer === 'cities' ? 'active' : ''}" data-open-drawer="cities" title="Tüm resmi idari şehirler içinde ara">
            🔍 Şehirler
          </button>
          <button class="btn ${this.activeDrawer === 'diplomacy' ? 'active' : ''}" data-open-drawer="diplomacy">
            🤝 Diplomasi
            ${activeWars.length > 0 ? `<span class="badge-count">${activeWars.length}</span>` : ''}
          </button>
          <button class="btn ${this.activeDrawer === 'rankings' ? 'active' : ''}" data-open-drawer="rankings">
            🏆 Sıralama
          </button>
          <button class="btn ${this.activeDrawer === 'log' ? 'active' : ''}" data-open-drawer="log">
            📜 Günlük
          </button>
          ${
            !isMP
              ? `<button class="btn ${this.ctrl.autoConquestActive ? 'btn-danger' : ''}" id="btn-auto-conquest" title="Genelkurmay AI komutanı gerçek kurallarla ülkeniz adına otomatik fetih yürütür">
                  ${this.ctrl.autoConquestActive ? '⏸ Durdur' : '🤖 Oto Fetih'}
                </button>`
              : ''
          }
          <button class="btn ${this.ctrl.tutorial.active ? 'active' : ''}" id="btn-toggle-tutorial" title="Adım adım öğretici rehber">
            📖 Rehber
          </button>

          <div class="date-chip" title="Mevsim, iklim uyumsuzluğu ve fetih zorluğunu etkiler">
            <div class="date-main">${getSeasonInfo(state.month, state.provinces[nation.capitalId]?.lat ?? 40).icon} ${formatGameDate(state)}</div>
            <div class="date-sub">Tur ${state.turn} • ${getSeasonInfo(state.month, state.provinces[nation.capitalId]?.lat ?? 40).name}</div>
          </div>

          ${turnBtnHtml}
        </div>
      </header>
    `;
  }

  // ---------- TOP-LEFT BUDGET SLIDERS PANEL ----------
  renderBudgetPanel(state, nation, fin) {
    const s = nation.sliders;
    return `
      <aside class="budget-panel">
        <div class="panel-header">
          <div class="panel-title">⚖️ BÜTÇE & VERGİLER</div>
          <button class="btn btn-sm" id="btn-toggle-budget">${this.budgetCollapsed ? 'Aç' : 'Gizle'}</button>
        </div>
        ${
          this.budgetCollapsed
            ? ''
            : `
        <div class="budget-body">
          <div class="slider-row">
            <div class="slider-top">
              <span class="slider-label">🪙 Vergiler</span>
              <span class="slider-val" id="val-tax">%${Math.round(s.tax * 100)}</span>
            </div>
            <input type="range" class="aoh-slider" data-budget-slider="tax" min="5" max="40" step="1" value="${Math.round(s.tax * 100)}" />
            <div class="slider-sub">
              <span>Gelir: <b id="sub-tax-inc" style="color:var(--green)">+${fmt(fin.taxIncome)}</b></span>
              <span>Üretim: +${fmt(fin.productionIncome)}</span>
            </div>
          </div>

          <div class="slider-row">
            <div class="slider-top">
              <span class="slider-label">🍞 Mallar (Refah)</span>
              <span class="slider-val" id="val-goods">%${Math.round(s.goods * 100)}</span>
            </div>
            <input type="range" class="aoh-slider" data-budget-slider="goods" min="0" max="30" step="1" value="${Math.round(s.goods * 100)}" />
            <div class="slider-sub">
              <span>Gider: <b id="sub-goods-cost">-${fmt(fin.goodsCost)}</b></span>
              <span>Mutluluk & Nüfus ↑</span>
            </div>
          </div>

          <div class="slider-row">
            <div class="slider-top">
              <span class="slider-label">🏗️ Yatırımlar</span>
              <span class="slider-val" id="val-investments">%${Math.round(s.investments * 100)}</span>
            </div>
            <input type="range" class="aoh-slider" data-budget-slider="investments" min="0" max="30" step="1" value="${Math.round(s.investments * 100)}" />
            <div class="slider-sub">
              <span>Gider: <b id="sub-inv-cost">-${fmt(fin.investmentCost)}</b></span>
              <span>Ekonomi Büyümesi ↑</span>
            </div>
          </div>

          <div class="slider-row">
            <div class="slider-top">
              <span class="slider-label">🔬 Araştırma</span>
              <span class="slider-val" id="val-research">%${Math.round(s.research * 100)}</span>
            </div>
            <input type="range" class="aoh-slider" data-budget-slider="research" min="0" max="30" step="1" value="${Math.round(s.research * 100)}" />
            <div class="slider-sub">
              <span>Gider: <b id="sub-res-cost">-${fmt(fin.researchCost)}</b></span>
              <span id="sub-res-gain">+${fin.researchGain} / tur</span>
            </div>
          </div>

          <div class="budget-summary">
            <div class="budget-metric">
              <span>Ordu Bakımı</span>
              <strong style="color:#ff9494">-${fmt(fin.armyUpkeep)}</strong>
            </div>
            <div class="budget-metric">
              <span>Net Bilanço</span>
              <strong id="sum-net-income" style="color:${fin.netIncome >= 0 ? 'var(--green)' : 'var(--red)'}">${fin.netIncome >= 0 ? '+' : ''}${fmt(fin.netIncome)}</strong>
            </div>
            <div class="budget-metric">
              <span>Mutluluk Etkisi</span>
              <strong id="sum-happy-delta" style="color:${fin.happinessDelta >= 0 ? 'var(--green)' : 'var(--red)'}">${fin.happinessDelta >= 0 ? '+' : ''}${fin.happinessDelta}/tur</strong>
            </div>
            <div class="budget-metric">
              <span>Araştırma İlerlemesi</span>
              <strong style="color:var(--blue)">%${Math.round(nation.techProgress)}</strong>
            </div>
          </div>
        </div>`
        }
      </aside>
    `;
  }

  // ---------- TOP-RIGHT MAP MODES, ORDERS & OFFERS ----------
  renderTopRightStack(state, nation) {
    const mode = this.ctrl.renderer.mapMode;
    const modes = [
      { id: 'political', label: 'Siyasi' },
      { id: 'terrain', label: 'Arazi' },
      { id: 'climate', label: 'İklim' },
      { id: 'diplomacy', label: 'Diplomasi' },
      { id: 'economy', label: 'Ekonomi' },
      { id: 'population', label: 'Nüfus' },
    ];

    const ordersHtml =
      state.plannedOrders.length > 0 && !this.activeDrawer && !this.peaceModal
        ? `
        <div class="orders-card">
          <div class="panel-header">
            <div class="panel-title">🚩 PLANLANAN HAMLELER (${state.plannedOrders.length})</div>
          </div>
          ${state.plannedOrders
            .map((o) => {
              const from = state.provinces[o.fromId];
              const to = state.provinces[o.toId];
              const isAtt = to.controllerId !== nation.id;
              return `
                <div class="order-item">
                  <div style="min-width:0;flex:1">
                    <div class="order-route">${isAtt ? '⚔️' : '➡️'} ${escapeHtml(from.name)} → ${escapeHtml(to.name)}</div>
                    <div class="order-troops">${fmt(o.troops)} asker ${o.isSea ? '(Deniz)' : ''}</div>
                  </div>
                  <button class="btn btn-sm btn-danger" data-cancel-order="${o.id}" title="Hamleyi iptal et">✕</button>
                </div>`;
            })
            .join('')}
        </div>`
        : '';

    const offersHtml =
      !this.activeDrawer && !this.peaceModal
        ? state.pendingOffers
            .filter((o) => o.toId === nation.id)
            .slice(0, 2)
            .map((o) => {
              const sender = state.nations[o.fromId];
              const isAlliance = o.type === 'alliance';
              const provNames = (o.demandedProvIds || []).map((id) => state.provinces[id]?.name).filter(Boolean);
              const desc = isAlliance
                ? `${sender?.name} sizinle resmi İttifak kurmak istiyor.`
                : provNames.length > 0
                  ? `${sender?.name} barış teklif ediyor. Talepleri: ${provNames.join(', ')}${o.warReparations ? ' + Savaş Tazminatı' : ''}.`
                  : `${sender?.name} karşılıklı Beyaz Barış teklif ediyor.`;
              return `
                <div class="offer-banner">
                  <div class="offer-title">
                    <span class="flag-sm"><img src="${getFlagDataUrl(o.fromId)}" alt="" /></span>
                    ${isAlliance ? 'İttifak Teklifi' : 'Barış Teklifi'}: ${escapeHtml(sender?.name || o.fromId)}
                  </div>
                  <div class="offer-desc">${escapeHtml(desc)}</div>
                  <div class="offer-actions">
                    <button class="btn btn-sm btn-success" data-accept-offer="${o.id}" style="flex:1">✓ Kabul Et</button>
                    <button class="btn btn-sm btn-danger" data-reject-offer="${o.id}" style="flex:1">✕ Reddet</button>
                  </div>
                </div>`;
            })
            .join('')
        : '';

    return `
      <div class="top-right-stack">
        <div class="map-mode-bar">
          ${modes
            .map(
              (m) => `<button class="btn btn-sm ${mode === m.id ? 'active' : ''}" data-map-mode="${m.id}">${m.label}</button>`
            )
            .join('')}
        </div>
        ${offersHtml}
        ${ordersHtml}
      </div>
    `;
  }

  renderMoveModeBanner(state) {
    const src = state.provinces[this.moveSourceId];
    return `
      <div class="move-mode-banner">
        <span>🚩 <b>${escapeHtml(src?.name || '')}</b> ordusunu taşımak için parlak komşu eyalete tıklayın (Yeşil: Dost • Kırmızı: Savaş • Sarı: Savaş İlan Et)</span>
        <button class="btn btn-sm btn-danger" id="btn-cancel-move-mode">İptal (Esc)</button>
      </div>
    `;
  }

  renderAutoConquestBanner(state, nation) {
    const owned = state.provinces.filter((p) => p.ownerId === nation.id).length;
    const alive = Object.values(state.nations).filter((n) => n.alive).length;
    const pct = ((owned / Math.max(1, state.provinces.length)) * 100).toFixed(1);
    return `
      <div class="move-mode-banner" style="border-color:var(--gold-bright);background:rgba(24,20,10,0.95);color:#ffeaa8">
        <span>🤖 <b>${escapeHtml(nation.name)} Genelkurmay Seferi</b> • ${fmt(owned)} / ${fmt(state.provinces.length)} Eyalet (%${pct}) • Kalan Devlet: ${alive}</span>
        <button class="btn btn-sm btn-danger" id="btn-stop-auto">⏸ Durdur</button>
      </div>
    `;
  }

  renderWorldVictoryModal(state, nation) {
    if (this.ctrl.victoryBannerDismissed) return '';
    const owned = state.provinces.filter((p) => p.ownerId === nation.id).length;
    if (owned < state.provinces.length) return '';
    const stats = getNationStats(state, nation.id);
    return `
      <div class="action-popover" style="bottom:auto;top:92px;width:min(540px,calc(100vw - 28px));border:2px solid var(--gold-bright);text-align:center">
        <div style="font-size:28px;margin-bottom:4px">👑</div>
        <div style="font-family:var(--font-display);font-size:20px;font-weight:800;color:var(--gold-bright);letter-spacing:0.06em">
          TÜM DÜNYA FETHEDİLDİ!
        </div>
        <div style="display:flex;align-items:center;justify-content:center;gap:10px;margin:10px 0">
          <div class="flag-box"><img src="${getFlagDataUrl(nation.id)}" alt="" /></div>
          <span style="font-family:var(--font-display);font-size:18px;font-weight:700">${escapeHtml(nation.name)} Cihan İmparatorluğu</span>
        </div>
        <div style="font-size:12.5px;color:var(--text-main);line-height:1.6;margin-bottom:12px">
          <b>${formatGameDate(state)} (Tur ${state.turn})</b> itibarıyla 4 kıtadaki <b>${fmt(state.provinces.length)} / ${fmt(state.provinces.length)}</b> şehir ve 137 devletin tamamı fethedildi!<br/>
          👥 Toplam Nüfus: <b>${fmtCompactPop(stats.population)}</b> • 🏭 Ekonomi: <b>${fmt(stats.economy)}</b> • ⚔️ Ordu: <b>${fmt(stats.army)}</b>
        </div>
        <button class="btn btn-gold" id="btn-dismiss-victory" style="padding:8px 20px">🗺️ İmparatorluk Haritasını İncele</button>
      </div>
    `;
  }

  // ---------- BOTTOM PROVINCE PANEL ----------
  renderBottomProvinceBar(state, nation) {
    const prov = state.provinces[state.selectedProvinceId];
    if (!prov) return '';

    const owner = state.nations[prov.ownerId];
    const ctrl = state.nations[prov.controllerId];
    const terrain = getTerrain(prov.terrain);
    const climate = getProvinceClimate(prov);
    const isMine = prov.controllerId === nation.id;
    const isOccupied = prov.controllerId !== prov.ownerId;
    const diff = evaluateConquestDifficulty(state, nation.id, prov);
    const totalDefPct = diff.defenderTotalBonusPct;
    const reserved = isMine ? getReservedTroops(state, prov.id) : 0;

    const climateTooltip = isMine
      ? `İklim Bölgesi: ${climate.name} • Düşman saldırılarına karşı savunma bonusu +%${totalDefPct}`
      : `İklim Uyumsuzluğu (${diff.attackerClimate.shortName} → ${climate.shortName}): -%${diff.climatePenaltyPct}${diff.seasonalPenaltyPct > 0 ? ` | ${diff.seasonalLabel}: -%${diff.seasonalPenaltyPct}` : ''}${diff.logisticsPenaltyPct > 0 ? ` | İkmal Uzaklığı: -%${diff.logisticsPenaltyPct}` : ''}`;

    const bldgTags = BUILDING_LIST.filter((b) => (prov.buildings[b.id] || 0) > 0)
      .map((b) => `<span class="bldg-tag" title="${b.name} Seviye ${prov.buildings[b.id]}">${b.icon} ${prov.buildings[b.id]}</span>`)
      .join('');

    let actionsHtml = '';
    if (isMine) {
      const avail = getAvailableTroops(state, prov.id);
      actionsHtml = `
        <button class="btn btn-gold" id="btn-open-recruit">⚔️ Asker Bas</button>
        <button class="btn btn-success" id="btn-start-move" ${avail <= 0 ? 'disabled' : ''}>🚩 Hareket Et</button>
        <button class="btn" id="btn-open-build">🏗️ Bina İnşa Et</button>
        <button class="btn btn-sm" id="btn-prov-invest" title="Eyalet ekonomisini doğrudan büyüt (200 altın, 0.4 MP)">📈 Yatırım</button>
        ${
          isOccupied && areAtWar(state, nation.id, prov.ownerId)
            ? `<button class="btn btn-gold btn-sm" id="btn-open-peace" data-nation="${prov.ownerId}">🕊️ Barış Antlaşması</button>`
            : ''
        }
        ${
          prov.ownerId === nation.id && prov.stability < 98
            ? `<button class="btn btn-sm" id="btn-prov-assimilate" title="İstikrarı artır (140 altın, 0.4 MP)">🏛️ Asimile Et</button>`
            : ''
        }
      `;
    } else {
      const foreignId = prov.ownerId;
      const rec = getRelationRecord(state, nation.id, foreignId);
      const atWar = areAtWar(state, nation.id, foreignId);
      actionsHtml = `
        <span class="tag ${atWar ? 'war' : rec?.alliance ? 'ally' : rec?.truce > 0 ? 'truce' : ''}" style="font-size:11.5px">
          ${atWar ? '⚔️ Savaşta' : rec?.alliance ? '🛡️ Müttefik' : rec?.truce > 0 ? `⏳ Ateşkes (${rec.truce})` : `İlişki: ${Math.round(rec?.relation || 0)}`}
        </span>
        <button class="btn" id="btn-foreign-diplo" data-nation="${foreignId}">🤝 Diplomasi</button>
        ${
          atWar
            ? `<button class="btn btn-gold" id="btn-open-peace" data-nation="${foreignId}">🕊️ Barış Antlaşması</button>`
            : `<button class="btn btn-danger" id="btn-quick-war" data-nation="${foreignId}" ${rec?.truce > 0 || rec?.alliance || rec?.nonAggression > 0 ? 'disabled' : ''}>⚔️ Savaş İlan Et</button>`
        }
      `;
    }

    return `
      <section class="province-bar">
        <div class="prov-id-block">
          <div class="flag-box"><img src="${getFlagDataUrl(prov.controllerId)}" alt="" /></div>
          <div class="prov-title-wrap">
            <div class="prov-name-row">
              <span class="prov-name">${prov.isCapital ? '★ ' : ''}${escapeHtml(prov.name)}</span>
            </div>
            <div class="prov-owner-sub">
              <span>${escapeHtml(owner?.name || prov.ownerId)}</span>
              ${isOccupied ? `<span style="color:#ff8c8c;font-weight:700">• İşgal: ${escapeHtml(ctrl?.name)}</span>` : ''}
            </div>
            <div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px">
              <div class="terrain-chip" style="margin-top:0" title="${escapeHtml(terrain.description)}">
                <span>${terrain.icon} ${terrain.name}</span>
                <span class="terrain-bonus">+%${totalDefPct}</span>
              </div>
              <div class="terrain-chip" style="margin-top:0" title="${escapeHtml(climateTooltip)}">
                <span>${climate.icon} ${climate.shortName}</span>
                ${
                  !isMine
                    ? `<span style="color:${diff.tier.color};font-weight:800">• ${diff.tier.label}${diff.totalEnvPenaltyPct > 0 ? ` (-%${diff.totalEnvPenaltyPct})` : ''}</span>`
                    : ''
                }
              </div>
            </div>
            ${bldgTags ? `<div class="prov-buildings-strip">${bldgTags}</div>` : ''}
          </div>
        </div>

        <div class="prov-stats-grid">
          <div class="stat-card">
            <div class="stat-card-label">Nüfus</div>
            <div class="stat-card-val">${fmt(prov.population)}</div>
          </div>
          <div class="stat-card">
            <div class="stat-card-label">Ekonomi</div>
            <div class="stat-card-val" style="color:var(--gold-bright)">${fmt(prov.economy)}</div>
          </div>
          <div class="stat-card">
            <div class="stat-card-label">Mutluluk</div>
            <div class="stat-card-val" style="color:${prov.happiness >= 65 ? 'var(--green)' : prov.happiness >= 45 ? 'var(--amber)' : 'var(--red)'}">%${Math.round(prov.happiness)}</div>
          </div>
          <div class="stat-card">
            <div class="stat-card-label">İstikrar</div>
            <div class="stat-card-val" style="color:${prov.stability >= 75 ? 'var(--blue)' : 'var(--amber)'}">%${Math.round(prov.stability)}</div>
          </div>
          <div class="stat-card">
            <div class="stat-card-label">Garnizon</div>
            <div class="stat-card-val" style="color:#ffd980">${fmt(prov.army)}${reserved > 0 ? ` <span style="font-size:10px;color:#9aa7bc">(-${fmt(reserved)})</span>` : ''}</div>
          </div>
        </div>

        <div class="prov-actions-block">
          ${actionsHtml}
        </div>
      </section>
    `;
  }

  // ---------- ACTION POPOVERS ----------
  renderActionPopover(state, nation) {
    const pop = this.activePopover;
    if (!pop) return '';

    if (pop.type === 'recruit') {
      const prov = state.provinces[pop.provId];
      const maxRec = getMaxRecruitable(state, nation.id, pop.provId);
      const unitCost = getRecruitUnitCost(state, pop.provId);
      const count = Math.min(maxRec, Math.max(0, pop.count));
      const goldCost = Math.round(count * unitCost);

      return `
        <div class="action-popover">
          <div class="popover-head">
            <div class="popover-title">⚔️ Asker Bas — ${escapeHtml(prov.name)}</div>
            <button class="btn btn-sm" id="btn-close-popover">✕</button>
          </div>
          ${
            maxRec <= 0
              ? `<div style="color:#ff9b9b;margin:10px 0">Yetersiz hazine veya nüfus.</div>`
              : `
            <div class="slider-top" style="margin-bottom:6px">
              <span>Basılacak Asker Sayısı</span>
              <span class="slider-val" id="pop-recruit-val">${fmt(count)} asker</span>
            </div>
            <input type="range" class="aoh-slider" id="slider-recruit" min="1" max="${maxRec}" value="${Math.max(1, count)}" />
            <div class="quick-pcts">
              <button class="btn btn-sm" data-rec-pct="0.25">%25</button>
              <button class="btn btn-sm" data-rec-pct="0.50">%50</button>
              <button class="btn btn-sm" data-rec-pct="0.75">%75</button>
              <button class="btn btn-sm" data-rec-pct="1.00">Maks (${fmt(maxRec)})</button>
            </div>
            <div class="cost-row">
              <span>💰 Maliyet: <b id="pop-recruit-gold" style="color:var(--gold-bright)">${fmt(goldCost)}</b> altın</span>
              <span>⚡ Hareket Puanı: <b>0.4 MP</b></span>
            </div>
            <div style="display:flex;gap:8px;justify-content:flex-end">
              <button class="btn" id="btn-close-popover-2">Vazgeç</button>
              <button class="btn btn-gold" id="btn-confirm-recruit">✓ Orduyu Topla</button>
            </div>`
          }
        </div>
      `;
    }

    if (pop.type === 'move') {
      const from = state.provinces[pop.fromId];
      const to = state.provinces[pop.toId];
      const avail = getAvailableTroops(state, pop.fromId);
      const count = Math.min(avail, Math.max(1, pop.count));
      const mpCost = getMoveMpCost(state, pop.fromId, pop.toId);
      const isSea = !from.neighbors.includes(to.id);
      const terrain = getTerrain(to.terrain);
      const targetNation = state.nations[to.controllerId];
      const isAttack = to.controllerId !== nation.id;
      const envDiff = isAttack ? evaluateConquestDifficulty(state, nation.id, to) : null;

      return `
        <div class="action-popover">
          <div class="popover-head">
            <div class="popover-title">${isAttack ? '⚔️ Saldırı Planla' : '🚩 Ordu Hareketi Planla'}: ${escapeHtml(from.name)} → ${escapeHtml(to.name)}</div>
            <button class="btn btn-sm" id="btn-close-popover">✕</button>
          </div>
          ${
            pop.needsWar
              ? `<div style="padding:7px 10px;border-radius:7px;background:var(--red-bg);border:1px solid var(--red);margin-bottom:9px;font-size:11.5px;color:#ffb3b3">
                  ⚠️ <b>${escapeHtml(targetNation?.name)}</b> ile savaş halinde değilsiniz. Onaylarsanız otomatik <b>Savaş İlan Edilir (1.0 DP)</b>!
                </div>`
              : ''
          }
          <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:8px">
            Hedef Arazi: <b>${terrain.icon} ${terrain.name} (+%${isAttack ? envDiff.defenderTotalBonusPct : Math.round(terrain.defenseBonus * 100)} Savunma)</b>
            ${isAttack ? ` • Düşman Garnizonu: <b style="color:#ff9494">${fmt(to.army)}</b>` : ''}
            ${isSea ? ' • ⚓ Deniz Geçişi' : ''}
          </div>
          ${
            isAttack && envDiff
              ? `<div style="padding:7px 10px;border-radius:7px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.12);margin-bottom:9px;font-size:11.5px;display:flex;flex-direction:column;gap:3px">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <span>${envDiff.targetClimate.icon} Bölge İklimi: <b>${envDiff.targetClimate.name}</b> (${envDiff.season.icon} ${envDiff.season.name})</span>
                    <span style="font-weight:800;color:${envDiff.tier.color}">Fetih: ${envDiff.tier.label}</span>
                  </div>
                  <div style="font-size:10.5px;color:var(--text-muted)">
                    ${envDiff.climatePenaltyPct > 0 ? `İklim Şoku (${envDiff.attackerClimate.icon}→${envDiff.targetClimate.icon}): <b style="color:#ff9494">-%${envDiff.climatePenaltyPct}</b>` : `İklim Uyumu: <b style="color:var(--green)">Tam Uyum</b>`}
                    ${envDiff.seasonalPenaltyPct > 0 ? ` • ${envDiff.seasonalLabel}: <b style="color:#ff9494">-%${envDiff.seasonalPenaltyPct}</b>` : ''}
                    ${envDiff.logisticsPenaltyPct > 0 ? ` • İkmal Uzaklığı: <b style="color:#ffd080">-%${envDiff.logisticsPenaltyPct}</b>` : ''}
                    ${envDiff.popResistancePct > 0 ? ` • Büyük Şehir Direnişi: <b style="color:#ffd080">+%${envDiff.popResistancePct} Savunma</b>` : ''}
                  </div>
                </div>`
              : ''
          }
          <div class="slider-top" style="margin-bottom:6px">
            <span>Gönderilecek Birlik</span>
            <span class="slider-val" id="pop-move-val">${fmt(count)} / ${fmt(avail)} asker</span>
          </div>
          <input type="range" class="aoh-slider" id="slider-move" min="1" max="${avail}" value="${count}" />
          <div class="quick-pcts">
            <button class="btn btn-sm" data-move-pct="0.25">%25</button>
            <button class="btn btn-sm" data-move-pct="0.50">%50</button>
            <button class="btn btn-sm" data-move-pct="0.75">%75</button>
            <button class="btn btn-sm" data-move-pct="1.00">Tümü (${fmt(avail)})</button>
          </div>
          <div class="cost-row">
            <span>⚡ Maliyet: <b>${mpCost} MP</b></span>
            <span>⏱️ Tur bitiminde eşzamanlı hareket eder</span>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end">
            <button class="btn" id="btn-close-popover-2">Vazgeç</button>
            <button class="btn ${isAttack ? 'btn-danger' : 'btn-success'}" id="btn-confirm-move">
              ${pop.needsWar ? '⚔️ Savaş İlan Et & Saldır' : isAttack ? '⚔️ Saldırıyı Planla' : '✓ Hareketi Planla'}
            </button>
          </div>
        </div>
      `;
    }

    if (pop.type === 'build') {
      const prov = state.provinces[pop.provId];
      return `
        <div class="action-popover" style="width:min(620px, calc(100vw - 24px))">
          <div class="popover-head">
            <div class="popover-title">🏗️ Bina İnşa Et — ${escapeHtml(prov.name)}</div>
            <button class="btn btn-sm" id="btn-close-popover">✕</button>
          </div>
          <div class="build-grid">
            ${BUILDING_LIST.map((b) => {
              const lvl = prov.buildings[b.id] || 0;
              const isMax = lvl >= b.maxLevel;
              const cost = getBuildingCost(b.id, lvl);
              const canAfford = !isMax && nation.treasury >= cost && nation.mp >= b.mpCost;
              return `
                <div class="build-card">
                  <div class="build-card-top">
                    <span>${b.icon} ${b.name}</span>
                    <span style="font-size:11px;color:var(--gold-bright)">Sv. ${lvl} / ${b.maxLevel}</span>
                  </div>
                  <div class="build-card-desc">${b.summary}</div>
                  <div class="build-card-foot">
                    <span style="font-size:11px;color:var(--text-muted)">${isMax ? 'Maksimum Seviye' : `💰 ${fmt(cost)} • ⚡ ${b.mpCost} MP`}</span>
                    <button class="btn btn-sm ${canAfford ? 'btn-gold' : ''}" data-build-id="${b.id}" ${!canAfford ? 'disabled' : ''}>
                      ${isMax ? 'Tamam' : 'İnşa Et'}
                    </button>
                  </div>
                </div>`;
            }).join('')}
          </div>
        </div>
      `;
    }
    return '';
  }

  // ---------- SIDE DRAWERS ----------
  renderSideDrawer(state, nation) {
    if (this.activeDrawer === 'diplomacy') return this.renderDiplomacyDrawer(state, nation);
    if (this.activeDrawer === 'cities') return this.renderCitiesDrawer(state, nation);
    if (this.activeDrawer === 'chat') return this.renderChatDrawer(state);
    if (this.activeDrawer === 'tech') return this.renderTechDrawer(state, nation);
    if (this.activeDrawer === 'rankings') return this.renderRankingsDrawer(state, nation);
    if (this.activeDrawer === 'log') return this.renderLogDrawer(state);
    return '';
  }

  renderChatDrawer(state) {
    const room = this.ctrl.mpRoom;
    if (!room) return '';
    return `
      <aside class="side-drawer">
        <div class="panel-header">
          <div class="panel-title">💬 ODA SOHBETİ — ${escapeHtml(room.code)}</div>
          <div style="display:flex;gap:5px">
            <button class="btn btn-sm btn-danger" id="btn-mp-leave-ingame">Odadan Çık</button>
            <button class="btn btn-sm" id="btn-close-drawer">✕</button>
          </div>
        </div>
        <div class="drawer-body">
          <div style="font-size:11px;color:var(--text-muted)">
            ${room.onlineCount}/${room.players.length} oyuncu çevrimiçi • ${room.botCount} ülke Yapay Zeka Bot • Hazır: <b style="color:var(--green)">${room.readyCount}/${room.onlineCount}</b>
          </div>
          <div style="display:flex;flex-direction:column;gap:4px;max-height:150px;overflow-y:auto">
            ${room.players
              .map((pl) => {
                const n = state.nations[pl.nationId];
                return `
                  <div class="mp-player-row">
                    <div style="display:flex;align-items:center;gap:6px">
                      <span class="online-dot ${pl.online ? 'on' : 'off'}"></span>
                      <span class="flag-sm"><img src="${getFlagDataUrl(pl.nationId || 'TUR')}" alt="" /></span>
                      <b>${escapeHtml(pl.nickname)}</b>
                      <span style="font-size:10.5px;color:var(--text-muted)">(${escapeHtml(n?.name || pl.nationId)})</span>
                    </div>
                    <span style="font-size:10.5px;color:${pl.ready ? 'var(--green)' : pl.online ? 'var(--text-muted)' : 'var(--amber)'}">
                      ${pl.ready ? '✓ Hazır' : pl.online ? 'Planlıyor' : '🤖 Bot'}
                    </span>
                  </div>`;
              })
              .join('')}
          </div>

          <div class="chat-feed tall">
            ${(room.chat || [])
              .map(
                (m) =>
                  `<div class="chat-msg ${m.sender === 'Sistem' ? 'sys' : ''}">
                    ${m.sender === 'Sistem' ? escapeHtml(m.text) : `<b>${escapeHtml(m.sender)}:</b> ${escapeHtml(m.text)}`}
                  </div>`
              )
              .join('')}
          </div>

          <div class="chat-input-row">
            <input type="text" class="search-input" id="ingame-chat-input" placeholder="Odaya mesaj yaz..." maxlength="240" />
            <button class="btn btn-sm btn-gold" id="btn-ingame-chat-send">Gönder</button>
          </div>
        </div>
      </aside>
    `;
  }

  renderCitiesDrawer(state, nation) {
    const q = this.citySearch.trim().toLocaleLowerCase('tr-TR');
    const pool = state.provinces
      .filter((p) => {
        if (this.cityFilterOwnOnly && p.ownerId !== nation.id) return false;
        if (!q) return true;
        const ownerName = (state.nations[p.ownerId]?.name || '').toLocaleLowerCase('tr-TR');
        return p.name.toLocaleLowerCase('tr-TR').includes(q) || ownerName.includes(q);
      })
      .sort((a, b) => {
        const ownA = a.ownerId === nation.id ? 1 : 0;
        const ownB = b.ownerId === nation.id ? 1 : 0;
        if (ownA !== ownB) return ownB - ownA;
        if (a.isCapital !== b.isCapital) return a.isCapital ? -1 : 1;
        return b.population - a.population;
      });

    const shown = pool.slice(0, 90);
    const ownCount = state.provinces.filter((p) => p.ownerId === nation.id).length;

    return `
      <aside class="side-drawer">
        <div class="panel-header">
          <div class="panel-title">🔍 İDARİ ŞEHİR ARAMA (${fmt(state.provinces.length)})</div>
          <button class="btn btn-sm" id="btn-close-drawer">✕</button>
        </div>
        <div class="drawer-body">
          <input type="text" class="search-input" id="city-search" placeholder="Şehir veya ülke ara (örn: İstanbul, Tokyo, Milano)..." value="${escapeHtml(this.citySearch)}" />
          <div style="display:flex;gap:6px">
            <button class="btn btn-sm ${!this.cityFilterOwnOnly ? 'active' : ''}" id="btn-city-all" style="flex:1">Tüm Harita (${fmt(state.provinces.length)})</button>
            <button class="btn btn-sm ${this.cityFilterOwnOnly ? 'active' : ''}" id="btn-city-own" style="flex:1">${escapeHtml(nation.name)} (${ownCount})</button>
          </div>
          <div style="font-size:11px;color:var(--text-muted)">${fmt(pool.length)} eşleşme ${pool.length > 90 ? '(ilk 90 gösteriliyor)' : ''}</div>
          <div style="display:flex;flex-direction:column;gap:4px">
            ${shown
              .map((p) => {
                const owner = state.nations[p.ownerId];
                const t = getTerrain(p.terrain);
                return `
                  <div class="nation-list-row ${p.id === state.selectedProvinceId ? 'selected' : ''}" data-jump-city="${p.id}">
                    <div style="display:flex;align-items:center;gap:8px;min-width:0">
                      <span class="flag-sm"><img src="${getFlagDataUrl(p.ownerId)}" alt="" /></span>
                      <div style="min-width:0">
                        <div style="font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${p.isCapital ? '★ ' : ''}${escapeHtml(p.name)}</div>
                        <div style="font-size:10.5px;color:var(--text-muted)">${escapeHtml(owner?.name || p.ownerId)} • ${t.icon} ${t.name}</div>
                      </div>
                    </div>
                    <div style="text-align:right;font-size:10.5px;flex-shrink:0">
                      <div style="color:var(--gold-bright);font-weight:700">👥 ${fmtCompactPop(p.population)}</div>
                      <div style="color:var(--text-muted)">⚔️ ${fmt(p.army)}</div>
                    </div>
                  </div>`;
              })
              .join('')}
          </div>
        </div>
      </aside>
    `;
  }

  renderDiplomacyDrawer(state, nation) {
    const aliveForeign = Object.values(state.nations)
      .filter((n) => n.alive && n.id !== nation.id)
      .sort((a, b) => {
        const wa = areAtWar(state, nation.id, a.id) ? 1 : 0;
        const wb = areAtWar(state, nation.id, b.id) ? 1 : 0;
        if (wa !== wb) return wb - wa;
        return a.name.localeCompare(b.name, 'tr');
      });

    if (!this.diploTargetId || !state.nations[this.diploTargetId]?.alive || this.diploTargetId === nation.id) {
      this.diploTargetId = aliveForeign[0]?.id || null;
    }

    const target = this.diploTargetId ? state.nations[this.diploTargetId] : null;
    const rec = target ? getRelationRecord(state, nation.id, target.id) : null;
    const tStats = target ? getNationStats(state, target.id) : null;
    const ws = target && rec?.atWar ? calculateWarScore(state, nation.id, target.id) : null;
    const humanOwner = target ? this.ctrl.mpRoom?.players?.find((pl) => pl.nationId === target.id) : null;

    const query = this.diploSearch.trim().toLowerCase();
    const filteredList = aliveForeign.filter((n) => !query || n.name.toLowerCase().includes(query));

    return `
      <aside class="side-drawer">
        <div class="panel-header">
          <div class="panel-title">🤝 DİPLOMASİ</div>
          <button class="btn btn-sm" id="btn-close-drawer">✕</button>
        </div>
        <div class="drawer-body">
          ${
            target
              ? `
            <div class="diplo-card">
              <div class="diplo-head">
                <div style="display:flex;align-items:center;gap:9px">
                  <div class="flag-box"><img src="${getFlagDataUrl(target.id)}" alt="" /></div>
                  <div>
                    <div class="diplo-name">${escapeHtml(target.name)}</div>
                    <div style="font-size:11px;color:var(--text-muted)">${humanOwner ? `👤 ${escapeHtml(humanOwner.nickname)} • ` : '🤖 Bot • '}${tStats.provincesCount} Eyalet • ⚔️ ${fmt(tStats.army)}</div>
                  </div>
                </div>
                <div style="text-align:right">
                  <div style="font-size:10px;color:var(--text-muted)">İlişki</div>
                  <div style="font-size:15px;font-weight:800;color:${rec.relation >= 20 ? 'var(--green)' : rec.relation <= -20 ? 'var(--red)' : 'var(--gold-bright)'}">${rec.relation > 0 ? '+' : ''}${Math.round(rec.relation)}</div>
                </div>
              </div>

              <div class="diplo-tags">
                ${rec.atWar ? `<span class="tag war">⚔️ Savaşta (Skor: ${ws.score > 0 ? '+' : ''}${ws.score}%)</span>` : ''}
                ${rec.alliance ? `<span class="tag ally">🛡️ Müttefik</span>` : ''}
                ${rec.nonAggression > 0 ? `<span class="tag pact">🕊️ Saldırmazlık (${rec.nonAggression} tur)</span>` : ''}
                ${rec.truce > 0 ? `<span class="tag truce">⏳ Ateşkes (${rec.truce} tur)</span>` : ''}
              </div>

              <div class="diplo-actions">
                ${
                  rec.atWar
                    ? `<button class="btn btn-gold" style="grid-column:span 2" data-diplo-action="peace">🕊️ Barış Müzakeresi Aç (${ws.starsAvailable}★)</button>`
                    : `<button class="btn btn-danger" data-diplo-action="war" ${rec.truce > 0 || rec.alliance || rec.nonAggression > 0 ? 'disabled' : ''}>⚔️ Savaş İlan Et (1 DP)</button>`
                }
                <button class="btn" data-diplo-action="improve" ${rec.atWar ? 'disabled' : ''}>🤝 İlişki Geliştir (0.6 DP)</button>
                <button class="btn" data-diplo-action="insult">💢 Hakaret Et (0.4 DP)</button>
                <button class="btn" data-diplo-action="nap" ${rec.atWar || rec.nonAggression > 0 ? 'disabled' : ''}>📜 Saldırmazlık (0.8 DP)</button>
                ${
                  rec.alliance
                    ? `<button class="btn btn-danger" data-diplo-action="break-ally">💔 İttifakı Boz</button>`
                    : `<button class="btn btn-success" data-diplo-action="ally" ${rec.atWar ? 'disabled' : ''}>🛡️ İttifak Kur (1.2 DP)</button>`
                }
                <button class="btn" style="grid-column:span 2" data-diplo-action="focus">📍 Haritada Göster</button>
              </div>
            </div>`
              : ''
          }

          <input type="text" class="search-input" id="diplo-search" placeholder="Ülke ara..." value="${escapeHtml(this.diploSearch)}" />

          <div style="display:flex;flex-direction:column;gap:4px">
            ${filteredList
              .map((n) => {
                const r = getRelationRecord(state, nation.id, n.id);
                const pl = this.ctrl.mpRoom?.players?.find((p) => p.nationId === n.id);
                const statusBadge = r.atWar
                  ? '<span class="tag war">Savaş</span>'
                  : r.alliance
                    ? '<span class="tag ally">Müttefik</span>'
                    : r.truce > 0
                      ? `<span class="tag truce">${r.truce}t</span>`
                      : `<span style="font-size:11px;color:${r.relation >= 20 ? 'var(--green)' : r.relation <= -20 ? 'var(--red)' : 'var(--text-muted)'}">${r.relation > 0 ? '+' : ''}${Math.round(r.relation)}</span>`;
                return `
                  <div class="nation-list-row ${n.id === this.diploTargetId ? 'selected' : ''}" data-select-diplo="${n.id}">
                    <div style="display:flex;align-items:center;gap:8px">
                      <span class="flag-sm"><img src="${getFlagDataUrl(n.id)}" alt="" /></span>
                      <span style="font-weight:600">${escapeHtml(n.name)}${pl ? ` <span style="color:var(--green);font-size:10px">(${escapeHtml(pl.nickname)})</span>` : ''}</span>
                    </div>
                    ${statusBadge}
                  </div>`;
              })
              .join('')}
          </div>
        </div>
      </aside>
    `;
  }

  renderTechDrawer(state, nation) {
    return `
      <aside class="side-drawer">
        <div class="panel-header">
          <div class="panel-title">🔬 TEKNOLOJİ & GELİŞİM</div>
          <button class="btn btn-sm" id="btn-close-drawer">✕</button>
        </div>
        <div class="drawer-body">
          <div class="diplo-card">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <div>
                <div style="font-size:11px;color:var(--text-muted)">Teknoloji Seviyesi</div>
                <div style="font-family:var(--font-display);font-size:22px;font-weight:800;color:var(--gold-bright)">${nation.techLevel.toFixed(2)}</div>
              </div>
              <div style="text-align:right">
                <div style="font-size:11px;color:var(--text-muted)">Kullanılabilir Puan</div>
                <div style="font-size:22px;font-weight:800;color:var(--green)">${nation.techPoints}</div>
              </div>
            </div>
            <div style="margin-top:8px;height:7px;background:rgba(255,255,255,0.1);border-radius:99px;overflow:hidden">
              <div style="width:${Math.min(100, nation.techProgress)}%;height:100%;background:linear-gradient(90deg,#3a86e8,#7ac7ff)"></div>
            </div>
            <div style="font-size:10.5px;color:var(--text-muted);margin-top:4px">Sonraki seviye ilerlemesi: %${Math.round(nation.techProgress)}</div>
          </div>

          ${TECH_BRANCHES.map((tb) => {
            const lvl = nation.techBonus[tb.id] || 0;
            return `
              <div class="diplo-card" style="display:flex;align-items:center;justify-content:space-between;gap:10px">
                <div>
                  <div style="font-weight:700">${tb.icon} ${tb.name} <span style="color:var(--gold-bright)">(${lvl}/10)</span></div>
                  <div style="font-size:11px;color:var(--text-muted);margin-top:2px">${tb.desc}</div>
                </div>
                <button class="btn btn-sm btn-gold" data-tech-branch="${tb.id}" ${nation.techPoints <= 0 || lvl >= 10 ? 'disabled' : ''}>+1</button>
              </div>`;
          }).join('')}
        </div>
      </aside>
    `;
  }

  renderRankingsDrawer(state, nation) {
    const rows = Object.values(state.nations)
      .filter((n) => n.alive)
      .map((n) => {
        const s = getNationStats(state, n.id);
        const score = Math.round(s.economy / 500 + s.population / 65000 + s.army / 40 + s.provincesCount * 8);
        return { nation: n, stats: s, score };
      })
      .sort((a, b) => b.score - a.score);

    return `
      <aside class="side-drawer">
        <div class="panel-header">
          <div class="panel-title">🏆 DÜNYA GÜÇ SIRALAMASI</div>
          <button class="btn btn-sm" id="btn-close-drawer">✕</button>
        </div>
        <div class="drawer-body">
          ${rows
            .map(
              (r, i) => `
              <div class="nation-list-row ${r.nation.id === nation.id ? 'selected' : ''}" data-focus-nation="${r.nation.id}">
                <div style="display:flex;align-items:center;gap:8px">
                  <span style="width:24px;font-weight:800;color:var(--gold-bright)">#${i + 1}</span>
                  <span class="flag-sm"><img src="${getFlagDataUrl(r.nation.id)}" alt="" /></span>
                  <div>
                    <div style="font-weight:700">${escapeHtml(r.nation.name)}</div>
                    <div style="font-size:10.5px;color:var(--text-muted)">${r.stats.provincesCount} eyalet • ⚔️ ${fmt(r.stats.army)} • 👥 ${fmtCompactPop(r.stats.population)}</div>
                  </div>
                </div>
                <div style="font-weight:800;color:var(--gold-bright)">${fmt(r.score)}</div>
              </div>`
            )
            .join('')}
        </div>
      </aside>
    `;
  }

  renderLogDrawer(state) {
    return `
      <aside class="side-drawer">
        <div class="panel-header">
          <div class="panel-title">📜 SAVAŞ & DİPLOMASİ GÜNLÜĞÜ</div>
          <button class="btn btn-sm" id="btn-close-drawer">✕</button>
        </div>
        <div class="drawer-body">
          ${
            state.eventLog.length === 0
              ? '<div style="color:var(--text-muted)">Henüz kayıt yok.</div>'
              : state.eventLog
                  .map(
                    (ev) => `
                <div class="diplo-card" style="padding:8px 10px">
                  <div style="font-size:10px;color:var(--gold);margin-bottom:2px">${ev.icon} ${ev.date} (Tur ${ev.turn})</div>
                  <div style="font-size:12px;line-height:1.4">${escapeHtml(ev.text)}</div>
                </div>`
                  )
                  .join('')
          }
        </div>
      </aside>
    `;
  }

  // ---------- PEACE TREATY MODAL ----------
  renderPeaceModal(state) {
    const pm = this.peaceModal;
    const player = state.nations[state.playerNationId];
    const enemy = state.nations[pm.targetId];
    if (!enemy?.alive) return '';

    const enemyProvs = state.provinces
      .filter((p) => p.ownerId === enemy.id)
      .sort((a, b) => {
        const occA = a.controllerId === player.id ? 1 : 0;
        const occB = b.controllerId === player.id ? 1 : 0;
        if (occA !== occB) return occB - occA;
        return b.economy - a.economy;
      });

    const evalRes = evaluatePeaceTreaty(state, player.id, enemy.id, [...pm.demandedIds], pm.warReparations);
    const ws = calculateWarScore(state, player.id, enemy.id);

    return `
      <div class="peace-modal">
        <div class="panel-header">
          <div class="panel-title">🕊️ BARIŞ ANTLAŞMASI — ${escapeHtml(enemy.name)}</div>
          <button class="btn btn-sm" id="btn-close-peace">✕</button>
        </div>

        <div class="peace-score-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
            <div style="display:flex;align-items:center;gap:6px;font-weight:700">
              <span class="flag-sm"><img src="${getFlagDataUrl(player.id)}" alt="" /></span>
              <span>Savaş Skoru: <b style="color:${ws.score >= 0 ? 'var(--green)' : 'var(--red)'}">${ws.score > 0 ? '+' : ''}${ws.score}%</b></span>
            </div>
            <div style="font-weight:800;color:var(--gold-bright)">
              ★ ${evalRes.starsCost} / ${evalRes.starsAvailable >= 999 ? '∞' : evalRes.starsAvailable} Yıldız
            </div>
          </div>
          <div style="font-size:11px;color:var(--text-muted)">
            İşgal ettiğiniz düşman eyaletleri: <b>${ws.bOccupiedCount} / ${ws.bTotalCount}</b> • Eyaletleri listeden veya <b>haritadan tıklayın</b>.
          </div>
        </div>

        <div class="peace-prov-list">
          ${enemyProvs
            .map((p) => {
              const isOcc = p.controllerId === player.id;
              const cost = getProvinceWarCost(p, player.id, enemyProvs.length);
              const demanded = pm.demandedIds.has(p.id);
              return `
                <div class="peace-prov-row ${demanded ? 'demanded' : ''}" data-peace-prov="${p.id}">
                  <div>
                    <div style="font-weight:700">${demanded ? '✅ ' : ''}${p.isCapital ? '★ ' : ''}${escapeHtml(p.name)}</div>
                    <div style="font-size:10.5px;color:var(--text-muted)">
                      ${isOcc ? '<span style="color:var(--green)">İşgaliniz Altında</span>' : '<span style="color:#ff9494">İşgal Edilmedi</span>'}
                      • Eko: ${fmt(p.economy)} • Nüfus: ${fmt(p.population)}
                    </div>
                  </div>
                  <div style="font-weight:800;color:var(--gold-bright)">${cost}★</div>
                </div>`;
            })
            .join('')}
        </div>

        <div class="peace-footer">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-size:12px">
            <input type="checkbox" id="chk-war-rep" ${pm.warReparations ? 'checked' : ''} />
            <span>💰 Savaş Tazminatı (12 tur boyunca gelirinin %14'ü) — <b>10★</b></span>
          </label>
          <div style="font-size:11.5px;color:${evalRes.accepted ? 'var(--green)' : '#ff8c8c'};font-weight:600">
            ${evalRes.accepted ? '✓' : '✕'} ${escapeHtml(evalRes.reason)}
          </div>
          <div style="display:flex;gap:8px">
            <button class="btn" id="btn-peace-clear" style="flex:1">Talepleri Temizle</button>
            <button class="btn btn-gold" id="btn-peace-sign" style="flex:2" ${!evalRes.accepted ? 'disabled' : ''}>
              🕊️ Antlaşmayı İmzala (${pm.demandedIds.size} Eyalet)
            </button>
          </div>
        </div>
      </div>
    `;
  }

  renderZoomControls() {
    return `
      <div class="zoom-controls">
        <button class="zoom-btn" id="btn-zoom-in" title="Yakınlaştır">+</button>
        <button class="zoom-btn" id="btn-zoom-out" title="Uzaklaştır">−</button>
        <button class="zoom-btn" id="btn-zoom-fit" title="Haritayı Sığdır">⌖</button>
      </div>
    `;
  }

  // ---------- EVENT BINDINGS ----------
  bindStartEvents() {
    this.root.querySelectorAll('[data-start-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.startTab = btn.dataset.startTab;
        if (this.startTab === 'multi') this.ctrl.refreshPublicRooms();
        this.render();
      });
    });

    // Single-player events
    this.root.querySelectorAll('[data-scenario]').forEach((el) => {
      el.addEventListener('click', () => this.ctrl.changeScenario(el.dataset.scenario));
    });
    this.root.querySelectorAll('[data-pick-nation]').forEach((el) => {
      el.addEventListener('click', () => this.ctrl.selectStartingNation(el.dataset.pickNation));
    });
    this.root.querySelector('#btn-start-game')?.addEventListener('click', () => this.ctrl.startGame(false));
    this.root.querySelector('#btn-start-tutorial')?.addEventListener('click', () => this.ctrl.startGame(true));

    // Multiplayer form events
    const nickIn = this.root.querySelector('#mp-nickname');
    const joinIn = this.root.querySelector('#mp-join-code');
    const createIn = this.root.querySelector('#mp-create-code');
    const maxSlider = this.root.querySelector('#mp-max-players');
    const secSel = this.root.querySelector('#mp-turn-sec');
    const hotChk = this.root.querySelector('#mp-hot-join');

    nickIn?.addEventListener('input', () => { this.mpForm.nickname = nickIn.value; });
    joinIn?.addEventListener('input', () => { this.mpForm.joinCode = joinIn.value.toUpperCase(); });
    createIn?.addEventListener('input', () => { this.mpForm.createCode = createIn.value.toUpperCase(); });
    maxSlider?.addEventListener('input', () => {
      this.mpForm.maxPlayers = Number(maxSlider.value);
      const v = this.root.querySelector('#mp-max-val');
      if (v) v.textContent = `${this.mpForm.maxPlayers} Oyuncu (Min sınır yok)`;
    });
    secSel?.addEventListener('change', () => { this.mpForm.turnSeconds = Number(secSel.value); });
    hotChk?.addEventListener('change', () => { this.mpForm.hotJoin = hotChk.checked; });

    this.root.querySelector('#btn-mp-create')?.addEventListener('click', () => {
      this.ctrl.createMultiplayerRoom({
        nickname: this.mpForm.nickname,
        code: this.mpForm.createCode,
        maxPlayers: this.mpForm.maxPlayers,
        turnSeconds: this.mpForm.turnSeconds,
        scenarioId: this.ctrl.state.scenarioId,
        hotJoin: this.mpForm.hotJoin,
      });
    });

    this.root.querySelector('#btn-mp-join')?.addEventListener('click', () => {
      if (!this.mpForm.joinCode.trim()) {
        this.toast('Lütfen bir oda kodu girin (örn: QWERTY).', 'error');
        return;
      }
      this.ctrl.joinMultiplayerRoom({
        nickname: this.mpForm.nickname,
        code: this.mpForm.joinCode,
      });
    });

    this.root.querySelectorAll('[data-quick-join]').forEach((row) => {
      row.addEventListener('click', () => {
        this.ctrl.joinMultiplayerRoom({
          nickname: this.mpForm.nickname,
          code: row.dataset.quickJoin,
        });
      });
    });
  }

  bindLobbyEvents() {
    this.root.querySelector('#btn-lobby-leave')?.addEventListener('click', () => this.ctrl.leaveMultiplayerRoom());
    this.root.querySelector('#btn-copy-code')?.addEventListener('click', () => {
      const code = this.ctrl.mpRoom?.code || '';
      navigator.clipboard?.writeText(code).catch(() => {});
      this.toast(`"${code}" oda kodu kopyalandı!`, 'success');
    });

    const maxSlider = this.root.querySelector('#lobby-max-players');
    maxSlider?.addEventListener('change', () => {
      this.ctrl.updateLobbySettings({ maxPlayers: Number(maxSlider.value) });
    });

    const chatInput = this.root.querySelector('#lobby-chat-input');
    const sendLobbyChat = () => {
      if (!chatInput?.value.trim()) return;
      this.ctrl.sendChat(chatInput.value);
      chatInput.value = '';
    };
    this.root.querySelector('#btn-lobby-chat-send')?.addEventListener('click', sendLobbyChat);
    chatInput?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendLobbyChat();
    });

    this.root.querySelector('#btn-mp-start-game')?.addEventListener('click', () => this.ctrl.startMultiplayerGame());

    const feed = this.root.querySelector('#lobby-chat-feed');
    if (feed) feed.scrollTop = feed.scrollHeight;
  }

  bindGameplayEvents() {
    const state = this.ctrl.state;
    const nation = state.nations[state.playerNationId];

    // Auto Conquest & Victory modal
    this.root.querySelector('#btn-auto-conquest')?.addEventListener('click', () => this.ctrl.toggleAutoConquest());
    this.root.querySelector('#btn-stop-auto')?.addEventListener('click', () => this.ctrl.stopAutoConquest());
    this.root.querySelector('#btn-dismiss-victory')?.addEventListener('click', () => {
      this.ctrl.victoryBannerDismissed = true;
      this.render();
    });

    // Tutorial card events
    this.root.querySelector('#btn-toggle-tutorial')?.addEventListener('click', () => {
      if (this.ctrl.tutorial.active) this.ctrl.tutorial.stop(false);
      else this.ctrl.tutorial.start();
    });
    this.root.querySelector('#btn-tut-close')?.addEventListener('click', () => this.ctrl.tutorial.stop(false));
    this.root.querySelector('#btn-tut-prev')?.addEventListener('click', () => this.ctrl.tutorial.prev());
    this.root.querySelector('#btn-tut-next')?.addEventListener('click', () => this.ctrl.tutorial.next());

    // Top bar
    this.root.querySelector('#btn-focus-capital')?.addEventListener('click', () => {
      if (nation.capitalId >= 0) {
        state.selectedProvinceId = nation.capitalId;
        this.ctrl.renderer.focusProvince(nation.capitalId, 3.6);
        this.render();
      }
    });

    this.root.querySelectorAll('[data-open-drawer]').forEach((el) => {
      el.addEventListener('click', () => {
        const name = el.dataset.openDrawer;
        this.activeDrawer = this.activeDrawer === name ? null : name;
        if (this.activeDrawer === 'chat') this.ctrl.unreadChat = 0;
        if (this.activeDrawer === 'diplomacy') this.ctrl.tutorial.notifyAction('open_diplomacy');
        if (this.activeDrawer) this.closePeaceModal();
        this.render();
      });
    });

    this.root.querySelector('#btn-next-turn')?.addEventListener('click', () => this.ctrl.nextTurn());

    // Budget panel toggle & smooth live sliders
    this.root.querySelector('#btn-toggle-budget')?.addEventListener('click', () => {
      this.budgetCollapsed = !this.budgetCollapsed;
      this.render();
    });

    this.root.querySelectorAll('[data-budget-slider]').forEach((input) => {
      input.addEventListener('input', () => {
        const key = input.dataset.budgetSlider;
        const pct = Number(input.value);
        nation.sliders[key] = pct / 100;
        const fin = computeNationEconomyPreview(state, nation.id);
        nation.lastTurnIncome = fin;

        const valEl = this.root.querySelector(`#val-${key}`);
        if (valEl) valEl.textContent = `%${pct}`;
        const taxIncEl = this.root.querySelector('#sub-tax-inc');
        if (taxIncEl) taxIncEl.textContent = `+${fmt(fin.taxIncome)}`;
        const goodsEl = this.root.querySelector('#sub-goods-cost');
        if (goodsEl) goodsEl.textContent = `-${fmt(fin.goodsCost)}`;
        const invEl = this.root.querySelector('#sub-inv-cost');
        if (invEl) invEl.textContent = `-${fmt(fin.investmentCost)}`;
        const resEl = this.root.querySelector('#sub-res-cost');
        if (resEl) resEl.textContent = `-${fmt(fin.researchCost)}`;
        const resGainEl = this.root.querySelector('#sub-res-gain');
        if (resGainEl) resGainEl.textContent = `+${fin.researchGain} / tur`;

        const sign = fin.netIncome >= 0 ? '+' : '';
        const topNet = this.root.querySelector('#hud-net-income');
        if (topNet) {
          topNet.textContent = `(${sign}${fmt(fin.netIncome)})`;
          topNet.className = `res-delta ${fin.netIncome >= 0 ? 'pos' : 'neg'}`;
        }
        const sumNet = this.root.querySelector('#sum-net-income');
        if (sumNet) {
          sumNet.textContent = `${sign}${fmt(fin.netIncome)}`;
          sumNet.style.color = fin.netIncome >= 0 ? 'var(--green)' : 'var(--red)';
        }
        const sumHappy = this.root.querySelector('#sum-happy-delta');
        if (sumHappy) {
          sumHappy.textContent = `${fin.happinessDelta >= 0 ? '+' : ''}${fin.happinessDelta}/tur`;
          sumHappy.style.color = fin.happinessDelta >= 0 ? 'var(--green)' : 'var(--red)';
        }
      });
      input.addEventListener('change', () => {
        this.ctrl.doSetSliders({ ...nation.sliders });
      });
    });

    // Map modes
    this.root.querySelectorAll('[data-map-mode]').forEach((el) => {
      el.addEventListener('click', () => {
        this.ctrl.renderer.mapMode = el.dataset.mapMode;
        this.render();
      });
    });

    // Cancel planned order
    this.root.querySelectorAll('[data-cancel-order]').forEach((el) => {
      el.addEventListener('click', () => {
        this.ctrl.doCancelMove(Number(el.dataset.cancelOrder));
        this.render();
      });
    });

    // Incoming offers
    this.root.querySelectorAll('[data-accept-offer]').forEach((el) => {
      el.addEventListener('click', () => this.ctrl.doRespondOffer(Number(el.dataset.acceptOffer), true));
    });
    this.root.querySelectorAll('[data-reject-offer]').forEach((el) => {
      el.addEventListener('click', () => this.ctrl.doRespondOffer(Number(el.dataset.rejectOffer), false));
    });

    // Move mode cancel
    this.root.querySelector('#btn-cancel-move-mode')?.addEventListener('click', () => this.exitMoveMode());

    // Bottom province actions
    this.root.querySelector('#btn-open-recruit')?.addEventListener('click', () => {
      const pid = state.selectedProvinceId;
      const maxR = getMaxRecruitable(state, nation.id, pid);
      this.activePopover = { type: 'recruit', provId: pid, count: Math.max(1, Math.round(maxR * 0.5)) };
      this.exitMoveMode();
      this.render();
    });
    this.root.querySelector('#btn-start-move')?.addEventListener('click', () => this.enterMoveMode(state.selectedProvinceId));
    this.root.querySelector('#btn-open-build')?.addEventListener('click', () => {
      this.activePopover = { type: 'build', provId: state.selectedProvinceId };
      this.exitMoveMode();
      this.render();
    });
    this.root.querySelector('#btn-prov-invest')?.addEventListener('click', () => {
      const res = this.ctrl.doInvest(state.selectedProvinceId);
      if (!res.async) {
        if (res.ok) this.toast(`Yatırım yapıldı! Eyalet ekonomisi +${fmt(res.gain)} arttı.`, 'success');
        else this.toast(res.error, 'error');
        this.render();
      }
    });
    this.root.querySelector('#btn-prov-assimilate')?.addEventListener('click', () => {
      const res = this.ctrl.doAssimilate(state.selectedProvinceId);
      if (!res.async) {
        if (res.ok) this.toast('Asimilasyon başlatıldı! İstikrar +12% arttı.', 'success');
        else this.toast(res.error, 'error');
        this.render();
      }
    });

    // Foreign quick actions
    this.root.querySelector('#btn-foreign-diplo')?.addEventListener('click', (e) => {
      this.diploTargetId = e.currentTarget.dataset.nation;
      this.activeDrawer = 'diplomacy';
      this.ctrl.tutorial.notifyAction('open_diplomacy');
      this.render();
    });
    this.root.querySelector('#btn-quick-war')?.addEventListener('click', (e) => {
      const tid = e.currentTarget.dataset.nation;
      const res = this.ctrl.doDiploAction('war', tid);
      if (!res.async) {
        if (res.ok) this.toast(`${state.nations[tid]?.name} devletine SAVAŞ İLAN EDİLDİ!`, 'error');
        else this.toast(res.error, 'error');
        this.render();
      }
    });
    this.root.querySelector('#btn-open-peace')?.addEventListener('click', (e) => {
      this.openPeaceModal(e.currentTarget.dataset.nation);
    });

    // Popover close
    const closePop = () => {
      this.activePopover = null;
      this.render();
    };
    this.root.querySelector('#btn-close-popover')?.addEventListener('click', closePop);
    this.root.querySelector('#btn-close-popover-2')?.addEventListener('click', closePop);

    // Recruit popover
    const recSlider = this.root.querySelector('#slider-recruit');
    if (recSlider && this.activePopover?.type === 'recruit') {
      const unitCost = getRecruitUnitCost(state, this.activePopover.provId);
      const syncRecruit = (val) => {
        this.activePopover.count = val;
        const vEl = this.root.querySelector('#pop-recruit-val');
        const gEl = this.root.querySelector('#pop-recruit-gold');
        if (vEl) vEl.textContent = `${fmt(val)} asker`;
        if (gEl) gEl.textContent = fmt(Math.round(val * unitCost));
      };
      recSlider.addEventListener('input', () => syncRecruit(Number(recSlider.value)));
      this.root.querySelectorAll('[data-rec-pct]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const v = Math.max(1, Math.round(Number(recSlider.max) * Number(btn.dataset.recPct)));
          recSlider.value = v;
          syncRecruit(v);
        });
      });
      this.root.querySelector('#btn-confirm-recruit')?.addEventListener('click', () => {
        const res = this.ctrl.doRecruit(this.activePopover.provId, this.activePopover.count);
        if (res.async) {
          this.activePopover = null;
          this.render();
        } else if (res.ok) {
          this.toast(`${fmt(res.amount)} asker basıldı! (-${fmt(res.goldCost)} altın)`, 'success');
          this.activePopover = null;
          this.render();
        } else {
          this.toast(res.error, 'error');
        }
      });
    }

    // Move popover
    const moveSlider = this.root.querySelector('#slider-move');
    if (moveSlider && this.activePopover?.type === 'move') {
      const avail = Number(moveSlider.max);
      const syncMove = (val) => {
        this.activePopover.count = val;
        const vEl = this.root.querySelector('#pop-move-val');
        if (vEl) vEl.textContent = `${fmt(val)} / ${fmt(avail)} asker`;
      };
      moveSlider.addEventListener('input', () => syncMove(Number(moveSlider.value)));
      this.root.querySelectorAll('[data-move-pct]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const v = Math.max(1, Math.round(avail * Number(btn.dataset.movePct)));
          moveSlider.value = v;
          syncMove(v);
        });
      });
      this.root.querySelector('#btn-confirm-move')?.addEventListener('click', () => {
        const pop = this.activePopover;
        const res = this.ctrl.doPlanMove(pop.fromId, pop.toId, pop.count, pop.needsWar);
        if (res.async) {
          this.activePopover = null;
          this.render();
        } else if (res.ok) {
          this.toast(pop.needsWar ? 'Savaş ilan edildi ve saldırı emri planlandı!' : 'Ordu hareketi planlandı!', 'success');
          this.activePopover = null;
          this.render();
        } else {
          this.toast(res.error, 'error');
        }
      });
    }

    // Build popover
    this.root.querySelectorAll('[data-build-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.activePopover?.type !== 'build') return;
        const bId = btn.dataset.buildId;
        const res = this.ctrl.doBuild(this.activePopover.provId, bId);
        if (!res.async) {
          if (res.ok) this.toast(`${BUILDINGS[bId].name} (Sv.${res.level}) inşa edildi!`, 'success');
          else this.toast(res.error, 'error');
          this.render();
        }
      });
    });

    // Side drawer close
    this.root.querySelector('#btn-close-drawer')?.addEventListener('click', () => {
      this.activeDrawer = null;
      this.render();
    });

    // In-game room chat drawer
    this.root.querySelector('#btn-mp-leave-ingame')?.addEventListener('click', () => this.ctrl.leaveMultiplayerRoom());
    const ingameChat = this.root.querySelector('#ingame-chat-input');
    const sendIngameChat = () => {
      if (!ingameChat?.value.trim()) return;
      this.ctrl.sendChat(ingameChat.value);
      ingameChat.value = '';
    };
    this.root.querySelector('#btn-ingame-chat-send')?.addEventListener('click', sendIngameChat);
    ingameChat?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendIngameChat();
    });

    // City search drawer
    const citySearch = this.root.querySelector('#city-search');
    if (citySearch) {
      citySearch.addEventListener('input', () => {
        this.citySearch = citySearch.value;
        const pos = citySearch.selectionStart;
        this.render();
        const nextInput = this.root.querySelector('#city-search');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(pos, pos);
        }
      });
    }
    this.root.querySelector('#btn-city-all')?.addEventListener('click', () => {
      this.cityFilterOwnOnly = false;
      this.render();
    });
    this.root.querySelector('#btn-city-own')?.addEventListener('click', () => {
      this.cityFilterOwnOnly = true;
      this.render();
    });
    this.root.querySelectorAll('[data-jump-city]').forEach((el) => {
      el.addEventListener('click', () => {
        const pid = Number(el.dataset.jumpCity);
        state.selectedProvinceId = pid;
        this.ctrl.renderer.focusProvince(pid, 4.2);
        this.render();
      });
    });

    // Diplomacy drawer
    const diploSearch = this.root.querySelector('#diplo-search');
    if (diploSearch) {
      diploSearch.addEventListener('input', () => {
        this.diploSearch = diploSearch.value;
        const pos = diploSearch.selectionStart;
        this.render();
        const nextInput = this.root.querySelector('#diplo-search');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(pos, pos);
        }
      });
    }
    this.root.querySelectorAll('[data-select-diplo]').forEach((el) => {
      el.addEventListener('click', () => {
        this.diploTargetId = el.dataset.selectDiplo;
        this.render();
      });
    });
    this.root.querySelectorAll('[data-diplo-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const act = btn.dataset.diploAction;
        const tid = this.diploTargetId;
        if (!tid) return;
        if (act === 'peace') {
          this.openPeaceModal(tid);
          return;
        }
        if (act === 'focus') {
          this.ctrl.renderer.focusNation(tid);
          return;
        }
        const res = this.ctrl.doDiploAction(act, tid);
        if (!res.async) {
          if (!res.ok || res.accepted === false) this.toast(res.error || 'İşlem başarısız.', 'error');
          else this.toast('Diplomatik işlem tamamlandı.', 'success');
          this.render();
        }
      });
    });

    // Tech drawer
    this.root.querySelectorAll('[data-tech-branch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = this.ctrl.doAllocTech(btn.dataset.techBranch);
        if (!res.async) {
          if (res.ok) this.toast('Teknoloji puanı harcandı!', 'success');
          else this.toast(res.error, 'error');
          this.render();
        }
      });
    });

    // Rankings drawer focus
    this.root.querySelectorAll('[data-focus-nation]').forEach((el) => {
      el.addEventListener('click', () => this.ctrl.renderer.focusNation(el.dataset.focusNation));
    });

    // Peace modal
    this.root.querySelector('#btn-close-peace')?.addEventListener('click', () => this.closePeaceModal());
    this.root.querySelectorAll('[data-peace-prov]').forEach((row) => {
      row.addEventListener('click', () => this.togglePeaceDemand(Number(row.dataset.peaceProv)));
    });
    this.root.querySelector('#chk-war-rep')?.addEventListener('change', (e) => {
      if (!this.peaceModal) return;
      this.peaceModal.warReparations = e.target.checked;
      this.render();
    });
    this.root.querySelector('#btn-peace-clear')?.addEventListener('click', () => {
      if (!this.peaceModal) return;
      this.peaceModal.demandedIds.clear();
      this.peaceModal.warReparations = false;
      this.render();
    });
    this.root.querySelector('#btn-peace-sign')?.addEventListener('click', () => {
      if (!this.peaceModal) return;
      const pm = this.peaceModal;
      const res = this.ctrl.doProposePeace(pm.targetId, [...pm.demandedIds], pm.warReparations);
      if (res.async) {
        this.closePeaceModal();
      } else if (res.ok) {
        this.toast(
          res.eliminated
            ? 'Tam Zafer! Düşman devlet tamamen ilhak edildi!'
            : res.annexedCount > 0
              ? `Barış imzalandı! ${res.annexedCount} eyalet sınırlarınıza katıldı.`
              : 'Beyaz Barış imzalandı.',
          'success'
        );
        this.closePeaceModal();
      } else {
        this.toast(res.error, 'error');
      }
    });

    // Zoom controls
    this.root.querySelector('#btn-zoom-in')?.addEventListener('click', () => this.ctrl.renderer.zoomBy(1.28));
    this.root.querySelector('#btn-zoom-out')?.addEventListener('click', () => this.ctrl.renderer.zoomBy(0.78));
    this.root.querySelector('#btn-zoom-fit')?.addEventListener('click', () => this.ctrl.renderer.fitTheater());
  }
}
