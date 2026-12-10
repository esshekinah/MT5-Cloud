//=================================================================
//  server.js  –  CloudCopyTrade  (Render-compatible unified server)
//
//  ONE port handles everything:
//    • Next.js  (HTTP)              – dashboard UI
//    • Socket.IO (/socket.io)       – real-time push to browser
//    • WebSocket (/ws/ea)           – MQL5 EAs connect here (cloud)
//    • TCP server (TCP_PORT)        – MQL5 EAs connect here (local/LAN)
//
//  On Render: set ENV vars, deploy as Web Service.
//  EAs use wss://your-app.onrender.com  (WebSocket mode)
//  Locally:   EAs use TCP localhost:4000 (raw TCP mode)
//
//  Build & start:
//    npm run build && npm start
//=================================================================
"use strict";

require("dotenv").config({ path: ".env.local" });

const net     = require("net");
const http    = require("http");
const path    = require("path");
const fs      = require("fs");
const { Server: IOServer } = require("socket.io");
const { WebSocketServer }  = require("ws");
const next    = require("next");
const winston = require("winston");

//─── Config ───────────────────────────────────────────────────────
const dev         = process.env.NODE_ENV !== "production";
const HTTP_PORT   = parseInt(process.env.PORT      || "3000");
const TCP_PORT    = parseInt(process.env.TCP_PORT  || "4000");
const GROUP_TOKEN = process.env.GROUP_TOKEN        || "SECRET_TOKEN_123";
const ENABLE_TCP  = process.env.ENABLE_TCP !== "false"; // set to "false" on Render

// Persistent data files – on Render these reset on deploy; use env vars as fallback
const DATA_DIR     = process.env.DATA_DIR || __dirname;
const FILTERS_FILE     = path.join(DATA_DIR, "filters.json");
const SYMBOL_MAPS_FILE = path.join(DATA_DIR, "symbolMaps.json");

//─── Logger ───────────────────────────────────────────────────────
const logger = winston.createLogger({
  level: "info",
  format: winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    winston.format.printf(({ timestamp, level, message }) =>
      `[${timestamp}] [${level.toUpperCase()}] ${message}`)
  ),
  transports: [
    new winston.transports.Console(),
    // Only log to file locally (not on Render which has ephemeral disk)
    ...(process.env.RENDER ? [] :
      [new winston.transports.File({ filename: "copytrade.log" })])
  ],
});

//=================================================================
//  COPY FILTERS
//=================================================================
const DEFAULT_FILTERS = {
  marketOrders:     true,
  limitOrders:      true,
  stopOrders:       true,
  stopLimitOrders:  true,
  slModification:   true,
  tpModification:   true,
  copyClose:        true,
  partialClose:     true,
  copyMagicNumbers: true,
  invertDirection:  false,
};

const FILTER_META = {
  marketOrders:    { label: "Market Orders",      group: "Order Types",   desc: "Instant BUY / SELL at current market price" },
  limitOrders:     { label: "Limit Orders",       group: "Order Types",   desc: "Buy Limit and Sell Limit pending orders" },
  stopOrders:      { label: "Stop Orders",        group: "Order Types",   desc: "Buy Stop and Sell Stop pending orders" },
  stopLimitOrders: { label: "Stop-Limit Orders",  group: "Order Types",   desc: "Buy Stop Limit and Sell Stop Limit orders" },
  slModification:  { label: "SL Modification",    group: "Modifications", desc: "Copy changes to Stop Loss level" },
  tpModification:  { label: "TP Modification",    group: "Modifications", desc: "Copy changes to Take Profit level" },
  copyClose:       { label: "Close Trades",        group: "Lifecycle",     desc: "Copy full position close events" },
  partialClose:    { label: "Partial Close",       group: "Lifecycle",     desc: "Copy partial position close (lot reduction)" },
  copyMagicNumbers:{ label: "Copy Magic Number",   group: "Extra",         desc: "Include the EA magic number on slave orders" },
  invertDirection: { label: "Invert Direction",    group: "Extra",         desc: "Flip BUY↔SELL on slaves (hedge mode)" },
};

function loadFilters() {
  try {
    if (fs.existsSync(FILTERS_FILE))
      return { ...DEFAULT_FILTERS, ...JSON.parse(fs.readFileSync(FILTERS_FILE, "utf8")) };
  } catch { logger.warn("Could not load filters.json — using defaults"); }
  return { ...DEFAULT_FILTERS };
}
function saveFilters(f) {
  try { fs.writeFileSync(FILTERS_FILE, JSON.stringify(f, null, 2)); }
  catch (e) { logger.warn("saveFilters: " + e.message); }
}
let filters = loadFilters();

function isAllowed(msg) {
  const ot = msg.orderType ?? 0;
  if (ot === 0 && !filters.marketOrders)    return false;
  if (ot === 1 && !filters.limitOrders)     return false;
  if (ot === 2 && !filters.stopOrders)      return false;
  if (ot === 3 && !filters.stopLimitOrders) return false;
  return true;
}
function applyFilters(msg) {
  const out = { ...msg };
  if (!filters.slModification)   out.sl = 0;
  if (!filters.tpModification)   out.tp = 0;
  if (!filters.copyMagicNumbers) delete out.magic;
  if (filters.invertDirection)   out.direction = out.direction === 0 ? 1 : 0;
  return out;
}
function applyFilterPatch(patch) {
  const updated = { ...filters };
  for (const key of Object.keys(DEFAULT_FILTERS))
    if (key in patch && typeof patch[key] === "boolean") updated[key] = patch[key];
  filters = updated;
  saveFilters(filters);
}

//=================================================================
//  SYMBOL MAPS
//=================================================================
function loadSymbolMaps() {
  try {
    if (fs.existsSync(SYMBOL_MAPS_FILE))
      return JSON.parse(fs.readFileSync(SYMBOL_MAPS_FILE, "utf8"));
  } catch { logger.warn("Could not load symbolMaps.json"); }
  return {};
}
function saveSymbolMaps() {
  try { fs.writeFileSync(SYMBOL_MAPS_FILE, JSON.stringify(symbolMaps, null, 2)); }
  catch (e) { logger.warn("saveSymbolMaps: " + e.message); }
}
let symbolMaps = loadSymbolMaps();

function resolveSymbol(slaveId, masterSymbol) {
  const map = symbolMaps[slaveId];
  return map?.[masterSymbol] ?? masterSymbol;
}
function setSymbolMapping(slaveId, master, slave) {
  if (!symbolMaps[slaveId]) symbolMaps[slaveId] = {};
  symbolMaps[slaveId][master] = slave;
  saveSymbolMaps();
}
function removeSymbolMapping(slaveId, master) {
  if (symbolMaps[slaveId]) {
    delete symbolMaps[slaveId][master];
    if (!Object.keys(symbolMaps[slaveId]).length) delete symbolMaps[slaveId];
  }
  saveSymbolMaps();
}
function clearSlaveSymbolMap(slaveId) {
  delete symbolMaps[slaveId];
  saveSymbolMaps();
}

//=================================================================
//  STATE
//=================================================================
const masters     = new Map();
const slaves      = new Map();
const trades      = new Map();
const history     = [];
const MAX_HISTORY = 500;

let io; // set after Next.js prepare()

function pushHistory(t) { history.unshift(t); if (history.length > MAX_HISTORY) history.pop(); }

function dashboardState() {
  return {
    masters:    [...masters.values()].map(({ socket: _s, ws: _w, ...m }) => m),
    slaves:     [...slaves.values()].map(({ socket: _s, ws: _w, ...s }) => s),
    openTrades: [...trades.values()],
    history:    history.slice(0, 100),
    filters,
    filterMeta: FILTER_META,
    symbolMaps,
  };
}

function broadcast(event, data) { if (io) io.emit(event, data); }
function broadcastState()       { broadcast("state", dashboardState()); }

//=================================================================
//  EA CLIENT ABSTRACTION
//  Wraps both a raw TCP socket and a WebSocket with the same API:
//    client.send(obj)   – send JSON
//    client.destroy()   – close connection
//    client.destroyed   – boolean
//=================================================================
function makeClient(tcpSocket, wsSocket) {
  if (tcpSocket) {
    return {
      send(obj) {
        if (tcpSocket.destroyed) return;
        try { tcpSocket.write(JSON.stringify(obj) + "\n"); } catch {}
      },
      destroy() { try { tcpSocket.destroy(); } catch {} },
      get destroyed() { return tcpSocket.destroyed; },
      type: "tcp",
    };
  } else {
    const { WebSocket } = require("ws");
    return {
      send(obj) {
        if (wsSocket.readyState !== WebSocket.OPEN) return;
        try { wsSocket.send(JSON.stringify(obj)); } catch {}
      },
      destroy() { try { wsSocket.terminate(); } catch {} },
      get destroyed() { const { WebSocket } = require("ws"); return wsSocket.readyState !== WebSocket.OPEN; },
      type: "ws",
    };
  }
}

//=================================================================
//  CORE MESSAGE HANDLER  (shared by TCP and WebSocket paths)
//=================================================================
function handleMsg(client, raw, state) {
  const msg = (() => { try { return JSON.parse(raw.trim()); } catch { return null; } })();
  if (!msg) { logger.warn(`Bad JSON [${state.remote}]: ${raw.slice(0, 80)}`); return; }

  logger.info(`← [${state.clientId || state.remote}] ${msg.type}`);

  function forwardToSlaves(masterId, payload) {
    for (const [slaveId, slave] of slaves) {
      if (slave.masterId === masterId && slave.authenticated) {
        const mapped = { ...payload };
        if (mapped.symbol) {
          const resolved = resolveSymbol(slaveId, mapped.symbol);
          if (resolved !== mapped.symbol) {
            logger.info(`  symbol map [${slaveId}]: ${mapped.symbol} → ${resolved}`);
            mapped.symbol = resolved;
          }
        }
        slave.client.send(mapped);
      }
    }
  }

  switch (msg.type) {

    case "auth": {
      if (msg.token !== GROUP_TOKEN) {
        client.send({ type: "error", code: "INVALID_TOKEN" });
        client.destroy(); return;
      }

      if (msg.role === "master") {
        const existing = masters.get(msg.id);
        if (existing && !existing.client.destroyed && existing.client === client) {
          client.send({ type: "auth_ok", role: "master", id: msg.id }); break;
        }
        if (existing) try { existing.client.destroy(); } catch {}
        state.clientId   = msg.id;
        state.clientRole = "master";
        masters.set(msg.id, { id: msg.id, client, authenticated: true, lastSeen: Date.now() });
        client.send({ type: "auth_ok", role: "master", id: msg.id });
        logger.info(`Master OK: ${msg.id} [${client.type}]`);
        broadcast("master_connected", { id: msg.id });

      } else if (msg.role === "slave") {
        const existing = slaves.get(msg.id);
        if (existing && !existing.client.destroyed && existing.client === client) {
          client.send({ type: "auth_ok", role: "slave", id: msg.id }); break;
        }
        if (existing && existing.client !== client) try { existing.client.destroy(); } catch {}
        state.clientId   = msg.id;
        state.clientRole = "slave";
        slaves.set(msg.id, {
          id: msg.id, client, authenticated: true,
          masterId: msg.master, lastSeen: Date.now(),
        });
        client.send({ type: "auth_ok", role: "slave", id: msg.id });
        logger.info(`Slave OK: ${msg.id} → ${msg.master} [${client.type}]`);
        broadcast("slave_connected", { id: msg.id, masterId: msg.master });

        // Replay open trades and pending orders
        for (const [, trade] of trades) {
          if (trade.master === msg.master && isAllowed(trade)) {
            const msgType = trade.type === "pending_order" ? "pending_order" : "open_trade";
            const mapped  = { ...applyFilters(trade), type: msgType, replay: true };
            if (mapped.symbol) mapped.symbol = resolveSymbol(msg.id, mapped.symbol);
            client.send(mapped);
          }
        }
      }
      broadcastState(); break;
    }

    case "heartbeat": {
      const entry = masters.get(state.clientId) || slaves.get(state.clientId);
      if (entry) entry.lastSeen = Date.now();
      broadcast("heartbeat", { id: state.clientId, role: state.clientRole, time: msg.time });
      break;
    }

    case "open_trade": {
      if (state.clientRole !== "master") return;
      const m = masters.get(state.clientId);
      if (!m?.authenticated) return;
      m.lastSeen = Date.now();
      const trade = { ...msg, receivedAt: Date.now() };
      trades.set(msg.ticket, trade);
      logger.info(`OPEN #${msg.ticket} ${msg.symbol} ${msg.direction===0?"BUY":"SELL"} ${msg.volume}`);
      if (isAllowed(msg)) forwardToSlaves(msg.master, applyFilters(trade));
      else { logger.info(`  → BLOCKED`); trade._blocked = true; }
      broadcast("open_trade", trade); broadcastState(); break;
    }

    case "pending_order": {
      if (state.clientRole !== "master") return;
      const m = masters.get(state.clientId);
      if (!m?.authenticated) return;
      m.lastSeen = Date.now();
      const order = { ...msg, receivedAt: Date.now() };
      trades.set(msg.ticket, order);
      logger.info(`PENDING #${msg.ticket} ${msg.symbol} dir=${msg.direction} type=${msg.orderType} @${msg.openPrice}`);
      if (isAllowed(msg)) forwardToSlaves(msg.master, applyFilters(order));
      else { logger.info(`  → BLOCKED`); order._blocked = true; }
      broadcast("pending_order", order); broadcastState(); break;
    }

    case "cancel_order": {
      if (state.clientRole !== "master") return;
      const existing = trades.get(msg.ticket);
      trades.delete(msg.ticket);
      if (existing) pushHistory({ ...existing, ...msg, cancelledAt: Date.now() });
      logger.info(`CANCEL order #${msg.ticket}`);
      forwardToSlaves(msg.master, { ...msg });
      broadcast("cancel_order", msg); broadcastState(); break;
    }

    case "modify_order": {
      if (state.clientRole !== "master") return;
      const order = trades.get(msg.ticket);
      if (order) {
        order.openPrice  = msg.openPrice;
        order.limitPrice = msg.limitPrice;
        if (filters.slModification) order.sl = msg.sl;
        if (filters.tpModification) order.tp = msg.tp;
        order.modifiedAt = Date.now();
      }
      logger.info(`MODIFY order #${msg.ticket} @${msg.openPrice}`);
      forwardToSlaves(msg.master, { ...msg });
      broadcast("modify_order", msg); break;
    }

    case "order_filled": {
      if (state.clientRole !== "master") return;
      const orderEntry = trades.get(msg.orderTicket);
      if (orderEntry) {
        trades.delete(msg.orderTicket);
        trades.set(msg.posTicket, { ...orderEntry, ticket: msg.posTicket,
          type: "open_trade", orderType: 0, filledAt: Date.now() });
      }
      logger.info(`FILLED #${msg.orderTicket} → pos #${msg.posTicket}`);
      forwardToSlaves(msg.master, { ...msg });
      broadcast("order_filled", msg); broadcastState(); break;
    }

    case "close_trade": {
      if (state.clientRole !== "master") return;
      const m = masters.get(state.clientId);
      if (m) m.lastSeen = Date.now();
      const isPartial = msg.partialClose === true;
      const existing  = trades.get(msg.ticket) || {};
      const closed    = { ...existing, ...msg, closedAt: Date.now() };
      if (isPartial) {
        if (trades.get(msg.ticket)) trades.get(msg.ticket).volume = msg.remainingVolume ?? msg.volume;
        logger.info(`PARTIAL CLOSE #${msg.ticket}`);
        if (filters.partialClose) forwardToSlaves(msg.master, { ...msg });
      } else {
        trades.delete(msg.ticket);
        pushHistory(closed);
        logger.info(`CLOSE #${msg.ticket}`);
        if (filters.copyClose) forwardToSlaves(msg.master, { ...msg });
      }
      broadcast("close_trade", closed); broadcastState(); break;
    }

    case "modify_trade": {
      if (state.clientRole !== "master") return;
      const trade = trades.get(msg.ticket);
      const slChanged = trade && trade.sl !== msg.sl;
      const tpChanged = trade && trade.tp !== msg.tp;
      if (trade) {
        if (filters.slModification) trade.sl = msg.sl;
        if (filters.tpModification) trade.tp = msg.tp;
        trade.modifiedAt = Date.now();
      }
      logger.info(`MODIFY pos #${msg.ticket} SL=${msg.sl} TP=${msg.tp}`);
      if (slChanged || tpChanged) forwardToSlaves(msg.master, { ...msg });
      broadcast("modify_trade", msg); break;
    }

    case "open_ack":
    case "close_ack":
    case "modify_ack":
    case "pending_ack":
    case "cancel_ack":
    case "modify_order_ack": {
      const slave = slaves.get(state.clientId);
      if (slave) slave.lastSeen = Date.now();
      logger.info(`ACK [${state.clientId}] ${msg.type} ok=${msg.ok}`);
      broadcast("ack", msg); break;
    }

    case "pong": break;
    default: logger.warn(`Unknown msg type: ${msg.type}`);
  }
}

//=================================================================
//  TCP SERVER  (local / LAN use)
//=================================================================
if (ENABLE_TCP) {
  const tcpServer = net.createServer((socket) => {
    const remote = `${socket.remoteAddress}:${socket.remotePort}`;
    const state  = { remote, clientId: null, clientRole: null };
    const client = makeClient(socket, null);

    logger.info(`TCP connect: ${remote}`);
    socket.setEncoding("utf8");
    socket.setKeepAlive(true, 10000);

    let buffer = "";
    socket.on("data", (chunk) => {
      buffer += chunk;
      let idx;
      while ((idx = buffer.indexOf("\n")) !== -1) {
        const raw = buffer.slice(0, idx).trim();
        buffer    = buffer.slice(idx + 1);
        if (raw) handleMsg(client, raw, state);
      }
    });

    socket.on("close", () => {
      logger.info(`TCP close: ${remote} (${state.clientId})`);
      cleanupClient(state);
    });
    socket.on("error", (e) => {
      logger.warn(`TCP error [${remote}]: ${e.message}`);
      cleanupClient(state);
    });
  });

  tcpServer.listen(TCP_PORT, () =>
    logger.info(`TCP server on port ${TCP_PORT}`)
  );
}

//=================================================================
//  CLEANUP helper (shared by TCP and WebSocket)
//=================================================================
function cleanupClient(state) {
  if (state.clientRole === "master" && state.clientId) {
    masters.delete(state.clientId);
    broadcast("master_disconnected", { id: state.clientId });
  }
  if (state.clientRole === "slave" && state.clientId) {
    slaves.delete(state.clientId);
    broadcast("slave_disconnected", { id: state.clientId });
  }
  broadcastState();
}

//=================================================================
//  NEXT.JS + HTTP + SOCKET.IO + WEBSOCKET EA ENDPOINT
//=================================================================
const nextApp     = next({ dev, dir: __dirname });
const nextHandler = nextApp.getRequestHandler();

nextApp.prepare().then(() => {
  const httpServer = http.createServer((req, res) => {
    const url = req.url ?? "/";

    if (url === "/api/state" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(dashboardState()));
    }
    if (url === "/api/history" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(history.slice(0, 200)));
    }
    if (url === "/api/filters" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ filters, meta: FILTER_META }));
    }
    if (url === "/api/filters" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        try {
          applyFilterPatch(JSON.parse(body));
          if (io) { io.emit("filters_updated", filters); broadcastState(); }
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(filters));
        } catch { res.writeHead(400); res.end("Bad JSON"); }
      });
      return;
    }
    if (url === "/api/symbol-maps" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify(symbolMaps));
    }
    if (url === "/api/symbol-maps" && (req.method === "POST" || req.method === "DELETE")) {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        try {
          const { slaveId, masterSymbol, slaveSymbol } = JSON.parse(body);
          if (!slaveId || !masterSymbol) { res.writeHead(400); res.end("slaveId and masterSymbol required"); return; }
          if (req.method === "POST") setSymbolMapping(slaveId, masterSymbol.trim().toUpperCase(), slaveSymbol.trim());
          else removeSymbolMapping(slaveId, masterSymbol.trim().toUpperCase());
          if (io) { io.emit("symbol_maps_updated", symbolMaps); broadcastState(); }
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify(symbolMaps));
        } catch { res.writeHead(400); res.end("Bad JSON"); }
      });
      return;
    }
    if (url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({
        ok: true, uptime: process.uptime(),
        masters: masters.size, slaves: slaves.size,
      }));
    }
    nextHandler(req, res);
  });

  //── Socket.IO (browser dashboard) ────────────────────────────
  io = new IOServer(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"] },
  });

  io.on("connection", (socket) => {
    logger.info(`Dashboard WS: ${socket.id}`);
    socket.emit("state", dashboardState());

    socket.on("update_filters", (patch) => {
      applyFilterPatch(patch);
      io.emit("filters_updated", filters);
      broadcastState();
    });
    socket.on("set_symbol_map", ({ slaveId, masterSymbol, slaveSymbol }) => {
      if (!slaveId || !masterSymbol || !slaveSymbol) return;
      setSymbolMapping(slaveId, masterSymbol.trim().toUpperCase(), slaveSymbol.trim());
      io.emit("symbol_maps_updated", symbolMaps); broadcastState();
    });
    socket.on("remove_symbol_map", ({ slaveId, masterSymbol }) => {
      if (!slaveId || !masterSymbol) return;
      removeSymbolMapping(slaveId, masterSymbol.trim().toUpperCase());
      io.emit("symbol_maps_updated", symbolMaps); broadcastState();
    });
    socket.on("clear_slave_symbol_map", ({ slaveId }) => {
      if (slaveId) { clearSlaveSymbolMap(slaveId); io.emit("symbol_maps_updated", symbolMaps); broadcastState(); }
    });
    socket.on("force_close", ({ slaveId, masterTicket }) => {
      const slave = slaves.get(slaveId);
      if (slave?.authenticated) {
        slave.client.send({ type: "close_trade", ticket: masterTicket, time: Math.floor(Date.now()/1000) });
        logger.info(`force_close → ${slaveId} ticket=${masterTicket}`);
      }
    });
    socket.on("disconnect", () => logger.info(`Dashboard WS disconnect: ${socket.id}`));
  });

  //── WebSocket EA endpoint  /ws/ea  (Render / cloud) ──────────
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (req, socket, head) => {
    // Only handle our EA path; let Socket.IO handle its own upgrades
    if (req.url === "/ws/ea") {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    }
    // Socket.IO handles everything else via its own upgrade listener
  });

  wss.on("connection", (ws, req) => {
    const remote = req.socket.remoteAddress + ":" + req.socket.remotePort;
    const state  = { remote, clientId: null, clientRole: null };
    const client = makeClient(null, ws);

    logger.info(`WS EA connect: ${remote}`);

    // WebSocket messages arrive as complete JSON strings (no newline framing needed)
    ws.on("message", (data) => {
      handleMsg(client, data.toString(), state);
    });

    ws.on("close", () => {
      logger.info(`WS EA close: ${remote} (${state.clientId})`);
      cleanupClient(state);
    });
    ws.on("error", (e) => {
      logger.warn(`WS EA error [${remote}]: ${e.message}`);
      cleanupClient(state);
    });
  });

  httpServer.listen(HTTP_PORT, () => {
    logger.info(`HTTP + Socket.IO + WS EA on port ${HTTP_PORT}`);
    logger.info(`EA WebSocket path: ws://localhost:${HTTP_PORT}/ws/ea`);
    if (ENABLE_TCP) logger.info(`TCP EA path: localhost:${TCP_PORT}`);
  });

  // Stale-connection watchdog
  setInterval(() => {
    const now = Date.now();
    const TIMEOUT = 60_000;
    for (const [id, m] of masters) {
      if (now - m.lastSeen > TIMEOUT) {
        logger.warn(`Master ${id} timed out`);
        try { m.client.destroy(); } catch {}
        masters.delete(id);
        broadcast("master_disconnected", { id });
      }
    }
    for (const [id, s] of slaves) {
      if (now - s.lastSeen > TIMEOUT) {
        logger.warn(`Slave ${id} timed out`);
        try { s.client.destroy(); } catch {}
        slaves.delete(id);
        broadcast("slave_disconnected", { id });
      }
    }
    broadcastState();
  }, 30_000);
});
