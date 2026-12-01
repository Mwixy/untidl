// Errors in the app: sent to the server's log (server/index.js 'client:error') so a crash on a phone can be found,
// and shown on screen with a way to carry on, instead of the app closing (which a release build does on any error).
import { Platform } from 'react-native';
import { S, changed, req } from './data';
import { VERSION } from './config';

export function report(error, where = '') {
  const e = error instanceof Error ? error : new Error(String(error));
  req('client:error', { app: `${Platform.OS} ${VERSION}`, where: where || S.viewing || '', message: e.message, stack: e.stack || '' }).catch?.(() => {});
}

// every error nobody caught (in a tap, a timer, a promise): reported; a fatal one shows the error screen
const g = globalThis.ErrorUtils;
if (g?.setGlobalHandler) {
  const prev = g.getGlobalHandler?.();
  g.setGlobalHandler((error, fatal) => {
    report(error, fatal ? 'fatal' : 'error');
    if (__DEV__) return prev?.(error, fatal);
    if (fatal) { S.crash = String(error?.message || error); changed(); }
  });
}
