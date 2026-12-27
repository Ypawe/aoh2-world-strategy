// Frontend WebSocket Multiplayer Client + Compact Server Snapshot Applicator

import { computeNationEconomyPreview } from '../engine/gameState.js';

function getOrCreateTabToken() {
  try {
    let tok = sessionStorage.getItem('aoh2_mp_token');
    if (!tok) {
      tok = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem('aoh2_mp_token', tok);
    }
    return tok;
  } catch {
    return `p_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export class MultiplayerClient {
  constructor(handlers = {}) {
    this.handlers = handlers;
    this.token = getOrCreateTabToken();
    this.ws = null;
    this.connected = false;
    this.room = null;
    this.self = null;
    this.pendingSend = [];
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    this.ws = new WebSocket(url);

    this.ws.addEventListener('open', () => {
      this.connected = true;
      this.handlers.onConnectionChange?.(true);
      while (this.pendingSend.length > 0) {
        this.ws.send(JSON.stringify(this.pendingSend.shift()));
      }
    });

    this.ws.addEventListener('message', (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (msg.room) this.room = msg.room;
      if (msg.self) this.self = msg.self;

      if (msg.type === 'rooms_list') this.handlers.onRoomsList?.(msg.rooms || []);
      else if (msg.type === 'room_update') this.handlers.onRoomUpdate?.(msg);
      else if (msg.type === 'state_sync') this.handlers.onStateSync?.(msg);
      else if (msg.type === 'timer_tick') this.handlers.onTimerTick?.(msg.secondsLeft);
      else if (msg.type === 'chat_message') this.handlers.onChatMessage?.(msg.message);
      else if (msg.type === 'action_result') this.handlers.onActionResult?.(msg);
      else if (msg.type === 'error') this.handlers.onError?.(msg.message || 'Sunucu hatası');
    });

    this.ws.addEventListener('close', () => {
      this.connected = false;
      this.handlers.onConnectionChange?.(false);
    });

    this.ws.addEventListener('error', () => {
      this.connected = false;
      this.handlers.onConnectionChange?.(false);
    });
  }

  send(payload) {
    const withToken = { ...payload, token: this.token };
    if (!this.ws || this.ws.readyState === WebSocket.CLOSED || this.ws.readyState === WebSocket.CLOSING) {
      this.connect();
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(withToken));
    } else {
      this.pendingSend.push(withToken);
    }
  }

  disconnect() {
    if (this.ws) {
      this.send({ type: 'leave_room' });
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.connected = false;
    this.room = null;
    this.self = null;
  }
}

// Applies compact server snapshot directly onto the client's existing local GameState (preserving GeoJSON features!)
export function applyServerSnapshot(localState, snap) {
  if (!localState || !snap) return;

  localState.turn = snap.turn;
  localState.year = snap.year;
  localState.month = snap.month;
  localState.bordersVersion = snap.bordersVersion ?? localState.bordersVersion;
  localState.mapDirtyVersion = (localState.mapDirtyVersion || 0) + 1;
  localState.playerNationId = snap.playerNationId;
  localState.nations = snap.nations;
  localState.diplomacy = snap.diplomacy || {};
  localState.plannedOrders = snap.plannedOrders || [];
  localState.pendingOffers = snap.pendingOffers || [];
  localState.eventLog = snap.eventLog || [];

  const arr = snap.provinces || [];
  for (let i = 0; i < arr.length && i < localState.provinces.length; i++) {
    const row = arr[i];
    const p = localState.provinces[i];
    p.ownerId = row[0];
    p.controllerId = row[1];
    p.isCapital = row[2] === 1;
    p.population = row[3];
    p.economy = row[4];
    p.happiness = row[5];
    p.stability = row[6];
    p.army = row[7];
    p.buildings.farm = row[8];
    p.buildings.workshop = row[9];
    p.buildings.fort = row[10];
    p.buildings.library = row[11];
    p.buildings.armory = row[12];
    p.buildings.tower = row[13];
    p.assimilating = row[14];
  }

  if (localState.nations[localState.playerNationId]) {
    localState.nations[localState.playerNationId].lastTurnIncome = computeNationEconomyPreview(
      localState,
      localState.playerNationId
    );
  }
}
