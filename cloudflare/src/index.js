/* Pictionary des fêtes : serveur de partie sur Cloudflare (Worker + un Durable Object par code de partie).

   Le jeu lui-même tourne toujours dans l'écran central ; ce serveur
   - relaie les messages entre l'écran central et les appareils, comme les relais MQTT, mais par le port HTTPS habituel :
     canal /h (écran central → appareils) et /p (appareils → écran central) ;
   - garde le dernier état publié de chaque partie : un appareil qui se connecte le reçoit tout de suite, et un appareil
     qui « prend le relais » (ou l'écran central qui revient) repart de l'état le plus récent.

   GET  /room/<code>?sub=h,p   WebSocket ; messages {"t":"/h"|"/p","d":{…}} renvoyés aux autres abonnés du canal
   GET  /room/<code>/state     {s, at, now} : dernier état et heure du dernier message de l'écran central            */

const ORIGINS = /^(https:\/\/(adrienvada\.fr|www\.adrienvada\.fr|adrienvada\.github\.io)|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/;
const DEAD_MS = 13000;          // même délai que dans la page : au-delà, l'écran central est considéré comme absent
const MAX_MSG = 32 * 1024;

const cors = (res, origin) => {
  const h = new Headers(res.headers);
  if (origin && ORIGINS.test(origin)) { h.set("Access-Control-Allow-Origin", origin); h.set("Vary", "Origin"); }
  h.set("Cache-Control", "no-store");
  return new Response(res.body, { status: res.status, headers: h });
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get("Origin");
    if (origin && !ORIGINS.test(origin)) return new Response("origin not allowed", { status: 403 });
    if (req.method === "OPTIONS") return cors(new Response(null, { status: 204 }), origin);
    const m = url.pathname.match(/^\/room\/([a-z0-9]{4})(\/state)?$/);
    if (!m) return cors(new Response("Pictionary des fêtes — relais", { status: 200 }), origin);
    const res = await env.ROOM.get(env.ROOM.idFromName(m[1])).fetch(req);
    return m[2] ? cors(res, origin) : res;
  },
};

// « a » passe avant « b » : plus de relais pris (ep), à égalité le plus petit identifiant d'écran (même règle que la page)
const outranks = (a, b) => (a.ep || 0) !== (b.ep || 0) ? (a.ep || 0) > (b.ep || 0) : String(a.hid || "") < String(b.hid || "");
// Ce qui compte dans un état, sans le chrono qui défile ni le numéro de message
const keyOf = s => JSON.stringify({ ...s, left: 0, q: 0 });

export class Room {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.last = null;           // {s, at}
    this.savedKey = ""; this.savedAt = 0;
    ctx.blockConcurrencyWhile(async () => {
      this.last = (await ctx.storage.get("last")) || null;
      if (this.last) { this.savedKey = keyOf(this.last.s); this.savedAt = this.last.at; }
    });
  }

  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname.endsWith("/state"))
      return Response.json({ s: this.last ? this.last.s : null, at: this.last ? this.last.at : 0, now: Date.now() });
    if (req.headers.get("Upgrade") !== "websocket") return new Response("WebSocket attendu", { status: 426 });
    const subs = [...new Set((url.searchParams.get("sub") || "").split(",").filter(x => x === "h" || x === "p"))];
    if (!subs.length) return new Response("sub=h ou sub=p", { status: 400 });
    const pair = new WebSocketPair(), [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, subs);      // hibernation : rien n'est facturé entre deux messages
    if (subs.includes("h") && this.last && this.last.s) server.send(JSON.stringify({ t: "/h", d: { s: this.last.s } }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, msg) {
    if (typeof msg !== "string" || msg.length > MAX_MSG) return;
    let m; try { m = JSON.parse(msg); } catch (e) { return; }
    if (!m || (m.t !== "/h" && m.t !== "/p") || !m.d || typeof m.d !== "object") return;
    for (const o of this.ctx.getWebSockets(m.t.slice(1))) if (o !== ws) { try { o.send(msg); } catch (e) {} }
    const s = m.d.s;
    if (m.t === "/h" && s && s.h === 1) await this.retain(s);
  }

  async retain(s) {
    const now = Date.now(), l = this.last && this.last.s;
    // Un ancien écran central revenu ne remplace pas l'état de celui qui a pris le relais (tant que ce dernier est actif)
    if (l && l.gid === s.gid && l.hid !== s.hid && !outranks(s, l) && now - this.last.at < DEAD_MS) return;
    this.last = { s, at: now };
    const k = keyOf(s);
    if (k !== this.savedKey || now - this.savedAt > 30000) {   // on n'écrit pas chaque seconde du chrono
      this.savedKey = k; this.savedAt = now;
      await this.ctx.storage.put("last", this.last);
    }
  }

  async webSocketClose(ws, code, reason) { try { ws.close(code, reason); } catch (e) {} }
  async webSocketError(ws) { try { ws.close(1011, "error"); } catch (e) {} }
}
