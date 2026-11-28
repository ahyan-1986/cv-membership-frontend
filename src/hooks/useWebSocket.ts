import { useEffect, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { tokenStorage } from '@/api/client';
import { env } from '@/config/env';

interface WSMessage {
  type: string;
  data: unknown;
}

const MAX_RETRIES = 5;

/**
 * Opens a WebSocket to /ws?token=…&projectId=… and listens for
 * "notification" and "unread_count" messages, invalidating the
 * relevant React-Query caches automatically.
 * Gives up after MAX_RETRIES consecutive failures so it doesn't
 * spam the console when the server doesn't support WebSocket.
 */
export function useWebSocket(projectId: string | undefined) {
  const qc = useQueryClient();
  const wsRef = useRef<WebSocket | null>(null);
  const retryRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const connect = useCallback(() => {
    // WebSocket is disabled until the server/ingress supports WS upgrades.
    // Set VITE_WS_ENABLED=true in .env to enable.
    if (!env.WS_ENABLED) return;

    const token = tokenStorage.getToken();
    if (!token || !projectId) return;

    // Stop retrying after MAX_RETRIES consecutive failures
    if (retryRef.current >= MAX_RETRIES) return;

    // Build WebSocket URL relative to current host
    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const host = window.location.host;
    const url = `${proto}://${host}/ws?token=${encodeURIComponent(token)}&projectId=${encodeURIComponent(projectId)}`;

    const socket = new WebSocket(url);
    wsRef.current = socket;

    socket.onopen = () => {
      retryRef.current = 0;
    };

    socket.onmessage = (event) => {
      try {
        const msg: WSMessage = JSON.parse(event.data);
        if (msg.type === 'unread_count') {
          qc.setQueryData(['notif-unread', projectId], msg.data);
        } else if (msg.type === 'notification') {
          qc.invalidateQueries({ queryKey: ['notif-unread', projectId] });
          qc.invalidateQueries({ queryKey: ['notif-list', projectId] });
        }
      } catch {
        // ignore non-JSON frames
      }
    };

    socket.onclose = () => {
      wsRef.current = null;
      if (retryRef.current < MAX_RETRIES) {
        const delay = Math.min(1000 * 2 ** retryRef.current, 30_000);
        retryRef.current += 1;
        timerRef.current = setTimeout(connect, delay);
      }
    };

    socket.onerror = () => {
      socket.close();
    };
  }, [projectId, qc]);

  useEffect(() => {
    connect();

    return () => {
      clearTimeout(timerRef.current);
      retryRef.current = 0;
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);
}
