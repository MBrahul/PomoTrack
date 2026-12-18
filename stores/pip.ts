"use client";
import { create } from "zustand";

type DocPiP = { requestWindow: (o: { width: number; height: number }) => Promise<Window>; window?: Window | null };
export const getDocPiP = () =>
  typeof window !== "undefined" ? (window as unknown as { documentPictureInPicture?: DocPiP }).documentPictureInPicture : undefined;

function copyStyles(target: Document) {
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const style = target.createElement("style");
      style.textContent = Array.from(sheet.cssRules).map((r) => r.cssText).join("\n");
      target.head.appendChild(style);
    } catch {
      if (sheet.href) {
        const link = target.createElement("link");
        link.rel = "stylesheet";
        link.href = sheet.href;
        target.head.appendChild(link);
      }
    }
  }
}

interface PipState {
  win: Window | null;
  open: () => Promise<void>;
  close: () => void;
}

/** Single shared Document Picture-in-Picture window (opened by button or automatically by Chrome). */
export const usePip = create<PipState>((set, get) => ({
  win: null,
  async open() {
    const pip = getDocPiP();
    if (!pip || get().win) return;
    const w = await pip.requestWindow({ width: 300, height: 240 });
    copyStyles(w.document);
    w.document.title = "PomoTrack";
    w.document.body.style.margin = "0";
    w.document.documentElement.className = document.documentElement.className;
    w.document.documentElement.dataset.mode = document.documentElement.dataset.mode ?? "focus";
    w.addEventListener("pagehide", () => set({ win: null }));
    set({ win: w });
  },
  close() {
    get().win?.close();
    set({ win: null });
  },
}));
