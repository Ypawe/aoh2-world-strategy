// Persistent storage for multiplayer rooms:
// Uses Node 22 native SQLite (`node:sqlite`) when available, with automatic JSON file fallback
// so cloud hosts on any Node 20/22 runtime never crash!

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_DIR = process.env.DB_DIR ? path.resolve(process.env.DB_DIR) : path.join(__dirname, 'data');
const SQLITE_PATH = path.join(DB_DIR, 'aoh2.db');
const JSON_PATH = path.join(DB_DIR, 'rooms-fallback.json');

let db = null;
let mode = 'uninit'; // 'sqlite' | 'json'
let jsonStore = { rooms: {}, players: {}, chat: {}, chatSeq: 0 };

let DatabaseSyncCtor = null;
try {
  const sqliteMod = await import('node:sqlite');
  DatabaseSyncCtor = sqliteMod.DatabaseSync;
} catch {
  DatabaseSyncCtor = null;
}

function saveJsonStore() {
  fs.mkdirSync(DB_DIR, { recursive: true });
  fs.writeFileSync(JSON_PATH, JSON.stringify(jsonStore));
}

export function initDatabase() {
  if (mode !== 'uninit') return db;
  fs.mkdirSync(DB_DIR, { recursive: true });

  if (DatabaseSyncCtor) {
    try {
      db = new DatabaseSyncCtor(SQLITE_PATH);
      db.exec(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS rooms (
          code TEXT PRIMARY KEY,
          status TEXT NOT NULL,
          scenario_id TEXT NOT NULL,
          max_players INTEGER NOT NULL,
          turn_seconds INTEGER NOT NULL,
          hot_join INTEGER NOT NULL DEFAULT 1,
          host_token TEXT NOT NULL,
          turn INTEGER NOT NULL DEFAULT 1,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL,
          state_json TEXT
        );
        CREATE TABLE IF NOT EXISTS room_players (
          room_code TEXT NOT NULL,
          token TEXT NOT NULL,
          nickname TEXT NOT NULL,
          nation_id TEXT,
          is_host INTEGER NOT NULL DEFAULT 0,
          PRIMARY KEY (room_code, token)
        );
        CREATE TABLE IF NOT EXISTS chat_messages (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          room_code TEXT NOT NULL,
          sender TEXT NOT NULL,
          nation_id TEXT,
          text TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );
      `);
      mode = 'sqlite';
      return db;
    } catch (err) {
      console.warn('[db] SQLite başlatılamadı, JSON dosya kaydına geçiliyor:', err.message);
    }
  }

  mode = 'json';
  if (fs.existsSync(JSON_PATH)) {
    try {
      jsonStore = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
    } catch {
      jsonStore = { rooms: {}, players: {}, chat: {}, chatSeq: 0 };
    }
  }
  return null;
}

export function saveRoomRecord(room, serializedState = null) {
  initDatabase();
  const now = Date.now();

  if (mode === 'json') {
    const prev = jsonStore.rooms[room.code];
    jsonStore.rooms[room.code] = {
      code: room.code,
      status: room.status,
      scenario_id: room.scenarioId,
      max_players: room.maxPlayers,
      turn_seconds: room.turnSeconds,
      hot_join: room.hotJoin ? 1 : 0,
      host_token: room.hostToken,
      turn: room.state?.turn || 1,
      created_at: room.createdAt || now,
      updated_at: now,
      state_json: serializedState ?? prev?.state_json ?? null,
    };
    jsonStore.players[room.code] = [...room.players.values()].map((p) => ({
      room_code: room.code,
      token: p.token,
      nickname: p.nickname,
      nation_id: p.nationId || null,
      is_host: p.token === room.hostToken ? 1 : 0,
    }));
    saveJsonStore();
    return;
  }

  const upsertRoom = db.prepare(`
    INSERT INTO rooms (code, status, scenario_id, max_players, turn_seconds, hot_join, host_token, turn, created_at, updated_at, state_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET
      status = excluded.status,
      scenario_id = excluded.scenario_id,
      max_players = excluded.max_players,
      turn_seconds = excluded.turn_seconds,
      hot_join = excluded.hot_join,
      host_token = excluded.host_token,
      turn = excluded.turn,
      updated_at = excluded.updated_at,
      state_json = COALESCE(excluded.state_json, rooms.state_json)
  `);
  upsertRoom.run(
    room.code,
    room.status,
    room.scenarioId,
    room.maxPlayers,
    room.turnSeconds,
    room.hotJoin ? 1 : 0,
    room.hostToken,
    room.state?.turn || 1,
    room.createdAt || now,
    now,
    serializedState
  );

  db.prepare(`DELETE FROM room_players WHERE room_code = ?`).run(room.code);
  const insPlayer = db.prepare(`
    INSERT INTO room_players (room_code, token, nickname, nation_id, is_host)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const p of room.players.values()) {
    insPlayer.run(room.code, p.token, p.nickname, p.nationId || null, p.token === room.hostToken ? 1 : 0);
  }
}

export function loadRoomRecord(code) {
  initDatabase();
  if (mode === 'json') {
    const row = jsonStore.rooms[code];
    if (!row) return null;
    return {
      row,
      players: jsonStore.players[code] || [],
      chat: (jsonStore.chat[code] || []).slice(-60),
    };
  }
  const row = db.prepare(`SELECT * FROM rooms WHERE code = ?`).get(code);
  if (!row) return null;
  const players = db.prepare(`SELECT * FROM room_players WHERE room_code = ?`).all(code);
  const chat = db
    .prepare(`SELECT id, sender, nation_id as nationId, text, created_at as createdAt FROM chat_messages WHERE room_code = ? ORDER BY id DESC LIMIT 60`)
    .all(code)
    .reverse();
  return { row, players, chat };
}

export function appendChatMessage(roomCode, sender, nationId, text) {
  initDatabase();
  const now = Date.now();
  if (mode === 'json') {
    if (!jsonStore.chat[roomCode]) jsonStore.chat[roomCode] = [];
    const entry = {
      id: ++jsonStore.chatSeq,
      sender,
      nationId: nationId || null,
      text,
      createdAt: now,
    };
    jsonStore.chat[roomCode].push(entry);
    if (jsonStore.chat[roomCode].length > 100) jsonStore.chat[roomCode].shift();
    saveJsonStore();
    return entry;
  }
  const info = db
    .prepare(`INSERT INTO chat_messages (room_code, sender, nation_id, text, created_at) VALUES (?, ?, ?, ?, ?)`)
    .run(roomCode, sender, nationId || null, text, now);
  return {
    id: Number(info.lastInsertRowid),
    sender,
    nationId: nationId || null,
    text,
    createdAt: now,
  };
}

export function listSavedRooms() {
  initDatabase();
  if (mode === 'json') {
    return Object.values(jsonStore.rooms)
      .sort((a, b) => b.updated_at - a.updated_at)
      .slice(0, 25)
      .map((r) => ({
        code: r.code,
        status: r.status,
        scenarioId: r.scenario_id,
        maxPlayers: r.max_players,
        turnSeconds: r.turn_seconds,
        hotJoin: r.hot_join,
        turn: r.turn,
        updatedAt: r.updated_at,
        playerCount: (jsonStore.players[r.code] || []).length,
      }));
  }
  return db
    .prepare(`
      SELECT r.code, r.status, r.scenario_id as scenarioId, r.max_players as maxPlayers,
             r.turn_seconds as turnSeconds, r.hot_join as hotJoin, r.turn, r.updated_at as updatedAt,
             (SELECT COUNT(*) FROM room_players rp WHERE rp.room_code = r.code) as playerCount
      FROM rooms r
      ORDER BY r.updated_at DESC
      LIMIT 25
    `)
    .all();
}
