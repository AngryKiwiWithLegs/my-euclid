/**
 * Bridge layer: the only place responsible for checking whether window.myEuclid exists and for async action boilerplate.
 * Components always access local IPC through api(), and the browser preview path gets a readable error here in one place.
 */
import { t, translateMessage } from "@/lib/i18n";

type Bridge = NonNullable<Window["myEuclid"]>;

export const isDesktop =
  typeof window !== "undefined" && Boolean(window.myEuclid);

export function api(): Bridge {
  if (!window.myEuclid)
    throw new Error(
      t(
        "The local desktop interface is unavailable; launch the desktop version with `pnpm dev:desktop`."
      )
    );
  return window.myEuclid;
}

export function toUserMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error) || !error.message) return fallback;
  // Electron puts the channel name in front of errors from the main process
  return translateMessage(
    error.message.replace(
      /^Error invoking remote method '[^']*': (?:\w*Error: )?/,
      ""
    )
  );
}

interface RunActionOptions {
  setBusy?: (busy: boolean) => void;
  notify?: (message: string, duration?: number) => void;
  fallbackError: string;
  work: () => Promise<void>;
}

/** Unified busy/notify/finally async action boilerplate, replacing the try-catch structure copied across components. */
export async function runAction({
  setBusy,
  notify,
  fallbackError,
  work,
}: RunActionOptions): Promise<void> {
  try {
    setBusy?.(true);
    await work();
  } catch (error) {
    notify?.(toUserMessage(error, fallbackError));
  } finally {
    setBusy?.(false);
  }
}
