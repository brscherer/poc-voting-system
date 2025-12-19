// ============================================
// src/lib/RealtimeConnection.ts
// ============================================

import type { 
  RealtimeMessage, 
  ConnectionState,
  Candidate 
} from './types';

type ConnectionType = 'sse' | 'websocket' | 'polling';
type EventCallback = (data: any) => void;

export class RealtimeConnection {
  private electionId: string;
  private sseUrl: string;
  private wsUrl: string;
  
  private eventSource: EventSource | null = null;
  private websocket: WebSocket | null = null;
  private pollingInterval: number | null = null;
  
  private connectionType: ConnectionType | null = null;
  private isConnected: boolean = false;
  private reconnectAttempts: number = 0;
  private maxReconnectAttempts: number = 10;
  private reconnectDelay: number = 1000;
  private maxReconnectDelay: number = 30000;
  private reconnectTimer: number | null = null;
  
  private listeners: Map<string, EventCallback[]> = new Map();
  private heartbeatInterval: number | null = null;
  private lastMessageTime: number = Date.now();

  constructor(
    electionId: string,
    sseUrl: string,
    wsUrl: string
  ) {
    this.electionId = electionId;
    this.sseUrl = sseUrl;
    this.wsUrl = wsUrl;
    
    this.connect();
  }

  // ============================================
  // Connection Management
  // ============================================

  private connect(): void {
    // Try SSE first (preferred)
    if (this.supportsSSE()) {
      this.connectSSE();
    } else if (this.supportsWebSocket()) {
      this.connectWebSocket();
    } else {
      this.startPolling();
    }
  }

  private supportsSSE(): boolean {
    return typeof EventSource !== 'undefined';
  }

  private supportsWebSocket(): boolean {
    return typeof WebSocket !== 'undefined';
  }

  // ============================================
  // SSE Implementation
  // ============================================

  private connectSSE(): void {
    try {
      console.log('[SSE] Connecting to:', this.sseUrl);
      
      this.eventSource = new EventSource(this.sseUrl);
      this.connectionType = 'sse';

      this.eventSource.onopen = () => {
        console.log('[SSE] Connection established');
        this.handleConnectionOpen('sse');
      };

      this.eventSource.addEventListener('initialState', (e) => {
        console.log('[SSE] Received initial state');
        const data = JSON.parse(e.data);
        this.handleMessage({ type: 'INITIAL_STATE', data });
      });

      this.eventSource.addEventListener('voteUpdate', (e) => {
        const data = JSON.parse(e.data);
        this.handleMessage({ type: 'VOTE_UPDATE', data });
        this.lastMessageTime = Date.now();
      });

      this.eventSource.addEventListener('electionClosed', (e) => {
        const data = JSON.parse(e.data);
        this.handleMessage({ type: 'ELECTION_CLOSED', data });
      });

      this.eventSource.onerror = (error) => {
        console.error('[SSE] Connection error:', error);
        this.handleConnectionError('sse');
      };

      // Start heartbeat monitoring
      this.startHeartbeatMonitoring();

    } catch (error) {
      console.error('[SSE] Failed to create connection:', error);
      this.fallbackToWebSocket();
    }
  }

  // ============================================
  // WebSocket Implementation
  // ============================================

  private connectWebSocket(): void {
    try {
      console.log('[WebSocket] Connecting to:', this.wsUrl);
      
      this.websocket = new WebSocket(this.wsUrl);
      this.connectionType = 'websocket';

      this.websocket.onopen = () => {
        console.log('[WebSocket] Connection established');
        this.handleConnectionOpen('websocket');
        
        // Send ping every 30 seconds
        this.heartbeatInterval = window.setInterval(() => {
          if (this.websocket?.readyState === WebSocket.OPEN) {
            this.websocket.send(JSON.stringify({ type: 'PING' }));
          }
        }, 30000);
      };

      this.websocket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          
          // Ignore pong messages
          if (message.type === 'PONG') {
            this.lastMessageTime = Date.now();
            return;
          }
          
          this.handleMessage(message);
          this.lastMessageTime = Date.now();
        } catch (error) {
          console.error('[WebSocket] Failed to parse message:', error);
        }
      };

      this.websocket.onerror = (error) => {
        console.error('[WebSocket] Connection error:', error);
        this.handleConnectionError('websocket');
      };

      this.websocket.onclose = () => {
        console.log('[WebSocket] Connection closed');
        this.handleConnectionClose();
      };

      this.startHeartbeatMonitoring();

    } catch (error) {
      console.error('[WebSocket] Failed to create connection:', error);
      this.startPolling();
    }
  }

  // ============================================
  // Polling Fallback Implementation
  // ============================================

  private startPolling(): void {
    console.log('[Polling] Starting polling fallback');
    this.connectionType = 'polling';
    
    // Poll every 2 seconds
    this.pollingInterval = window.setInterval(async () => {
      try {
        const response = await fetch(
          `${this.sseUrl.replace('/stream/', '/api/')}/current`
        );
        const data = await response.json();
        
        this.handleMessage({ type: 'VOTE_UPDATE', data });
        
        if (!this.isConnected) {
          this.handleConnectionOpen('polling');
        }
      } catch (error) {
        console.error('[Polling] Request failed:', error);
        if (this.isConnected) {
          this.handleConnectionError('polling');
        }
      }
    }, 2000);
  }

  // ============================================
  // Connection State Handlers
  // ============================================

  private handleConnectionOpen(type: ConnectionType): void {
    this.isConnected = true;
    this.connectionType = type;
    this.reconnectAttempts = 0;
    
    this.emit('connected', { 
      type,
      timestamp: new Date().toISOString()
    });
  }

  private handleConnectionError(type: ConnectionType): void {
    console.error(`[${type}] Connection error occurred`);
    
    this.isConnected = false;
    this.emit('error', { 
      type,
      message: 'Connection error',
      timestamp: new Date().toISOString()
    });

    // Try fallback
    if (type === 'sse') {
      this.closeSSE();
      this.fallbackToWebSocket();
    } else if (type === 'websocket') {
      this.closeWebSocket();
      this.startPolling();
    } else {
      // Polling failed, try to reconnect
      this.scheduleReconnect();
    }
  }

  private handleConnectionClose(): void {
    this.isConnected = false;
    this.emit('disconnected', { 
      timestamp: new Date().toISOString()
    });
    this.scheduleReconnect();
  }

  private fallbackToWebSocket(): void {
    if (this.connectionType === 'websocket') return;
    
    console.log('[Connection] Falling back to WebSocket');
    if (this.supportsWebSocket()) {
      this.connectWebSocket();
    } else {
      this.startPolling();
    }
  }

  // ============================================
  // Reconnection Logic
  // ============================================

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[Connection] Max reconnection attempts reached');
      this.emit('maxReconnectAttemptsReached', {
        attempts: this.reconnectAttempts
      });
      return;
    }

    this.reconnectAttempts++;
    const delay = Math.min(
      this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1),
      this.maxReconnectDelay
    );

    console.log(
      `[Connection] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`
    );

    this.emit('reconnecting', {
      attempt: this.reconnectAttempts,
      maxAttempts: this.maxReconnectAttempts,
      delay
    });

    this.reconnectTimer = window.setTimeout(() => {
      this.connect();
    }, delay);
  }

  // ============================================
  // Heartbeat Monitoring
  // ============================================

  private startHeartbeatMonitoring(): void {
    // Check every 10 seconds if we've received messages
    this.heartbeatInterval = window.setInterval(() => {
      const timeSinceLastMessage = Date.now() - this.lastMessageTime;
      
      // If no message in 60 seconds, consider connection dead
      if (timeSinceLastMessage > 60000 && this.isConnected) {
        console.warn('[Heartbeat] No messages received, reconnecting');
        this.handleConnectionError(this.connectionType!);
      }
    }, 10000);
  }

  private stopHeartbeatMonitoring(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  // ============================================
  // Message Handling
  // ============================================

  private handleMessage(message: RealtimeMessage): void {
    switch (message.type) {
      case 'INITIAL_STATE':
        this.emit('initialState', message.data);
        break;
      case 'VOTE_UPDATE':
        this.emit('voteUpdate', message.data);
        break;
      case 'ELECTION_CLOSED':
        this.emit('electionClosed', message.data);
        break;
      default:
        console.warn('[Connection] Unknown message type:', message);
    }
  }

  // ============================================
  // Event Emitter
  // ============================================

  on(event: string, callback: EventCallback): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
  }

  off(event: string, callback: EventCallback): void {
    const callbacks = this.listeners.get(event);
    if (!callbacks) return;
    
    const index = callbacks.indexOf(callback);
    if (index > -1) {
      callbacks.splice(index, 1);
    }
  }

  private emit(event: string, data: any): void {
    const callbacks = this.listeners.get(event);
    if (!callbacks) return;
    
    callbacks.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error(`[Event] Error in ${event} callback:`, error);
      }
    });
  }

  // ============================================
  // Cleanup
  // ============================================

  private closeSSE(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }

  private closeWebSocket(): void {
    if (this.websocket) {
      this.websocket.close();
      this.websocket = null;
    }
  }

  private stopPolling(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }

  disconnect(): void {
    console.log('[Connection] Disconnecting');
    
    this.closeSSE();
    this.closeWebSocket();
    this.stopPolling();
    this.stopHeartbeatMonitoring();
    
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    
    this.isConnected = false;
    this.connectionType = null;
    this.listeners.clear();
  }

  // ============================================
  // Getters
  // ============================================

  getState(): ConnectionState {
    return {
      isConnected: this.isConnected,
      connectionType: this.connectionType,
      reconnectAttempts: this.reconnectAttempts
    };
  }
}