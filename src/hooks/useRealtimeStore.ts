import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AdminDashboardPayload,
  AvailabilityBlock,
  Booking,
  OccupiedRange,
  Property,
  PublicSyncPayload,
} from '../shared/types.ts';

export type SocketConnectionState = 'connecting' | 'connected' | 'reconnecting';

export function useRealtimeStore() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [occupiedRanges, setOccupiedRanges] = useState<OccupiedRange[]>([]);
  const [exchangeRate, setExchangeRate] = useState<number>(1200);
  const [updatedAt, setUpdatedAt] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminBookings, setAdminBookings] = useState<Booking[]>([]);
  const [adminBlocks, setAdminBlocks] = useState<AvailabilityBlock[]>([]);
  const [myBookings, setMyBookings] = useState<Booking[]>([]);
  const [socketState, setSocketState] = useState<SocketConnectionState>('connecting');

  const wsRef = useRef<WebSocket | null>(null);
  const adminTokenRef = useRef<string | null>(null);
  adminTokenRef.current = adminToken;

  const applyPublicPayload = useCallback((data: PublicSyncPayload) => {
    setProperties(data.properties);
    setOccupiedRanges(data.occupiedRanges);
    setExchangeRate(data.exchangeRate);
    setUpdatedAt(data.updatedAt);
    setLoading(false);
    setLoadError(null);
  }, []);

  const applyAdminPayload = useCallback(
    (data: AdminDashboardPayload) => {
      applyPublicPayload(data);
      setAdminBookings(data.bookings);
      setAdminBlocks(data.blocks);
      setMyBookings((prev) =>
        prev.map((mine) => data.bookings.find((b) => b.id === mine.id) || mine),
      );
    },
    [applyPublicPayload],
  );

  const fetchInitial = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('No se pudo cargar el catálogo');
      const data = (await res.json()) as PublicSyncPayload;
      applyPublicPayload(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Error de conexión');
      setLoading(false);
    }
  }, [applyPublicPayload]);

  useEffect(() => {
    void fetchInitial();
  }, [fetchInitial]);

  useEffect(() => {
    let closedByUnmount = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const connect = () => {
      if (closedByUnmount) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const tokenParam = adminTokenRef.current
        ? `?token=${encodeURIComponent(adminTokenRef.current)}`
        : '';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws${tokenParam}`);
      wsRef.current = ws;

      ws.onopen = () => {
        attempt = 0;
        setSocketState('connected');
        ws.send(JSON.stringify({ type: 'sync:request' }));
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as
            | { type: 'sync:public'; payload: PublicSyncPayload }
            | { type: 'sync:admin'; payload: AdminDashboardPayload };
          if (msg.type === 'sync:public') {
            applyPublicPayload(msg.payload);
          } else if (msg.type === 'sync:admin') {
            applyAdminPayload(msg.payload);
          }
        } catch {
          // Ignore malformed message
        }
      };

      ws.onclose = () => {
        if (closedByUnmount) return;
        setSocketState('reconnecting');
        const delay = Math.min(8000, 800 * Math.pow(1.5, attempt));
        attempt += 1;
        reconnectTimer = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      closedByUnmount = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [applyAdminPayload, applyPublicPayload]);

  const authenticateAdminSocket = useCallback(
    async (token: string) => {
      setAdminToken(token);
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'auth:admin', token }));
      }
      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as AdminDashboardPayload;
        applyAdminPayload(data);
      }
    },
    [applyAdminPayload],
  );

  const logoutAdmin = useCallback(() => {
    setAdminToken(null);
    setAdminBookings([]);
    setAdminBlocks([]);
  }, []);

  const recordUserBooking = useCallback((booking: Booking) => {
    setMyBookings((prev) => {
      const exists = prev.some((b) => b.id === booking.id);
      if (exists) {
        return prev.map((b) => (b.id === booking.id ? booking : b));
      }
      return [booking, ...prev];
    });
  }, []);

  return {
    properties,
    occupiedRanges,
    exchangeRate,
    updatedAt,
    loading,
    loadError,
    socketState,
    adminToken,
    adminBookings,
    adminBlocks,
    myBookings,
    authenticateAdminSocket,
    logoutAdmin,
    recordUserBooking,
    refetchPublic: fetchInitial,
  };
}
