// Verbindung zum Steam-Client: Lobby, Einladungen und Pakete zwischen den Spielern.
// Läuft nur im Hauptprozess, das Spiel selbst sieht nie die Steam-Schnittstelle.
const JOIN_REQUESTED = 8, LOBBY_CHAT = 5, P2P_REQUEST = 6, FRIENDS_ONLY = 1, UNRELIABLE = 1, RELIABLE = 2;
const CLOUD_FILE = 'spielstand.json', CLOUD_EVERY = 60000, CLOUD_MAX = 8e6, ACH = /^[A-Z0-9_]{3,60}$/;

class Steam {
  constructor(appId, load = () => require('steamworks.js')) { this.appId = appId; this.load = load; this.api = null; this.lobby = null; this.members = new Set(); this.wanted = null; this.onmsg = this.onleft = this.onjoin = () => {}; }
  start() { // darf scheitern (Steam läuft nicht) und wird dann beim nächsten Versuch wiederholt
    if (this.api) return true;
    try { this.api = this.load().init(this.appId); } catch (e) { this.error = String(e?.message || e); return false; }
    const on = this.api.callback.register;
    this.handles = [
      on(P2P_REQUEST, e => { const id = BigInt(e.remote); this.refresh(); if (this.members.has(String(id))) this.api.networking.acceptP2PSession(id); }),
      on(LOBBY_CHAT, () => this.refresh()),
      on(JOIN_REQUESTED, e => this.onjoin(String(BigInt(e.lobby_steam_id)))),
    ];
    this.timers = [setInterval(() => this.pump(), 10), setInterval(() => this.refresh(), 2000)];
    return true;
  }
  info() { return this.start() ? { ok: true, id: this.me(), name: this.api.localplayer.getName() } : { ok: false, error: this.error }; }
  me() { return String(this.api.localplayer.getSteamId().steamId64); }
  async create(max) { this.need(); this.leave(); this.lobby = await this.api.matchmaking.createLobby(FRIENDS_ONLY, max); this.lobby.setData('spiel', 'ebbe-und-fund'); this.refresh(); return { lobby: String(this.lobby.id), host: this.me() }; }
  async join(id) {
    this.need(); this.leave(); const lobby = await this.api.matchmaking.joinLobby(BigInt(id)); if (lobby.getData('spiel') !== 'ebbe-und-fund') { lobby.leave(); throw new Error('fremde Lobby'); }
    this.lobby = lobby; this.refresh(); return { lobby: String(lobby.id), host: String(lobby.getOwner().steamId64) };
  }
  need() { if (!this.start()) throw new Error('Steam läuft nicht'); }
  leave() { if (this.lobby) try { this.lobby.leave(); } catch { /* war schon weg */ } this.lobby = null; this.members.clear(); }
  invite() { if (this.lobby) this.lobby.openInviteDialog(); }
  refresh() {
    if (!this.lobby) return; const now = new Set(this.lobby.getMembers().map(m => String(m.steamId64))), old = this.members; this.members = now; for (const id of old) if (!now.has(id)) this.onleft(id);
  }
  send(id, text, reliable) { if (!this.api || !this.members.has(id)) return false; return this.api.networking.sendP2PPacket(BigInt(id), reliable ? RELIABLE : UNRELIABLE, Buffer.from(text, 'utf8')); }
  pump() {
    const N = this.api.networking; for (let i = 0, n; i < 500 && (n = N.isP2PPacketAvailable()) > 0; i++) { const p = N.readP2PPacket(n), id = String(p.steamId.steamId64); if (this.members.has(id)) this.onmsg(id, Buffer.from(p.data).subarray(0, p.size).toString('utf8')); }
  }
  // Sprache und Gerät laut Steam. Ohne Steam entscheidet das Spiel selbst.
  system() { if (!this.start()) return null; const get = f => { try { return f(); } catch { return null; } }; return { lang: get(() => this.api.apps.currentGameLanguage()), deck: !!get(() => this.api.utils.isSteamRunningOnSteamDeck()) }; }
  // Bildschirmtastatur von Steam, für Spieler am Controller. null: abgebrochen oder nicht verfügbar
  async type(title, text) { if (!this.start()) return null; try { return await this.api.utils.showGamepadTextInput(0, 0, title.slice(0, 60), 40, text.slice(0, 40)); } catch { return null; } }
  // read: welche hat der Spieler schon? sonst: diese freischalten
  achievements(ids, read) {
    if (!this.start() || !Array.isArray(ids)) return []; const A = this.api.achievement, done = [];
    for (const id of ids) if (ACH.test(id)) try { if (A.isActivated(id)) done.push(id); else if (!read && A.activate(id)) done.push(id); } catch { /* in Steamworks nicht angelegt */ }
    return done;
  }
  // ---- Steam Cloud: höchstens einmal je Minute schreiben, beim Beenden den letzten Stand nachreichen
  get cloud() { if (!this.start()) return null; try { const c = this.api.cloud; return c.isEnabledForAccount() && c.isEnabledForApp() ? c : null; } catch { return null; } }
  cloudRead() { const c = this.cloud; try { return c?.fileExists(CLOUD_FILE) ? c.readFile(CLOUD_FILE) : null; } catch { return null; } }
  cloudWrite(text) { // verspricht true, sobald genau dieser Stand geschrieben ist
    if (typeof text !== 'string' || text.length > CLOUD_MAX || !this.cloud) return false; this.next?.done(false);
    return new Promise(done => { this.next = { text, done }; const wait = (this.wrote || 0) + CLOUD_EVERY - Date.now(); if (wait <= 0) this.cloudFlush(); else this.cloudTimer ||= setTimeout(() => this.cloudFlush(), wait); });
  }
  cloudFlush() { clearTimeout(this.cloudTimer); this.cloudTimer = null; const n = this.next; this.next = null; if (!n) return; let ok = false; try { ok = !!this.cloud?.writeFile(CLOUD_FILE, n.text); } catch { /* bleibt lokal */ } this.wrote = Date.now(); n.done(ok); }
  cloudDelete() { this.next?.done(false); this.next = null; clearTimeout(this.cloudTimer); this.cloudTimer = null; const c = this.cloud; try { if (c?.fileExists(CLOUD_FILE)) c.deleteFile(CLOUD_FILE); } catch { /* bleibt liegen */ } this.wrote = 0; }
  stop() { this.cloudFlush(); this.timers?.forEach(clearInterval); this.leave(); }
}
// Steam startet das Spiel nach einer Einladung mit „+connect_lobby <id>“
const lobbyFrom = argv => { const i = argv.indexOf('+connect_lobby'); return i >= 0 && /^\d{5,20}$/.test(argv[i + 1] || '') ? argv[i + 1] : null; };
module.exports = { Steam, lobbyFrom };
