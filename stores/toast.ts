"use client";
import { create } from "zustand";

export interface Toast {
  id: number;
  title: string;
  body?: string;
  icon?: string;
  kind?: "achievement" | "level" | "info" | "error";
}

interface ToastState {
  toasts: Toast[];
  push: (t: Omit<Toast, "id">, ms?: number) => void;
  dismiss: (id: number) => void;
}

let nextId = 1;
export const useToast = create<ToastState>((set, get) => ({
  toasts: [],
  push(t, ms = 5000) {
    const id = nextId++;
    set({ toasts: [...get().toasts, { ...t, id }] });
    setTimeout(() => get().dismiss(id), ms);
  },
  dismiss(id) {
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },
}));
export const toast = (t: Omit<Toast, "id">, ms?: number) => useToast.getState().push(t, ms);
