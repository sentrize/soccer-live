import type { Match, MatchEvent } from "@/lib/types";

/**
 * Typed broadcast event bus. Decouples the simulation feed from the visual
 * layers: the 3D stadium (fireworks/confetti/camera punch), the goal-overlay
 * HUD, and the scene director all subscribe here instead of importing each
 * other. Zero React coupling — safe to call from useFrame / setInterval.
 */

export type BroadcastEvent =
  | { type: "GOAL"; matchId: string; team: "home" | "away"; match: Match; event?: MatchEvent; priority: "HIGH" | "NORMAL" }
  | { type: "RED_CARD"; matchId: string; team: "home" | "away"; match: Match; event?: MatchEvent }
  | { type: "KICKOFF"; matchId: string; match: Match }
  | { type: "FULLTIME"; matchId: string; match: Match }
  | { type: "SCENE_CHANGE"; sceneId: string; cameraPreset: string }
  | { type: "MOMENTUM"; matchId: string; value: number };

type Handler = (e: BroadcastEvent) => void;

class EventBus {
  private handlers = new Set<Handler>();

  on(handler: Handler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  /** Subscribe to a single event type. Returns an unsubscribe fn. */
  onType<T extends BroadcastEvent["type"]>(
    type: T,
    handler: (e: Extract<BroadcastEvent, { type: T }>) => void,
  ): () => void {
    const wrapped: Handler = (e) => {
      if (e.type === type) handler(e as Extract<BroadcastEvent, { type: T }>);
    };
    this.handlers.add(wrapped);
    return () => this.handlers.delete(wrapped);
  }

  emit(e: BroadcastEvent) {
    for (const h of this.handlers) {
      try {
        h(e);
      } catch (err) {
        // A misbehaving listener must never kill the 24/7 stream.
        console.error("[eventBus] handler error", err);
      }
    }
  }

  clear() {
    this.handlers.clear();
  }
}

/** Global singleton — survives HMR in dev via globalThis. */
const g = globalThis as unknown as { __wcEventBus?: EventBus };
export const eventBus = g.__wcEventBus ?? (g.__wcEventBus = new EventBus());
