import { Client, IMessage, StompSubscription } from "@stomp/stompjs";

type DestinationCallback = (message: IMessage) => void;

interface ManagedSubscription {
  destination: string;
  callback: DestinationCallback;
  stompSub?: StompSubscription;
}

const DEACTIVATE_GRACE_MS = 150;

function resolveBrokerUrl(): string {
  const explicitUrl = import.meta.env.VITE_WS_URL;
  if (explicitUrl) return explicitUrl;
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws`;
}

class SharedStompManager {
  private client: Client | null = null;
  private subscriptions = new Map<string, ManagedSubscription>();
  private connectionListeners = new Set<(connected: boolean) => void>();
  private connected = false;
  private subCounter = 0;
  private deactivatePromise: Promise<void> | null = null;
  private deactivateTimer: ReturnType<typeof setTimeout> | null = null;

  private ensureClient(): Client {
    if (this.client) return this.client;

    const client = new Client({
      brokerURL: resolveBrokerUrl(),
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => {
        this.connected = true;
        this.notifyConnectionListeners(true);
        this.subscriptions.forEach((entry) => {
          try {
            entry.stompSub?.unsubscribe();
          } catch {
            // Ignore stale subscription cleanup
          }
          entry.stompSub = client.subscribe(entry.destination, entry.callback);
        });
      },
      onDisconnect: () => {
        this.connected = false;
        this.notifyConnectionListeners(false);
      },
      onWebSocketClose: () => {
        this.connected = false;
        this.notifyConnectionListeners(false);
      },
      onStompError: (frame) => {
        console.error("[STOMP] Broker error:", frame.headers["message"], frame.body);
      },
    });

    this.client = client;
    return client;
  }

  private clearDeactivateTimer() {
    if (this.deactivateTimer !== null) {
      clearTimeout(this.deactivateTimer);
      this.deactivateTimer = null;
    }
  }

  private scheduleDeactivate() {
    this.clearDeactivateTimer();
    this.deactivateTimer = setTimeout(() => {
      this.deactivateTimer = null;
      if (this.subscriptions.size === 0) {
        void this.safeDeactivate();
      }
    }, DEACTIVATE_GRACE_MS);
  }

  private async safeDeactivate(): Promise<void> {
    this.clearDeactivateTimer();
    if (!this.client) return;
    if (this.deactivatePromise) {
      await this.deactivatePromise;
      return;
    }
    if (!this.client.active && !this.client.connected) {
      return;
    }

    this.connected = false;
    this.notifyConnectionListeners(false);

    this.deactivatePromise = Promise.resolve(this.client.deactivate())
      .catch(() => {
        // Ignore websocket close race during route transition/logout
      })
      .finally(() => {
        this.deactivatePromise = null;
        if (this.subscriptions.size > 0 && this.client && !this.client.active) {
          this.client.activate();
        }
      });

    await this.deactivatePromise;
  }

  subscribe(destination: string, callback: DestinationCallback): () => void {
    this.clearDeactivateTimer();
    const client = this.ensureClient();
    const id = `sub-${++this.subCounter}`;
    const entry: ManagedSubscription = { destination, callback };
    this.subscriptions.set(id, entry);

    if (client.connected) {
      entry.stompSub = client.subscribe(destination, callback);
    } else if (!client.active && !this.deactivatePromise) {
      client.activate();
    }

    return () => {
      const existing = this.subscriptions.get(id);
      if (existing?.stompSub && this.client?.connected) {
        try {
          existing.stompSub.unsubscribe();
        } catch {
          // Ignore unsubscribe when socket is closing
        }
      }
      this.subscriptions.delete(id);
      if (this.subscriptions.size === 0) {
        this.scheduleDeactivate();
      }
    };
  }

  publish(destination: string, body: unknown): boolean {
    if (!this.client?.connected) {
      return false;
    }
    this.client.publish({
      destination,
      body: JSON.stringify(body),
    });
    return true;
  }

  async reconnect(): Promise<void> {
    this.clearDeactivateTimer();
    if (!this.client) return;
    await this.safeDeactivate();
    if (this.subscriptions.size > 0 && !this.client.active) {
      this.client.activate();
    }
  }

  onConnectionChange(listener: (connected: boolean) => void): () => void {
    this.connectionListeners.add(listener);
    listener(this.connected);
    return () => {
      this.connectionListeners.delete(listener);
    };
  }

  private notifyConnectionListeners(isConnected: boolean) {
    this.connectionListeners.forEach((listener) => listener(isConnected));
  }
}

export const stompManager = new SharedStompManager();
