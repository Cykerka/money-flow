import { useEffect } from 'react';
import { BackHandler } from 'react-native';

/**
 * useAndroidBack — registers a handler for the hardware/gesture Back button.
 * Return true from `handler` to consume the event (e.g. close a sheet instead of leaving the screen).
 * Automatically unsubscribes on unmount.
 */
export function useAndroidBack(handler: () => boolean | undefined | void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      const r = handler();
      return r === true;
    });
    return () => sub.remove();
  }, [handler, enabled]);
}
