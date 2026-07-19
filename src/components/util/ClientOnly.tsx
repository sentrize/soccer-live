"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Renders children only after mount. Prevents hydration mismatches for
 * subtrees whose content depends on the time-seeded simulation (which differs
 * between the server render and the client's first paint).
 */
export function ClientOnly({
  children,
  fallback = null,
}: {
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return <>{mounted ? children : fallback}</>;
}
