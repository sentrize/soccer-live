import { BroadcastStage } from "@/components/broadcast/BroadcastStage";

/**
 * /broadcast — the fullscreen 1920×1080 kiosk captured by OBS.
 * Server shell rendering the client-only broadcast stage.
 */
export default function BroadcastPage() {
  return <BroadcastStage />;
}
