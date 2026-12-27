// On-Demand Dynamic Multiplayer Room Manager (2 to 137 flexible players + remaining AI bots)
// Shares the exact same core strategy engine (src/engine/*) authoritatively on the server!

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as topojson from 'topojson-client';
import { buildFallbackMapData } from '../src/data/fallbackMap.js';
import { createInitialGameState, computeNationEconomyPreview } from '../src/engine/gameState.js';
import {
  allocateTechPoint,
  assimilateProvince,
  buildStructure,
  cancelMoveOrder,
  investInProvince,
  planMoveOrder,
  recruitArmy,
  resolveTurn,
} from '../src/engine/turnEngine.js';
import {
  addEventLog,
  areAtWar,
  breakAlliance,
  declareWar,
  evaluatePeaceTreaty,
  executePeaceTreaty,
  getRelationRecord,
  improveRelations,
  insultNation,
  proposeAlliance,
  proposeNonAggression,
} from '../src/engine/diplomacy.js';
import { appendChatMessage, initDatabase, listSavedRooms, loadRoomRecord, saveRoomRecord } from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TOPO_PATH = path.resolve(__dirname, '..', 'public', 'data', 'provinces.topo.json');

let sharedMapData = null;

function getSharedMapData() {
  if (sharedMapData) return sharedMapData;
  try {
    const topo = JSON.parse(fs.readFileSync(TOPO_PATH, 'utf8'));
    const geo = topojson.feature(topo, topo.objects.provinces);
    sharedMapData = { topo: null, geo, source: topo.meta?.source || 'natural-earth-10m-oldworld-oceania' };
  } catch (err) {
    console.warn('[server] TopoJSON okunamadı, yedek harita kullanılıyor:', err.message);
    sharedMapData = { topo: null, geo: buildFallbackMapData(), source: 'builtin-fallback' };
  }
  return sharedMapData;
}

function sanitizeCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

function generateRoomCode(existingSet) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let tries = 0; tries < 50; tries++) {
    let code = '';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    if (!existingSet.has(code)) return code;
  }
  return `AOH${Math.floor(1000 + Math.random() * 9000)}`;
}

// Compact serialization (strips static GeoJSON geometry — clients already have it locally!)
export function serializeStateForStorage(state) {
  if (!state) return null;
  return JSON.stringify({
    scenarioId: state.scenarioId,
    scenarioName: state.scenarioName,
    turn: state.turn,
    year: state.year,
    month: state.month,
    monthsPerTurn: state.monthsPerTurn,
    bordersVersion: state.bordersVersion,
    mapDirtyVersion: state.mapDirtyVersion,
    orderSeq: state.orderSeq,
    offerSeq: state.offerSeq,
    eventSeq: state.eventSeq,
    provinces: state.provinces.map((p) => ({
      id: p.id,
      ownerId: p.ownerId,
      controllerId: p.controllerId,
      isCapital: p.isCapital,
      population: p.population,
      economy: p.economy,
      happiness: p.happiness,
      stability: p.stability,
      army: p.army,
      buildings: p.buildings,
      assimilating: p.assimilating,
    })),
    nations: state.nations,
    diplomacy: state.diplomacy,
    plannedOrders: state.plannedOrders,
    pendingOffers: state.pendingOffers,
    eventLog: state.eventLog.slice(0, 50),
  });
}

function restoreStateFromStorage(jsonText, scenarioId) {
  const mapData = getSharedMapData();
  const base = createInitialGameState(mapData, scenarioId || 'modern_2026', 'TUR');
  base.phase = 'planning';
  if (!jsonText) return base;
  const saved = JSON.parse(jsonText);
  base.turn = saved.turn;
  base.year = saved.year;
  base.month = saved.month;
  base.bordersVersion = saved.bordersVersion || 1;
  base.mapDirtyVersion = saved.mapDirtyVersion || 1;
  base.orderSeq = saved.orderSeq || 0;
  base.offerSeq = saved.offerSeq || 0;
  base.eventSeq = saved.eventSeq || 0;
  base.nations = saved.nations;
  base.diplomacy = saved.diplomacy || {};
  base.plannedOrders = saved.plannedOrders || [];
  base.pendingOffers = saved.pendingOffers || [];
  base.eventLog = saved.eventLog || [];
  for (const sp of saved.provinces) {
    const p = base.provinces[sp.id];
    if (!p) continue;
    p.ownerId = sp.ownerId;
    p.controllerId = sp.controllerId;
    p.isCapital = sp.isCapital;
    p.population = sp.population;
    p.economy = sp.economy;
    p.happiness = sp.happiness;
    p.stability = sp.stability;
    p.army = sp.army;
    p.buildings = sp.buildings;
    p.assimilating = sp.assimilating || 0;
  }
  return base;
}

// Build personalized state payload for a specific human player (hides other humans' secret plannedOrders!)
function buildPlayerSnapshot(room, playerToken) {
  const state = room.state;
  if (!state) return null;
  const me = room.players.get(playerToken);
  const myNationId = me?.nationId || 'TUR';

  return {
    turn: state.turn,
    year: state.year,
    month: state.month,
    bordersVersion: state.bordersVersion,
    mapDirtyVersion: state.mapDirtyVersion,
    playerNationId: myNationId,
    provinces: state.provinces.map((p) => [
      p.ownerId,
      p.controllerId,
      p.isCapital ? 1 : 0,
      p.population,
      p.economy,
      p.happiness,
      p.stability,
      p.army,
      p.buildings.farm || 0,
      p.buildings.workshop || 0,
      p.buildings.fort || 0,
      p.buildings.library || 0,
      p.buildings.armory || 0,
      p.buildings.tower || 0,
      p.assimilating || 0,
    ]),
    nations: state.nations,
    diplomacy: state.diplomacy,
    // Each player only sees their OWN secret planned orders during planning!
    plannedOrders: state.plannedOrders.filter((o) => o.nationId === myNationId),
    pendingOffers: state.pendingOffers.filter((o) => o.toId === myNationId || o.fromId === myNationId),
    eventLog: state.eventLog.slice(0, 45),
  };
}

export class RoomManager {
  constructor() {
    initDatabase();
    this.rooms = new Map(); // code -> room
    this.availableNations = null;
    this.initAvailableNations();

    // 1-second tick loop for active room turn timers & idle eviction
    this.timerHandle = setInterval(() => this.tickTimers(), 1000);
  }

  initAvailableNations() {
    const mapData = getSharedMapData();
    const set = new Set();
    for (const f of mapData.geo.features) {
      if (f.properties?.iso) set.add(f.properties.iso);
    }
    this.availableNations = [...set];
  }

  getRoomList() {
    const saved = listSavedRooms();
    const merged = new Map();
    for (const s of saved) {
      merged.set(s.code, {
        code: s.code,
        status: s.status,
        scenarioId: s.scenarioId,
        maxPlayers: s.maxPlayers,
        turnSeconds: s.turnSeconds,
        hotJoin: Boolean(s.hotJoin),
        turn: s.turn,
        playerCount: s.playerCount,
        onlineCount: 0,
        totalNations: this.availableNations.length,
      });
    }
    for (const [code, room] of this.rooms.entries()) {
      const onlineCount = [...room.players.values()].filter((p) => p.ws && p.ws.readyState === 1).length;
      merged.set(code, {
        code: room.code,
        status: room.status,
        scenarioId: room.scenarioId,
        maxPlayers: room.maxPlayers,
        turnSeconds: room.turnSeconds,
        hotJoin: room.hotJoin,
        turn: room.state?.turn || 1,
        playerCount: room.players.size,
        onlineCount,
        totalNations: this.availableNations.length,
      });
    }
    return [...merged.values()].sort((a, b) => b.onlineCount - a.onlineCount || b.playerCount - a.playerCount);
  }

  getOrHydrateRoom(rawCode) {
    const code = sanitizeCode(rawCode);
    if (!code) return null;
    if (this.rooms.has(code)) return this.rooms.get(code);

    const saved = loadRoomRecord(code);
    if (!saved) return null;

    const { row, players, chat } = saved;
    const room = {
      code: row.code,
      status: row.status, // 'lobby' | 'playing'
      scenarioId: row.scenario_id,
      maxPlayers: row.max_players,
      turnSeconds: row.turn_seconds,
      hotJoin: Boolean(row.hot_join),
      hostToken: row.host_token,
      createdAt: row.created_at,
      players: new Map(),
      chat: chat || [],
      state: row.status === 'playing' ? restoreStateFromStorage(row.state_json, row.scenario_id) : null,
      turnDeadline: null,
      lastActiveAt: Date.now(),
    };
    for (const pl of players) {
      room.players.set(pl.token, {
        token: pl.token,
        nickname: pl.nickname,
        nationId: pl.nation_id,
        ready: false,
        ws: null,
      });
    }
    this.rooms.set(code, room);
    return room;
  }

  pickUnclaimedNation(room, preferred = 'TUR') {
    const taken = new Set([...room.players.values()].map((p) => p.nationId).filter(Boolean));
    if (preferred && !taken.has(preferred) && this.availableNations.includes(preferred)) {
      if (!room.state || room.state.nations[preferred]?.alive) return preferred;
    }
    const priorities = ['TUR', 'DEU', 'FRA', 'GBR', 'ITA', 'RUS', 'CHN', 'IND', 'JPN', 'EGY', 'IRN', 'POL', 'ESP', 'AUS', 'NGA', 'ZAF'];
    for (const iso of priorities) {
      if (!taken.has(iso) && this.availableNations.includes(iso)) {
        if (!room.state || room.state.nations[iso]?.alive) return iso;
      }
    }
    for (const iso of this.availableNations) {
      if (!taken.has(iso) && (!room.state || room.state.nations[iso]?.alive)) return iso;
    }
    return null;
  }

  buildRoomMeta(room) {
    const players = [...room.players.values()].map((p) => ({
      tokenId: p.token.slice(0, 8),
      nickname: p.nickname,
      nationId: p.nationId,
      isHost: p.token === room.hostToken,
      online: Boolean(p.ws && p.ws.readyState === 1),
      ready: Boolean(p.ready),
    }));
    const onlineHumans = players.filter((p) => p.online);
    const readyCount = onlineHumans.filter((p) => p.ready).length;
    const totalNations = this.availableNations.length;
    const humanNationCount = players.filter((p) => p.nationId).length;
    const secondsLeft =
      room.status === 'playing' && room.turnSeconds > 0 && room.turnDeadline
        ? Math.max(0, Math.ceil((room.turnDeadline - Date.now()) / 1000))
        : null;

    return {
      code: room.code,
      status: room.status,
      scenarioId: room.scenarioId,
      maxPlayers: room.maxPlayers,
      turnSeconds: room.turnSeconds,
      hotJoin: room.hotJoin,
      players,
      onlineCount: onlineHumans.length,
      readyCount,
      botCount: Math.max(0, totalNations - humanNationCount),
      totalNations,
      secondsLeft,
      chat: room.chat.slice(-50),
    };
  }

  sendTo(ws, msg) {
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(msg));
    }
  }

  broadcastRoomMeta(room) {
    const meta = this.buildRoomMeta(room);
    for (const p of room.players.values()) {
      this.sendTo(p.ws, {
        type: 'room_update',
        room: meta,
        self: {
          nationId: p.nationId,
          isHost: p.token === room.hostToken,
          ready: p.ready,
          nickname: p.nickname,
        },
      });
    }
  }

  broadcastGameState(room, extra = {}) {
    const meta = this.buildRoomMeta(room);
    for (const p of room.players.values()) {
      if (!p.ws || p.ws.readyState !== 1) continue;
      this.sendTo(p.ws, {
        type: 'state_sync',
        room: meta,
        self: {
          nationId: p.nationId,
          isHost: p.token === room.hostToken,
          ready: p.ready,
          nickname: p.nickname,
        },
        state: buildPlayerSnapshot(room, p.token),
        ...extra,
      });
    }
  }

  syncSinglePlayer(room, player, extra = {}) {
    const meta = this.buildRoomMeta(room);
    this.sendTo(player.ws, {
      type: 'state_sync',
      room: meta,
      self: {
        nationId: player.nationId,
        isHost: player.token === room.hostToken,
        ready: player.ready,
        nickname: player.nickname,
      },
      state: buildPlayerSnapshot(room, player.token),
      ...extra,
    });
  }

  handleMessage(ws, ctx, msg) {
    const type = msg?.type;

    if (type === 'list_rooms') {
      this.sendTo(ws, { type: 'rooms_list', rooms: this.getRoomList() });
      return;
    }

    if (type === 'create_room') {
      const nickname = String(msg.nickname || 'Komutan').trim().slice(0, 20) || 'Komutan';
      const token = String(msg.token || `t_${Math.random().toString(36).slice(2)}`).slice(0, 48);
      const customCode = sanitizeCode(msg.code);
      const existingCodes = new Set([...this.rooms.keys(), ...listSavedRooms().map((r) => r.code)]);

      if (customCode && (customCode.length < 3 || existingCodes.has(customCode))) {
        this.sendTo(ws, {
          type: 'error',
          message: customCode.length < 3 ? 'Oda kodu en az 3 karakter olmalı.' : `"${customCode}" oda kodu zaten kullanımda. "Kodla Katıl" ile girebilirsiniz.`,
        });
        return;
      }

      const code = customCode || generateRoomCode(existingCodes);
      const maxPlayers = Math.max(2, Math.min(this.availableNations.length, Number(msg.maxPlayers) || 32));
      const turnSeconds = Math.max(0, Math.min(300, Number(msg.turnSeconds ?? 60)));
      const scenarioId = msg.scenarioId === 'grand_rivalry' ? 'grand_rivalry' : 'modern_2026';
      const hotJoin = msg.hotJoin !== false;

      const room = {
        code,
        status: 'lobby',
        scenarioId,
        maxPlayers,
        turnSeconds,
        hotJoin,
        hostToken: token,
        createdAt: Date.now(),
        players: new Map(),
        chat: [],
        state: null,
        turnDeadline: null,
        lastActiveAt: Date.now(),
      };

      const picked = this.pickUnclaimedNation(room, msg.preferredNation || 'TUR');
      room.players.set(token, { token, nickname, nationId: picked, ready: false, ws });
      this.rooms.set(code, room);

      ctx.roomCode = code;
      ctx.token = token;

      const sysMsg = appendChatMessage(code, 'Sistem', null, `${nickname} "${code}" odasını kurdu (Maks ${maxPlayers} oyuncu, kalan ülkeler Bot).`);
      room.chat.push(sysMsg);
      saveRoomRecord(room, null);

      this.broadcastRoomMeta(room);
      return;
    }

    if (type === 'join_room') {
      const code = sanitizeCode(msg.code);
      const nickname = String(msg.nickname || 'Komutan').trim().slice(0, 20) || 'Komutan';
      const token = String(msg.token || `t_${Math.random().toString(36).slice(2)}`).slice(0, 48);

      const room = this.getOrHydrateRoom(code);
      if (!room) {
        this.sendTo(ws, { type: 'error', message: `"${code || '?'}" kodlu oda bulunamadı.` });
        return;
      }

      room.lastActiveAt = Date.now();
      let player = room.players.get(token);

      // Allow reconnect by matching nickname if player's old session is offline
      if (!player) {
        for (const existing of room.players.values()) {
          if (existing.nickname.toLowerCase() === nickname.toLowerCase() && (!existing.ws || existing.ws.readyState !== 1)) {
            player = existing;
            room.players.delete(existing.token);
            if (room.hostToken === existing.token) room.hostToken = token;
            existing.token = token;
            room.players.set(token, existing);
            break;
          }
        }
      }

      if (player) {
        // Reconnecting existing member!
        player.ws = ws;
        player.nickname = nickname;
        ctx.roomCode = room.code;
        ctx.token = token;

        if (room.status === 'playing' && room.state && player.nationId && room.state.nations[player.nationId]) {
          room.state.nations[player.nationId].isPlayer = true;
          const sysMsg = appendChatMessage(room.code, 'Sistem', player.nationId, `${nickname} tekrar bağlandı ve ülkesini bottan devraldı.`);
          room.chat.push(sysMsg);
          this.broadcastGameState(room);
        } else {
          this.broadcastRoomMeta(room);
        }
        return;
      }

      // New player joining
      if (room.players.size >= room.maxPlayers) {
        this.sendTo(ws, { type: 'error', message: `Oda dolu (${room.players.size}/${room.maxPlayers}).` });
        return;
      }

      if (room.status === 'playing' && !room.hotJoin) {
        this.sendTo(ws, { type: 'error', message: 'Bu maç başladı ve geç katılım kapalı.' });
        return;
      }

      const assigned = this.pickUnclaimedNation(room, msg.preferredNation || 'DEU');
      if (!assigned) {
        this.sendTo(ws, { type: 'error', message: 'Haritada seçilebilir boş ülke kalmadı.' });
        return;
      }

      player = { token, nickname, nationId: assigned, ready: false, ws };
      room.players.set(token, player);
      ctx.roomCode = room.code;
      ctx.token = token;

      if (room.status === 'playing' && room.state) {
        if (room.state.nations[assigned]) room.state.nations[assigned].isPlayer = true;
        const sysMsg = appendChatMessage(room.code, 'Sistem', assigned, `${nickname} maça sonradan katıldı ve ${room.state.nations[assigned]?.name} yönetimini bottan devraldı!`);
        room.chat.push(sysMsg);
        saveRoomRecord(room, serializeStateForStorage(room.state));
        this.broadcastGameState(room);
      } else {
        const sysMsg = appendChatMessage(room.code, 'Sistem', assigned, `${nickname} odaya katıldı!`);
        room.chat.push(sysMsg);
        saveRoomRecord(room, null);
        this.broadcastRoomMeta(room);
      }
      return;
    }

    // All remaining actions require active room membership
    const room = ctx.roomCode ? this.rooms.get(ctx.roomCode) : null;
    const player = room && ctx.token ? room.players.get(ctx.token) : null;
    if (!room || !player) {
      this.sendTo(ws, { type: 'error', message: 'Aktif bir odada değilsiniz.' });
      return;
    }
    room.lastActiveAt = Date.now();

    if (type === 'chat') {
      const text = String(msg.text || '').trim().slice(0, 240);
      if (!text) return;
      const entry = appendChatMessage(room.code, player.nickname, player.nationId, text);
      room.chat.push(entry);
      if (room.chat.length > 80) room.chat.shift();
      for (const p of room.players.values()) {
        this.sendTo(p.ws, { type: 'chat_message', message: entry });
      }
      return;
    }

    if (type === 'leave_room') {
      this.handleDisconnect(ws, ctx, true);
      return;
    }

    // ---------- LOBBY ACTIONS ----------
    if (room.status === 'lobby') {
      if (type === 'pick_nation') {
        const iso = String(msg.nationId || '').toUpperCase();
        if (!this.availableNations.includes(iso)) return;
        for (const [tk, other] of room.players.entries()) {
          if (tk !== player.token && other.nationId === iso) {
            this.sendTo(ws, { type: 'error', message: `Bu ülke zaten ${other.nickname} tarafından seçildi!` });
            return;
          }
        }
        player.nationId = iso;
        saveRoomRecord(room, null);
        this.broadcastRoomMeta(room);
        return;
      }

      if (type === 'update_settings') {
        if (player.token !== room.hostToken) return;
        if (msg.maxPlayers !== undefined) {
          room.maxPlayers = Math.max(Math.max(2, room.players.size), Math.min(this.availableNations.length, Number(msg.maxPlayers)));
        }
        if (msg.turnSeconds !== undefined) {
          room.turnSeconds = Math.max(0, Math.min(300, Number(msg.turnSeconds)));
        }
        if (msg.scenarioId === 'modern_2026' || msg.scenarioId === 'grand_rivalry') {
          room.scenarioId = msg.scenarioId;
        }
        if (msg.hotJoin !== undefined) {
          room.hotJoin = Boolean(msg.hotJoin);
        }
        saveRoomRecord(room, null);
        this.broadcastRoomMeta(room);
        return;
      }

      if (type === 'start_game') {
        if (player.token !== room.hostToken) {
          this.sendTo(ws, { type: 'error', message: 'Sadece oda kurucusu oyunu başlatabilir.' });
          return;
        }
        const mapData = getSharedMapData();
        room.state = createInitialGameState(mapData, room.scenarioId, player.nationId || 'TUR');
        room.state.phase = 'planning';
        // Mark ALL human players' nations as human (`isPlayer = true`), ALL remaining nations as AI bots!
        const humanNations = new Set([...room.players.values()].map((p) => p.nationId).filter(Boolean));
        for (const n of Object.values(room.state.nations)) {
          n.isPlayer = humanNations.has(n.id);
        }
        for (const p of room.players.values()) p.ready = false;

        room.status = 'playing';
        room.turnDeadline = room.turnSeconds > 0 ? Date.now() + room.turnSeconds * 1000 : null;

        const botCount = Object.keys(room.state.nations).length - humanNations.size;
        const sysMsg = appendChatMessage(
          room.code,
          'Sistem',
          null,
          `Maç başladı! ${humanNations.size} insan oyuncu, ${botCount} yapay zeka bot devlet sahada.`
        );
        room.chat.push(sysMsg);
        saveRoomRecord(room, serializeStateForStorage(room.state));
        this.broadcastGameState(room, { started: true });
        return;
      }
      return;
    }

    // ---------- IN-GAME AUTHORITATIVE ACTIONS ----------
    if (room.status === 'playing' && room.state) {
      const state = room.state;
      const nationId = player.nationId;
      if (!nationId || !state.nations[nationId]?.alive) {
        this.sendTo(ws, { type: 'error', message: 'Ülkeniz artık aktif değil.' });
        return;
      }

      if (type === 'set_ready') {
        player.ready = Boolean(msg.ready);
        this.broadcastRoomMeta(room);
        this.checkAutoResolveTurn(room);
        return;
      }

      if (type === 'set_sliders') {
        const nation = state.nations[nationId];
        if (msg.tax !== undefined) nation.sliders.tax = Math.max(0.05, Math.min(0.4, Number(msg.tax)));
        if (msg.goods !== undefined) nation.sliders.goods = Math.max(0, Math.min(0.3, Number(msg.goods)));
        if (msg.investments !== undefined) nation.sliders.investments = Math.max(0, Math.min(0.3, Number(msg.investments)));
        if (msg.research !== undefined) nation.sliders.research = Math.max(0, Math.min(0.3, Number(msg.research)));
        nation.lastTurnIncome = computeNationEconomyPreview(state, nationId);
        this.syncSinglePlayer(room, player);
        return;
      }

      let res = { ok: false, error: 'Bilinmeyen komut.' };
      let broadcastAll = false;

      if (type === 'recruit') {
        res = recruitArmy(state, nationId, Number(msg.provId), Number(msg.count));
        broadcastAll = res.ok;
      } else if (type === 'plan_move') {
        res = planMoveOrder(state, nationId, Number(msg.fromId), Number(msg.toId), Number(msg.troops), Boolean(msg.autoDeclareWar));
        // Only broadcast globally if war was declared; movement arrow itself stays private until turn resolves!
        broadcastAll = Boolean(msg.autoDeclareWar && res.ok);
      } else if (type === 'cancel_move') {
        const targetOrder = state.plannedOrders.find((o) => o.id === Number(msg.orderId) && o.nationId === nationId);
        if (targetOrder) {
          cancelMoveOrder(state, targetOrder.id);
          res = { ok: true };
        } else {
          res = { ok: false, error: 'Hamle bulunamadı.' };
        }
      } else if (type === 'build') {
        res = buildStructure(state, nationId, Number(msg.provId), String(msg.buildingId));
        broadcastAll = res.ok;
      } else if (type === 'invest') {
        res = investInProvince(state, nationId, Number(msg.provId));
        broadcastAll = res.ok;
      } else if (type === 'assimilate') {
        res = assimilateProvince(state, nationId, Number(msg.provId));
        broadcastAll = res.ok;
      } else if (type === 'alloc_tech') {
        res = allocateTechPoint(state, nationId, String(msg.branch));
      } else if (type === 'diplo_action') {
        const tid = String(msg.targetId || '');
        const act = String(msg.action || '');
        const targetIsOnlineHuman = this.isNationOnlineHuman(room, tid);

        if (act === 'war') {
          res = declareWar(state, nationId, tid);
          broadcastAll = res.ok;
        } else if (act === 'improve') {
          res = improveRelations(state, nationId, tid);
          broadcastAll = res.ok;
        } else if (act === 'insult') {
          res = insultNation(state, nationId, tid);
          broadcastAll = res.ok;
        } else if (act === 'break-ally') {
          res = breakAlliance(state, nationId, tid);
          broadcastAll = res.ok;
        } else if (act === 'ally' && targetIsOnlineHuman) {
          const nation = state.nations[nationId];
          if (nation.dp < 1.2) res = { ok: false, error: 'Yetersiz DP (1.2 DP gerekli).' };
          else {
            nation.dp = Number((nation.dp - 1.2).toFixed(2));
            state.pendingOffers.push({
              id: ++state.offerSeq,
              type: 'alliance',
              fromId: nationId,
              toId: tid,
              demandedProvIds: [],
              warReparations: false,
              turn: state.turn,
            });
            res = { ok: true, toast: 'İttifak teklifi diğer oyuncuya gönderildi!' };
            broadcastAll = true;
          }
        } else if (act === 'ally') {
          res = proposeAlliance(state, nationId, tid);
          broadcastAll = res.ok;
        } else if (act === 'nap') {
          res = proposeNonAggression(state, nationId, tid);
          broadcastAll = res.ok;
        }
      } else if (type === 'propose_peace') {
        const tid = String(msg.targetId || '');
        const demanded = Array.isArray(msg.demandedProvIds) ? msg.demandedProvIds.map(Number) : [];
        const warRep = Boolean(msg.warReparations);
        const evalRes = evaluatePeaceTreaty(state, nationId, tid, demanded, warRep);

        if (!areAtWar(state, nationId, tid)) {
          res = { ok: false, error: 'Bu devletle savaş halinde değilsiniz.' };
        } else if (this.isNationOnlineHuman(room, tid) && evalRes.warScore < 100) {
          // Send real-time Peace Treaty offer to the other human player!
          state.pendingOffers = state.pendingOffers.filter(
            (o) => !(o.type === 'peace' && o.fromId === nationId && o.toId === tid)
          );
          state.pendingOffers.push({
            id: ++state.offerSeq,
            type: 'peace',
            fromId: nationId,
            toId: tid,
            demandedProvIds: demanded,
            warReparations: warRep,
            turn: state.turn,
          });
          res = { ok: true, toast: 'Barış antlaşması teklifi diğer oyuncuya gönderildi!' };
          broadcastAll = true;
        } else if (!evalRes.accepted) {
          res = { ok: false, error: evalRes.reason };
        } else {
          res = executePeaceTreaty(state, nationId, tid, demanded, warRep);
          broadcastAll = res.ok;
        }
      } else if (type === 'respond_offer') {
        const oid = Number(msg.offerId);
        const offer = state.pendingOffers.find((o) => o.id === oid && o.toId === nationId);
        if (!offer) {
          res = { ok: false, error: 'Teklif artık geçerli değil.' };
        } else {
          state.pendingOffers = state.pendingOffers.filter((o) => o.id !== oid);
          if (msg.accept) {
            if (offer.type === 'peace') {
              res = executePeaceTreaty(state, offer.fromId, offer.toId, offer.demandedProvIds, offer.warReparations);
            } else if (offer.type === 'alliance') {
              const rec = getRelationRecord(state, offer.fromId, offer.toId);
              rec.alliance = true;
              rec.relation = Math.min(100, rec.relation + 25);
              addEventLog(state, 'diplomacy', `${state.nations[offer.fromId]?.name} ve ${state.nations[offer.toId]?.name} İttifak kurdu!`, '🛡️');
              res = { ok: true };
            }
          } else {
            res = { ok: true, toast: 'Teklif reddedildi.' };
          }
          broadcastAll = true;
        }
      }

      if (!res.ok || res.accepted === false) {
        this.sendTo(ws, { type: 'action_result', ok: false, message: res.error || 'İşlem yapılamadı.' });
        return;
      }

      if (broadcastAll) {
        this.broadcastGameState(room);
      } else {
        this.syncSinglePlayer(room, player);
      }
      if (res.toast) {
        this.sendTo(ws, { type: 'action_result', ok: true, message: res.toast });
      }
    }
  }

  isNationOnlineHuman(room, nationId) {
    for (const p of room.players.values()) {
      if (p.nationId === nationId && p.ws && p.ws.readyState === 1) return true;
    }
    return false;
  }

  checkAutoResolveTurn(room) {
    if (room.status !== 'playing' || !room.state) return;
    const onlineHumans = [...room.players.values()].filter(
      (p) => p.ws && p.ws.readyState === 1 && room.state.nations[p.nationId]?.alive
    );
    if (onlineHumans.length === 0) return;
    if (onlineHumans.every((p) => p.ready)) {
      this.resolveRoomTurn(room);
    }
  }

  resolveRoomTurn(room) {
    if (room.status !== 'playing' || !room.state) return;
    const state = room.state;

    // Temporarily let AI defend any disconnected human player's nation during turn resolution!
    const onlineHumanNations = new Set(
      [...room.players.values()]
        .filter((p) => p.ws && p.ws.readyState === 1)
        .map((p) => p.nationId)
        .filter(Boolean)
    );
    for (const n of Object.values(state.nations)) {
      n.isPlayer = onlineHumanNations.has(n.id);
    }

    const result = resolveTurn(state);

    // Reset readiness & restart countdown timer
    for (const p of room.players.values()) p.ready = false;
    room.turnDeadline = room.turnSeconds > 0 ? Date.now() + room.turnSeconds * 1000 : null;

    // Persist snapshot to SQLite automatically after every turn!
    saveRoomRecord(room, serializeStateForStorage(state));

    // Broadcast updated world + simultaneous animations to every connected player
    this.broadcastGameState(room, {
      turnResolved: true,
      movements: result.movements,
      battles: result.battles,
    });
  }

  tickTimers() {
    const now = Date.now();
    for (const room of this.rooms.values()) {
      if (room.status !== 'playing' || !room.state) continue;
      const hasOnline = [...room.players.values()].some((p) => p.ws && p.ws.readyState === 1);
      if (!hasOnline) {
        // Pause timer while everyone is offline; room stays safely persisted in SQLite!
        room.turnDeadline = null;
        continue;
      }
      if (room.turnSeconds > 0) {
        if (!room.turnDeadline) {
          room.turnDeadline = now + room.turnSeconds * 1000;
        }
        const left = Math.max(0, Math.ceil((room.turnDeadline - now) / 1000));
        if (left <= 0) {
          this.resolveRoomTurn(room);
        } else {
          // Lightweight timer pulse
          for (const p of room.players.values()) {
            this.sendTo(p.ws, { type: 'timer_tick', secondsLeft: left });
          }
        }
      }
    }
  }

  handleDisconnect(ws, ctx, voluntaryLeave = false) {
    const room = ctx.roomCode ? this.rooms.get(ctx.roomCode) : null;
    if (!room || !ctx.token) return;
    const player = room.players.get(ctx.token);
    if (!player) return;

    if (voluntaryLeave && room.status === 'lobby') {
      room.players.delete(ctx.token);
      if (room.hostToken === ctx.token) {
        const next = room.players.values().next().value;
        if (next) room.hostToken = next.token;
      }
    } else {
      player.ws = null;
      player.ready = false;
      if (room.status === 'playing' && room.state && player.nationId && room.state.nations[player.nationId]) {
        room.state.nations[player.nationId].isPlayer = false;
        const sysMsg = appendChatMessage(
          room.code,
          'Sistem',
          player.nationId,
          `${player.nickname} bağlantıyı kaybetti — ülkesini geçici olarak yapay zeka bot savunacak.`
        );
        room.chat.push(sysMsg);
      }
    }

    ctx.roomCode = null;
    saveRoomRecord(room, room.state ? serializeStateForStorage(room.state) : null);
    this.broadcastRoomMeta(room);

    if (room.status === 'playing') {
      this.checkAutoResolveTurn(room);
    }
  }

  shutdown() {
    clearInterval(this.timerHandle);
    for (const room of this.rooms.values()) {
      saveRoomRecord(room, room.state ? serializeStateForStorage(room.state) : null);
    }
  }
}
