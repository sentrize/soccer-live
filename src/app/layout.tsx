import type { Metadata, Viewport } from "next";
import "./globals.css";
import { fontVariables } from "./fonts";
import { Providers } from "@/components/providers/Providers";

export const metadata: Metadata = {
  title: "Football World Cup Live",
  description:
    "A world-class, fully automated Football World Cup live broadcast dashboard for continuous 24/7 streaming.",
};

export const viewport: Viewport = {
  themeColor: "#05060d",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${fontVariables} h-full`}>
      <body className="min-h-full bg-base text-ink-soft antialiased overflow-hidden font-ui">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
