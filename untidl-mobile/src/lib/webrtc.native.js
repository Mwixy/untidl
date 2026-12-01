// WebRTC for lives (app/live.js): react-native-webrtc, only in builds that have it (app 1.5.0 and later). An older
// build that got this code in an update has no such native module, and just loading the package then fails
// ("new NativeEventEmitter() requires a non-null argument"), so it is only loaded when the native part is there; the
// live screen says "update the app" otherwise.
import { NativeModules, TurboModuleRegistry } from 'react-native';

let mod;
const native = () => {
  try { return !!(NativeModules.WebRTCModule || TurboModuleRegistry?.get?.('WebRTCModule')); } catch { return false; }
};
export function rtc() {
  if (mod !== undefined) return mod;
  if (!native()) { mod = null; return mod; }
  try {
    const m = require('react-native-webrtc');
    mod = m?.RTCPeerConnection && m?.mediaDevices ? m : null;
  } catch {
    mod = null;
  }
  return mod;
}
