import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Football World Cup Live — Broadcast",
  robots: { index: false, follow: false },
};

/** Fullscreen chrome-less kiosk shell — the OBS capture target. */
export default function BroadcastLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="kiosk fixed inset-0 bg-void">{children}</div>;
}
