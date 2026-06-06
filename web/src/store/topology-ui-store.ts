import { create } from "zustand";
import { persist } from "zustand/middleware";

type ThemeMode = "dark" | "light";

type TopologyUIState = {
  selectedNodeId: string | null;
  selectedNodeIds: string[];
  searchText: string;
  activeFilters: string[];
  viewport: { zoom: number; x: number; y: number };
  themeMode: ThemeMode;
  nodePositions: Record<string, { x: number; y: number }>;
  savedFilterPresets: Record<string, string[]>;
  setSelectedNodeId: (id: string | null) => void;
  setSelectedNodeIds: (ids: string[]) => void;
  setSearchText: (value: string) => void;
  setActiveFilters: (filters: string[]) => void;
  setViewport: (zoom: number, x: number, y: number) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setNodePosition: (id: string, x: number, y: number) => void;
  saveFilterPreset: (name: string, filters: string[]) => void;
};

export const useTopologyUIStore = create<TopologyUIState>()(
  persist(
    (set) => ({
      selectedNodeId: null,
      selectedNodeIds: [],
      searchText: "",
      activeFilters: [],
      viewport: { zoom: 1, x: 0, y: 0 },
      themeMode: "dark",
      nodePositions: {},
      savedFilterPresets: {},
      setSelectedNodeId: (id) => set({ selectedNodeId: id }),
      setSelectedNodeIds: (ids) => set({ selectedNodeIds: ids }),
      setSearchText: (value) => set({ searchText: value }),
      setActiveFilters: (filters) => set({ activeFilters: filters }),
      setViewport: (zoom, x, y) => set({ viewport: { zoom, x, y } }),
      setThemeMode: (mode) => set({ themeMode: mode })
      ,
      setNodePosition: (id, x, y) =>
        set((state) => ({ nodePositions: { ...state.nodePositions, [id]: { x, y } } })),
      saveFilterPreset: (name, filters) =>
        set((state) => ({ savedFilterPresets: { ...state.savedFilterPresets, [name]: filters } }))
    }),
    {
      name: "networkscanner-topology-ui",
      partialize: (state) => ({ themeMode: state.themeMode, nodePositions: state.nodePositions, savedFilterPresets: state.savedFilterPresets })
    }
  )
);
