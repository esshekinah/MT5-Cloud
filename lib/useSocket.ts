"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";

// ── Types ────────────────────────────────────────────────────────
export interface MasterInfo {
  id: string;
  authenticated: boolean;
  lastSeen: number;
}

export interface SlaveInfo {
  id: string;
  authenticated: boolean;
  masterId: string;
  lastSeen: number;
}

export interface Trade {
  type: string;
  master: string;
  ticket: number;
  symbol: string;
  direction: number;
  orderType?: number;
  volume: number;
  openPrice: number;
  closePrice?: number;
  sl: number;
  tp: number;
  profit: number;
  swap: number;
  magic?: number;
  receivedAt?: number;
  closedAt?: number;
  modifiedAt?: number;
  _blocked?: boolean;
}

export interface AckEvent {
  type: string;
  slave: string;
  masterTicket: number;
  slaveTicket: number;
  ok: boolean;
  note: string;
  time: number;
}

export interface HeartbeatEvent {
  id: string;
  role: string;
  time: number;
}

export interface CopyFilters {
  marketOrders:     boolean;
  limitOrders:      boolean;
  stopOrders:       boolean;
  stopLimitOrders:  boolean;
  slModification:   boolean;
  tpModification:   boolean;
  copyClose:        boolean;
  partialClose:     boolean;
  copyMagicNumbers: boolean;
  invertDirection:  boolean;
}

export interface FilterMeta {
  [key: string]: { label: string; group: string; desc: string };
}

// symbolMaps[slaveId][masterSymbol] = slaveSymbol
export type SymbolMaps = Record<string, Record<string, string>>;

export interface ServerState {
  masters:    MasterInfo[];
  slaves:     SlaveInfo[];
  openTrades: Trade[];
  history:    Trade[];
  filters:    CopyFilters;
  filterMeta: FilterMeta;
  symbolMaps: SymbolMaps;
}

const DEFAULT_FILTERS: CopyFilters = {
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

const SERVER_URL = process.env.NEXT_PUBLIC_SERVER_URL || "";

// ── Hook ─────────────────────────────────────────────────────────
export function useSocket() {
  const socketRef = useRef<Socket | null>(null);

  const [connected,  setConnected]  = useState(false);
  const [state,      setState]      = useState<ServerState>({
    masters: [], slaves: [], openTrades: [], history: [],
    filters: DEFAULT_FILTERS, filterMeta: {}, symbolMaps: {},
  });
  const [ackLog,     setAckLog]     = useState<AckEvent[]>([]);
  const [heartbeats, setHeartbeats] = useState<HeartbeatEvent[]>([]);

  const fetchState = useCallback(async () => {
    try {
      const r    = await fetch(`${SERVER_URL}/api/state`);
      const data = (await r.json()) as ServerState;
      setState(data);
    } catch { /* keep last known state */ }
  }, []);

  useEffect(() => {
    const socket = io(SERVER_URL || undefined!, { transports: ["websocket"] });
    socketRef.current = socket;

    socket.on("connect",    () => { setConnected(true); fetchState(); });
    socket.on("disconnect", () => setConnected(false));
    socket.on("state",      (data: ServerState) => setState(data));

    socket.on("filters_updated", (f: CopyFilters) =>
      setState((prev) => ({ ...prev, filters: f }))
    );
    socket.on("symbol_maps_updated", (maps: SymbolMaps) =>
      setState((prev) => ({ ...prev, symbolMaps: maps }))
    );

    const refresh = () => fetchState();
    ["open_trade","close_trade","modify_trade",
     "master_connected","master_disconnected",
     "slave_connected","slave_disconnected"].forEach((e) => socket.on(e, refresh));

    socket.on("ack", (data: AckEvent) =>
      setAckLog((prev) => [data, ...prev].slice(0, 200))
    );
    socket.on("heartbeat", (data: HeartbeatEvent) =>
      setHeartbeats((prev) => [data, ...prev].slice(0, 50))
    );

    return () => { socket.disconnect(); };
  }, [fetchState]);

  // ── Actions ───────────────────────────────────────────────────

  const updateFilter = useCallback(
    (key: keyof CopyFilters, value: boolean) => {
      socketRef.current?.emit("update_filters", { [key]: value });
    }, []
  );

  const forceClose = useCallback(
    (slaveId: string, masterTicket: number) => {
      socketRef.current?.emit("force_close", { slaveId, masterTicket });
    }, []
  );

  /** Add or update a symbol mapping for a slave */
  const setSymbolMap = useCallback(
    (slaveId: string, masterSymbol: string, slaveSymbol: string) => {
      socketRef.current?.emit("set_symbol_map", { slaveId, masterSymbol, slaveSymbol });
    }, []
  );

  /** Remove one symbol mapping row */
  const removeSymbolMap = useCallback(
    (slaveId: string, masterSymbol: string) => {
      socketRef.current?.emit("remove_symbol_map", { slaveId, masterSymbol });
    }, []
  );

  /** Delete all mappings for a slave */
  const clearSlaveMap = useCallback(
    (slaveId: string) => {
      socketRef.current?.emit("clear_slave_symbol_map", { slaveId });
    }, []
  );

  return {
    connected, state, ackLog, heartbeats,
    updateFilter, forceClose,
    setSymbolMap, removeSymbolMap, clearSlaveMap,
  };
}
