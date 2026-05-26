import { create } from "zustand";

type ThemeMode = "dark" | "light";

type TopologyUIState = {
  selectedNodeId: string | null;
  searchText: string;
  activeFilters: string[];
  viewport: { zoom: number; x: number; y: number };
  themeMode: ThemeMode;
  setSelectedNodeId: (id: string | null) => void;
  setSearchText: (value: string) => void;
  setActiveFilters: (filters: string[]) => void;
  setViewport: (zoom: number, x: number, y: number) => void;
  setThemeMode: (mode: ThemeMode) => void;
};

export const useTopologyUIStore = create<TopologyUIState>((set) => ({
  selectedNodeId: null,
  searchText: "",
  activeFilters: [],
  viewport: { zoom: 1, x: 0, y: 0 },
  themeMode: "dark",
  setSelectedNodeId: (id) => set({ selectedNodeId: id }),
  setSearchText: (value) => set({ searchText: value }),
  setActiveFilters: (filters) => set({ activeFilters: filters }),
  setViewport: (zoom, x, y) => set({ viewport: { zoom, x, y } }),
  setThemeMode: (mode) => set({ themeMode: mode })
}));