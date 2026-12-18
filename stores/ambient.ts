"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { startNoise, stopNoise, setNoiseVolume, type NoiseKind } from "@/lib/sound";

interface AmbientState {
  kind: NoiseKind | "off";
  volume: number;
  setKind: (k: NoiseKind | "off") => void;
  setVolume: (v: number) => void;
}

/** Ambient sound lives outside any page, so it keeps playing while you navigate. */
export const useAmbient = create<AmbientState>()(
  persist(
    (set, get) => ({
      kind: "off",
      volume: 50,
      setKind(k) {
        set({ kind: k });
        if (k === "off") stopNoise();
        else startNoise(k, get().volume);
      },
      setVolume(v) {
        set({ volume: v });
        setNoiseVolume(v);
      },
    }),
    // only the volume is remembered; browsers block audio until a click, so playback always starts "off"
    { name: "pomotrack:ambient", partialize: (s) => ({ volume: s.volume }) }
  )
);
