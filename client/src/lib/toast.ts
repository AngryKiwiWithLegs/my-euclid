/**
 * Global notification store: components at any level call useNotify() directly,
 * instead of passing it down through props; toast state only re-renders its one subscriber, ToastHost.
 */
import { create } from "zustand";
import type { Notify } from "./views";

interface ToastState {
  message: string | null;
  notify: Notify;
  dismiss: () => void;
}

let toastTimer: number | undefined;

export const useToastStore = create<ToastState>(set => ({
  message: null,
  notify: (message, duration = 3500) => {
    window.clearTimeout(toastTimer);
    set({ message });
    toastTimer = window.setTimeout(() => set({ message: null }), duration);
  },
  dismiss: () => {
    window.clearTimeout(toastTimer);
    set({ message: null });
  },
}));

export function useNotify(): Notify {
  return useToastStore(state => state.notify);
}
