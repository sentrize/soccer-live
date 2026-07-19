import Link from "next/link";
import { BroadcastStage } from "@/components/broadcast/BroadcastStage";

/**
 * / — operator-facing preview of the broadcast (same stage, cursor visible,
 * with a link to the fullscreen OBS kiosk).
 */
export default function Home() {
  return (
    <main className="fixed inset-0 bg-void">
      <BroadcastStage />
      <div className="absolute bottom-4 right-4 z-50 flex gap-2">
        <Link
          href="/featured"
          className="glass-chip px-4 py-2 text-caption uppercase tracking-widest text-ink-mute transition-colors hover:text-gold"
        >
          Match Centre →
        </Link>
        <Link
          href="/broadcast"
          className="glass-chip px-4 py-2 text-caption uppercase tracking-widest text-ink-mute transition-colors hover:text-gold"
        >
          Open OBS Kiosk →
        </Link>
      </div>
    </main>
  );
}
