import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/helpers/auth/supabaseClient";
import { LIVE_CHANNEL_NAME, readLiveMessage, type LiveMessage } from "@/stores/live/protocol";

const BROADCAST_EVENT = "live";
const MAX_SUBSCRIBE_FAILURES = 3;

export interface LiveChannel {
  post: (message: LiveMessage) => void;
  close: () => void;
}

function channelTopic(tabletopId: string): string {
  return `tabletop:${tabletopId}`;
}

export function openLiveChannel(
  onMessage: (message: LiveMessage) => void,
  remoteTabletopId?: string,
): LiveChannel {
  const local = createBroadcastChannel();
  if (local) {
    local.onmessage = (event: MessageEvent<unknown>) => {
      const message = readLiveMessage(event.data);
      if (message) onMessage(message);
    };
  }

  const supabase = remoteTabletopId ? getSupabaseClient() : null;
  const remote =
    supabase && remoteTabletopId
      ? openRemoteMirror(supabase, remoteTabletopId, onMessage)
      : null;

  return {
    post: (message) => {
      local?.postMessage(message);
      remote?.post(message);
    },
    close: () => {
      if (local) {
        local.onmessage = null;
        local.close();
      }
      remote?.close();
    },
  };
}

function createBroadcastChannel(): BroadcastChannel | null {
  if (typeof globalThis.BroadcastChannel !== "function") {
    return null;
  }
  try {
    return new globalThis.BroadcastChannel(LIVE_CHANNEL_NAME);
  } catch {
    return null;
  }
}

function openRemoteMirror(
  supabase: SupabaseClient,
  tabletopId: string,
  onMessage: (message: LiveMessage) => void,
): LiveChannel {
  const topic = channelTopic(tabletopId);
  const realtime = supabase.channel(topic, {
    config: { private: true, broadcast: { self: false, ack: false } },
  });

  let failures = 0;
  let enabled = true;

  const disable = (reason: string | null) => {
    if (!enabled) return;
    enabled = false;
    void supabase.removeChannel(realtime);
    if (reason) {
      console.warn(
        `[live] ${topic} desativado (${reason}); a tela dos jogadores segue funcionando neste navegador.`,
      );
    }
  };

  realtime.on("broadcast", { event: BROADCAST_EVENT }, ({ payload }) => {
    const message = readLiveMessage(payload);
    if (message) onMessage(message);
  });

  realtime.subscribe((status, error) => {
    if (status === "SUBSCRIBED") {
      failures = 0;
      return;
    }
    if (status !== "CHANNEL_ERROR" && status !== "TIMED_OUT") {
      return;
    }
    failures += 1;
    console.warn(`[live] ${topic}: ${status}`, error ?? "");
    if (failures >= MAX_SUBSCRIBE_FAILURES) {
      disable(status);
    }
  });

  return {
    post: (message) => {
      if (!enabled) return;
      void realtime.send({
        type: "broadcast",
        event: BROADCAST_EVENT,
        payload: message,
      });
    },
    close: () => disable(null),
  };
}
