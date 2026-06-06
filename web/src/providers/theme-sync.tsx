"use client";

import { useEffect } from "react";
import { useTopologyUIStore } from "@/store/topology-ui-store";

export function ThemeSync() {
  const themeMode = useTopologyUIStore((s) => s.themeMode);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", themeMode);
  }, [themeMode]);

  return null;
}
