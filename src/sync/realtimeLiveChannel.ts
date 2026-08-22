import type { SupabaseClient } from "@supabase/supabase-js";
import { createLiveSyncChannel, type LiveSyncChannel } from "../liveSync";

const BROADCAST_EVENT = "live";

function channelTopic(tabletopId: string): string {
  return `tabletop:${tabletopId}`;
}

export function createRemoteLiveChannel(
  supabase: SupabaseClient,
  tabletopId: string,
): LiveSyncChannel {
  const local = createLiveSyncChannel();
  const realtime = supabase.channel(channelTopic(tabletopId), {
    config: { private: true, broadcast: { self: false, ack: false } },
  });

  const handle: LiveSyncChannel = {
    onmessage: null,
    postMessage(message) {
      local?.postMessage(message);
      void realtime
        .send({ type: "broadcast", event: BROADCAST_EVENT, payload: message })
        .then((result) => {
          if (result !== "ok") {
            console.warn(
              `[realtime] falha ao enviar em ${channelTopic(tabletopId)}: ${result}`,
            );
          }
        });
    },
    close() {
      local?.close();
      void supabase.removeChannel(realtime);
    },
  };

  if (local) {
    local.onmessage = (event) => handle.onmessage?.(event);
  }

  realtime.on("broadcast", { event: BROADCAST_EVENT }, ({ payload }) => {
    handle.onmessage?.(new MessageEvent("message", { data: payload }));
  });
  realtime.subscribe((status, err) => {
    if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      console.warn(
        `[realtime] ${channelTopic(tabletopId)}: ${status}`,
        err ?? "",
      );
    }
  });

  return handle;
}
