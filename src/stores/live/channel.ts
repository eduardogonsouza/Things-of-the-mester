import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/helpers/auth/supabaseClient";
import { LIVE_CHANNEL_NAME, readLiveMessage, type LiveMessage } from "@/stores/live/protocol";

const BROADCAST_EVENT = "live";
const MAX_SUBSCRIBE_FAILURES = 3;

export type LiveRole = "master" | "player";

export interface LiveChannel {
  post: (message: LiveMessage) => void;
  close: () => void;
}

export interface LiveChannelOptions {
  role: LiveRole;
  remoteTabletopId?: string;
  onRemoteReady?: () => void;
}

interface RemoteTopics {
  inbound: string;
  outbound: string;
}

function remoteTopics(role: LiveRole, tabletopId: string): RemoteTopics {
  const downlink = `tabletop:${tabletopId}`;
  const uplink = `tabletop-uplink:${tabletopId}`;
  return role === "master"
    ? { inbound: uplink, outbound: downlink }
    : { inbound: downlink, outbound: uplink };
}

export function openLiveChannel(
  onMessage: (message: LiveMessage) => void,
  { role, remoteTabletopId, onRemoteReady }: LiveChannelOptions,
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
      ? openRemoteMirror(
          supabase,
          remoteTopics(role, remoteTabletopId),
          onMessage,
          onRemoteReady,
        )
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

function privateChannel(supabase: SupabaseClient, topic: string): RealtimeChannel {
  return supabase.channel(topic, {
    config: { private: true, broadcast: { self: false, ack: false } },
  });
}

function openRemoteMirror(
  supabase: SupabaseClient,
  topics: RemoteTopics,
  onMessage: (message: LiveMessage) => void,
  onReady?: () => void,
): LiveChannel {
  const inbound = privateChannel(supabase, topics.inbound);
  const outbound = privateChannel(supabase, topics.outbound);
  const joined = new Set<RealtimeChannel>();

  let failures = 0;
  let enabled = true;

  const disable = (reason: string | null) => {
    if (!enabled) return;
    enabled = false;
    void supabase.removeChannel(inbound);
    void supabase.removeChannel(outbound);
    if (reason) {
      console.warn(
        `[live] espelho remoto desativado (${reason}); a tela dos jogadores segue funcionando neste navegador.`,
      );
    }
  };

  const track =
    (channel: RealtimeChannel, topic: string) =>
    (status: string, error?: Error) => {
      if (status === "SUBSCRIBED") {
        failures = 0;
        joined.add(channel);
        if (joined.size === 2) onReady?.();
        return;
      }

      joined.delete(channel);
      if (status !== "CHANNEL_ERROR" && status !== "TIMED_OUT") {
        return;
      }
      failures += 1;
      console.warn(`[live] ${topic}: ${status}`, error ?? "");
      if (failures >= MAX_SUBSCRIBE_FAILURES) {
        disable(`${topic}: ${status}`);
      }
    };

  inbound.on("broadcast", { event: BROADCAST_EVENT }, ({ payload }) => {
    const message = readLiveMessage(payload);
    if (message) onMessage(message);
  });

  inbound.subscribe(track(inbound, topics.inbound));
  outbound.subscribe(track(outbound, topics.outbound));

  return {
    post: (message) => {
      if (!enabled || !joined.has(outbound)) return;
      void outbound.send({
        type: "broadcast",
        event: BROADCAST_EVENT,
        payload: message,
      });
    },
    close: () => disable(null),
  };
}
