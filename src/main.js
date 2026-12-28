import './styles/main.css';
import { createInitialGameState, loadMapGeoJSON } from './engine/gameState.js';
import {
  allocateTechPoint,
  assimilateProvince,
  buildStructure,
  cancelMoveOrder,
  investInProvince,
  planMoveOrder,
  recruitArmy,
  resolveTurn,
} from './engine/turnEngine.js';
import {
  breakAlliance,
  declareWar,
  evaluatePeaceTreaty,
  executePeaceTreaty,
  improveRelations,
  insultNation,
  proposeAlliance,
  proposeNonAggression,
} from './engine/diplomacy.js';
import { MapCanvasRenderer } from './renderer/mapCanvas.js';
import { GameHUD } from './ui/hud.js';
import { MultiplayerClient, applyServerSnapshot } from './net/mpClient.js';
import { TutorialManager } from './ui/tutorial.js';
import { planGrandMarshalTurn } from './engine/grandMarshal.js';

class AoH2Controller {
  constructor() {
    this.mapData = null;
    this.state = null;
    this.isMultiplayer = false;
    this.mpRoom = null;
    this.mpSelf = null;
    this.publicRooms = [];
    this.unreadChat = 0;
    this.autoConquestActive = false;
    this.autoConquestTimer = null;
    this.victoryBannerDismissed = false;

    this.canvas = document.getElementById('map-canvas');
    this.uiRoot = document.getElementById('ui-root');

    this.renderer = new MapCanvasRenderer(this.canvas, {
      onProvinceClick: (provId) => this.hud.handleMapProvinceClick(provId),
      onHover: (provId, x, y) => this.hud.updateTooltip(this.state, provId, x, y),
    });

    this.tutorial = new TutorialManager(() => this.hud.render());
    this.hud = new GameHUD(this.uiRoot, this);

    this.mp = new MultiplayerClient({
      onConnectionChange: (ok) => {
        if (!ok && this.isMultiplayer) {
          this.hud.toast('Sunucu bağlantısı koptu. Oda koduyla tekrar bağlanabilirsiniz.', 'error');
        }
      },
      onRoomsList: (rooms) => {
        this.publicRooms = rooms;
        this.hud.render();
      },
      onRoomUpdate: (msg) => {
        this.mpRoom = msg.room;
        this.mpSelf = msg.self;
        this.isMultiplayer = true;

        if (msg.room.status === 'lobby') {
          if (this.state.scenarioId !== msg.room.scenarioId) {
            this.state = createInitialGameState(this.mapData, msg.room.scenarioId, msg.self.nationId || 'TUR');
            this.renderer.setState(this.state);
          }
          this.state.phase = 'mp_lobby';
          if (msg.self?.nationId && this.state.nations[msg.self.nationId]) {
            this.state.playerNationId = msg.self.nationId;
            this.state.selectedProvinceId = this.state.nations[msg.self.nationId].capitalId;
          }
        }
        this.hud.render();
      },
      onStateSync: (msg) => {
        this.mpRoom = msg.room;
        this.mpSelf = msg.self;
        this.isMultiplayer = true;

        const firstStart = msg.started || this.state.phase !== 'planning';
        applyServerSnapshot(this.state, msg.state);
        this.state.phase = 'planning';

        if (firstStart) {
          const myNation = this.state.nations[this.state.playerNationId];
          if (myNation && myNation.capitalId >= 0) {
            this.state.selectedProvinceId = myNation.capitalId;
            this.renderer.focusNation(myNation.id);
          }
          this.hud.toast(
            `${msg.room.code} odasında maç başladı! ${myNation?.name || ''} yönetimindesiniz (${msg.room.botCount} bot aktif).`,
            'success'
          );
        }

        if (msg.turnResolved) {
          this.hud.activePopover = null;
          this.hud.exitMoveMode();
          this.renderer.playTurnAnimations(msg.movements || [], msg.battles || [], () => {
            const myId = this.state.playerNationId;
            const myBattles = (msg.battles || []).filter((b) => b.attackerId === myId || b.defenderId === myId);
            if (myBattles.length > 0) {
              const wins = myBattles.filter((b) => b.winnerId === myId).length;
              this.hud.toast(`Tur ${this.state.turn - 1} Muharebeleri: ${wins} Zafer, ${myBattles.length - wins} Yenilgi!`, wins >= myBattles.length - wins ? 'success' : 'error');
            }
            this.tutorial.notifyAction('turn_resolved');
            this.hud.render();
          });
        }
        this.hud.render();
      },
      onTimerTick: (secondsLeft) => {
        if (this.mpRoom) this.mpRoom.secondsLeft = secondsLeft;
        const el = document.getElementById('mp-timer-chip');
        if (el) {
          el.textContent = `⏱️ ${secondsLeft}s`;
          el.classList.toggle('urgent', secondsLeft <= 10);
        }
      },
      onChatMessage: (message) => {
        if (this.mpRoom) {
          if (!this.mpRoom.chat) this.mpRoom.chat = [];
          this.mpRoom.chat.push(message);
          if (this.mpRoom.chat.length > 80) this.mpRoom.chat.shift();
        }
        if (this.state.phase === 'planning' && this.hud.activeDrawer !== 'chat') {
          this.unreadChat++;
        }
        this.hud.render();
        const feed = document.querySelector('.chat-feed');
        if (feed) feed.scrollTop = feed.scrollHeight;
      },
      onActionResult: (msg) => {
        if (msg.message) this.hud.toast(msg.message, msg.ok ? 'success' : 'error');
      },
      onError: (message) => {
        this.hud.toast(message, 'error');
      },
    });

    this.bindKeyboard();
  }

  async init() {
    this.uiRoot.innerHTML = `
      <div class="start-card" style="text-align:center;left:50%;top:50%;transform:translate(-50%,-50%)">
        <div class="game-logo">AGE OF HISTORY II</div>
        <div style="color:var(--text-muted);font-size:13px">Avrupa, Asya, Afrika ve Okyanusya idari haritası yükleniyor...</div>
      </div>
    `;

    this.mapData = await loadMapGeoJSON();
    this.state = createInitialGameState(this.mapData, 'modern_2026', 'TUR');
    this.renderer.setState(this.state);
    this.renderer.fitTheater();
    this.hud.render();
    this.refreshPublicRooms();

    window.__aoh2 = this;
  }

  async refreshPublicRooms() {
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = await res.json();
        this.publicRooms = data.rooms || [];
        if (this.state?.phase === 'select') this.hud.render();
      }
    } catch {
      // Single-player works seamlessly even if multiplayer server is offline
    }
  }

  // ---------- SINGLE-PLAYER FLOW ----------
  changeScenario(scenarioId) {
    const picked = this.state?.playerNationId || 'TUR';
    this.state = createInitialGameState(this.mapData, scenarioId, picked);
    this.renderer.setState(this.state);
    this.renderer.fitTheater();
    this.hud.render();
  }

  selectStartingNation(nationId) {
    if (!this.state.nations[nationId]) return;
    if (this.state.phase === 'mp_lobby') {
      this.mp.send({ type: 'pick_nation', nationId });
      return;
    }
    this.state.playerNationId = nationId;
    for (const n of Object.values(this.state.nations)) n.isPlayer = n.id === nationId;
    this.state.selectedProvinceId = this.state.nations[nationId].capitalId;
    this.hud.render();
  }

  startGame(withTutorial = false) {
    this.stopAutoConquest();
    this.victoryBannerDismissed = false;
    this.isMultiplayer = false;
    this.mpRoom = null;
    this.mpSelf = null;
    this.state.phase = 'planning';
    const nation = this.state.nations[this.state.playerNationId];
    this.state.selectedProvinceId = nation.capitalId;
    this.renderer.focusNation(nation.id);
    if (withTutorial) this.tutorial.start();
    this.hud.render();
    this.hud.toast(
      withTutorial
        ? 'Öğretici mod başladı! Sol alttaki adımları takip ederek oyunu kolayca öğrenebilirsiniz.'
        : `${nation.name} yönetimine geçtiniz! Eyalet seçin, hamle planlayın ve Turu Geç'e basın.`,
      'success'
    );
  }

  // ---------- MULTIPLAYER LOBBY ACTIONS ----------
  createMultiplayerRoom(opts) {
    this.mp.connect();
    this.mp.send({
      type: 'create_room',
      nickname: opts.nickname,
      code: opts.code,
      maxPlayers: opts.maxPlayers,
      turnSeconds: opts.turnSeconds,
      scenarioId: opts.scenarioId,
      hotJoin: opts.hotJoin,
      preferredNation: this.state?.playerNationId || 'TUR',
    });
  }

  joinMultiplayerRoom(opts) {
    this.mp.connect();
    this.mp.send({
      type: 'join_room',
      nickname: opts.nickname,
      code: opts.code,
      preferredNation: this.state?.playerNationId || 'DEU',
    });
  }

  updateLobbySettings(patch) {
    this.mp.send({ type: 'update_settings', ...patch });
  }

  startMultiplayerGame() {
    this.mp.send({ type: 'start_game' });
  }

  leaveMultiplayerRoom() {
    this.mp.disconnect();
    this.isMultiplayer = false;
    this.mpRoom = null;
    this.mpSelf = null;
    this.unreadChat = 0;
    this.state = createInitialGameState(this.mapData, 'modern_2026', 'TUR');
    this.renderer.setState(this.state);
    this.renderer.fitTheater();
    this.hud.activeDrawer = null;
    this.hud.render();
    this.refreshPublicRooms();
  }

  sendChat(text) {
    if (!this.isMultiplayer || !text.trim()) return;
    this.mp.send({ type: 'chat', text: text.trim() });
  }

  // ---------- UNIFIED GAMEPLAY ACTIONS (SP local OR MP authoritative server) ----------
  doSetSliders(sliders) {
    this.tutorial.notifyAction('budget_change');
    if (this.isMultiplayer) {
      this.mp.send({ type: 'set_sliders', ...sliders });
    }
  }

  doRecruit(provId, count) {
    if (this.isMultiplayer) {
      this.mp.send({ type: 'recruit', provId, count });
      this.tutorial.notifyAction('recruit');
      return { ok: true, async: true };
    }
    const res = recruitArmy(this.state, this.state.playerNationId, provId, count);
    if (res.ok) this.tutorial.notifyAction('recruit');
    return res;
  }

  doPlanMove(fromId, toId, troops, autoDeclareWar) {
    if (this.isMultiplayer) {
      this.mp.send({ type: 'plan_move', fromId, toId, troops, autoDeclareWar });
      this.tutorial.notifyAction('plan_move');
      return { ok: true, async: true };
    }
    const res = planMoveOrder(this.state, this.state.playerNationId, fromId, toId, troops, autoDeclareWar);
    if (res.ok) this.tutorial.notifyAction('plan_move');
    return res;
  }

  doCancelMove(orderId) {
    if (this.isMultiplayer) {
      this.mp.send({ type: 'cancel_move', orderId });
      return;
    }
    cancelMoveOrder(this.state, orderId);
  }

  doBuild(provId, buildingId) {
    if (this.isMultiplayer) {
      this.mp.send({ type: 'build', provId, buildingId });
      this.tutorial.notifyAction('build');
      return { ok: true, async: true };
    }
    const res = buildStructure(this.state, this.state.playerNationId, provId, buildingId);
    if (res.ok) this.tutorial.notifyAction('build');
    return res;
  }

  doInvest(provId) {
    if (this.isMultiplayer) {
      this.mp.send({ type: 'invest', provId });
      return { ok: true, async: true };
    }
    return investInProvince(this.state, this.state.playerNationId, provId);
  }

  doAssimilate(provId) {
    if (this.isMultiplayer) {
      this.mp.send({ type: 'assimilate', provId });
      return { ok: true, async: true };
    }
    return assimilateProvince(this.state, this.state.playerNationId, provId);
  }

  doAllocTech(branch) {
    if (this.isMultiplayer) {
      this.mp.send({ type: 'alloc_tech', branch });
      return { ok: true, async: true };
    }
    return allocateTechPoint(this.state, this.state.playerNationId, branch);
  }

  doDiploAction(action, targetId) {
    if (this.isMultiplayer) {
      this.mp.send({ type: 'diplo_action', action, targetId });
      return { ok: true, async: true };
    }
    const pid = this.state.playerNationId;
    if (action === 'war') return declareWar(this.state, pid, targetId);
    if (action === 'improve') return improveRelations(this.state, pid, targetId);
    if (action === 'insult') return insultNation(this.state, pid, targetId);
    if (action === 'nap') return proposeNonAggression(this.state, pid, targetId);
    if (action === 'ally') return proposeAlliance(this.state, pid, targetId);
    if (action === 'break-ally') return breakAlliance(this.state, pid, targetId);
    return { ok: false, error: 'Geçersiz işlem.' };
  }

  doProposePeace(targetId, demandedProvIds, warReparations) {
    if (this.isMultiplayer) {
      this.mp.send({ type: 'propose_peace', targetId, demandedProvIds, warReparations });
      return { ok: true, async: true };
    }
    const evalRes = evaluatePeaceTreaty(this.state, this.state.playerNationId, targetId, demandedProvIds, warReparations);
    if (!evalRes.accepted) return { ok: false, error: evalRes.reason };
    return executePeaceTreaty(this.state, this.state.playerNationId, targetId, demandedProvIds, warReparations);
  }

  doRespondOffer(offerId, accept) {
    if (this.isMultiplayer) {
      this.mp.send({ type: 'respond_offer', offerId, accept });
      return;
    }
    const offer = this.state.pendingOffers.find((o) => o.id === offerId);
    if (!offer) return;
    if (accept && offer.type === 'peace') {
      executePeaceTreaty(this.state, offer.fromId, offer.toId, offer.demandedProvIds, offer.warReparations);
      this.hud.toast('Barış antlaşması kabul edildi.', 'success');
    } else {
      this.state.pendingOffers = this.state.pendingOffers.filter((o) => o.id !== offerId);
      this.hud.toast('Teklif reddedildi.');
    }
    this.hud.render();
  }

  onMoveModeChanged(provId) {
    this.renderer.moveSourceId = provId;
    this.canvas.classList.toggle('move-mode', provId !== null);
  }

  onPeaceModeChanged(peaceMode) {
    this.renderer.peaceMode = peaceMode;
  }

  toggleAutoConquest() {
    if (this.isMultiplayer || !this.state || this.state.phase !== 'planning') return;
    if (this.autoConquestActive) {
      this.stopAutoConquest();
    } else {
      this.autoConquestActive = true;
      this.hud.activePopover = null;
      this.hud.exitMoveMode();
      this.renderer.fitTheater();
      this.hud.render();
      this.hud.toast('🤖 Genelkurmay Otomatik Fetih başladı! Gerçek kurallarla dünya fethi yürütülüyor...', 'success');
      this.runAutoConquestStep();
    }
  }

  stopAutoConquest() {
    this.autoConquestActive = false;
    if (this.autoConquestTimer) {
      clearTimeout(this.autoConquestTimer);
      this.autoConquestTimer = null;
    }
    if (this.state && this.state.phase === 'planning') this.hud.render();
  }

  runAutoConquestStep() {
    if (!this.autoConquestActive || !this.state || this.state.phase !== 'planning') return;
    const myId = this.state.playerNationId;
    if (!this.state.nations[myId]?.alive) {
      this.stopAutoConquest();
      return;
    }

    // Run 2 legitimate turns per UI frame tick so the live map smoothly animates rapid continental conquest!
    for (let i = 0; i < 2; i++) {
      const check = planGrandMarshalTurn(this.state, myId);
      if (check.conqueredAll) {
        this.stopAutoConquest();
        this.victoryBannerDismissed = false;
        this.hud.render();
        this.hud.toast(`👑 ZAFER! ${this.state.nations[myId].name} TÜM DÜNYAYI FETHETTİ!`, 'success');
        return;
      }
      resolveTurn(this.state);
      if (this.state.provinces.every((p) => p.ownerId === myId)) {
        this.stopAutoConquest();
        this.victoryBannerDismissed = false;
        this.hud.render();
        this.hud.toast(`👑 ZAFER! ${this.state.nations[myId].name} TÜM DÜNYAYI FETHETTİ!`, 'success');
        return;
      }
    }

    this.hud.render();
    this.autoConquestTimer = setTimeout(() => this.runAutoConquestStep(), 75);
  }

  nextTurn() {
    if (!this.state || this.state.phase !== 'planning') return;
    if (this.autoConquestActive) this.stopAutoConquest();

    if (this.isMultiplayer) {
      const nextReady = !Boolean(this.mpSelf?.ready);
      this.mp.send({ type: 'set_ready', ready: nextReady });
      return;
    }

    this.hud.activePopover = null;
    this.hud.exitMoveMode();
    this.state.phase = 'resolving';
    this.hud.render();

    const result = resolveTurn(this.state);

    this.renderer.playTurnAnimations(result.movements, result.battles, () => {
      this.state.phase = 'planning';
      const playerId = this.state.playerNationId;

      const myBattles = result.battles.filter(
        (b) => b.attackerId === playerId || b.defenderId === playerId
      );
      if (myBattles.length > 0) {
        const wins = myBattles.filter((b) => b.winnerId === playerId).length;
        const losses = myBattles.length - wins;
        this.hud.toast(
          `Tur ${this.state.turn - 1} Muharebeleri: ${wins} Zafer, ${losses} Yenilgi! Detaylar için Günlük'e bakın.`,
          wins >= losses ? 'success' : 'error'
        );
      }

      if (!this.state.nations[playerId]?.alive) {
        this.hud.toast('Devletiniz tüm topraklarını kaybetti! Sayfayı yenileyerek yeni oyun başlatabilirsiniz.', 'error');
      }

      this.tutorial.notifyAction('turn_resolved');
      this.hud.render();
    });
  }

  bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (!this.state || this.state.phase !== 'planning') return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        this.nextTurn();
      } else if (e.code === 'Escape') {
        if (this.hud.moveSourceId !== null) this.hud.exitMoveMode();
        else if (this.hud.activePopover) {
          this.hud.activePopover = null;
          this.hud.render();
        } else if (this.hud.peaceModal) this.hud.closePeaceModal();
        else if (this.hud.activeDrawer) {
          this.hud.activeDrawer = null;
          this.hud.render();
        }
      } else if (e.key === '+' || e.key === '=') {
        this.renderer.zoomBy(1.2);
      } else if (e.key === '-') {
        this.renderer.zoomBy(0.83);
      }
    });
  }
}

const app = new AoH2Controller();
app.init().catch((err) => {
  console.error('Oyun başlatma hatası:', err);
});
