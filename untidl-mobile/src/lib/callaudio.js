// Where a call's sound comes out: the earpiece (held to the ear, like a phone call) or the loudspeaker.
// Android: modules/untidl-call (AudioManager's communication device, and the screen goes dark against the ear).
// iPhone: modules/untidl-audio (AVAudioSession's output, and the same proximity screen-off).
// Both are native: an app from before them (an update sent over the air) has no speaker button, and calls stay as they were.
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import UntidlCall from '../../modules/untidl-call/src/UntidlCallModule';
import { sendWeb } from './web';
import { nativeCalls } from './call';

const ios = Platform.OS === 'ios' ? requireOptionalNativeModule('UntidlAudio') : null;
const impl = ios || (typeof UntidlCall.setCallAudio === 'function' ? UntidlCall : null);

/** can this app switch it at all (a build with the native part) */
export const canRoute = !!impl;

// iPhone: the call's microphone is the web layer's (WKWebView), and changing the phone's sound setup under it in a
// call (category, mode) cut it off: the other side heard nothing. So on iPhone the setup is left to the web layer,
// unless the speaker button is pressed (`asked`); after that the web layer opens its microphone again ('remic').
let routed = false, remic = null;

/** in a call (active) with the sound on the loudspeaker or not; not active = back to normal. `asked`: the speaker
 * button was pressed */
export function setCallAudio(active, speaker, asked = false) {
  // the app's own calls (lib/call.js): WebRTC follows the phone's sound setup, so it is always set (earpiece or speaker)
  if (ios && nativeCalls()) { try { ios.setCallAudio(!!active, !!speaker); } catch {} return; }
  if (ios) {
    if (!active) { clearTimeout(remic); if (routed) { routed = false; try { ios.setCallAudio(false, false); } catch {} } return; }
    if (!asked && !routed) return;
    routed = true;
    try { ios.setCallAudio(true, !!speaker); } catch {}
    clearTimeout(remic);
    remic = setTimeout(() => sendWeb({ type: 'remic' }), 900);
    return;
  }
  try { impl?.setCallAudio(!!active, !!speaker); } catch {}
}

// A live (app/live.js) on iPhone: WebRTC puts the phone in "voice call" sound (earpiece, call volume: quiet, and the
// phone acting as if in a call). A live is watched like a video: on the loudspeaker (headphones when plugged in), set
// again a few times as WebRTC sets its own up when the sound starts; and back to normal playback when it's left.
let liveTimers = [];
export function liveSound(on, inCall = false) {
  if (!ios) return;
  liveTimers.forEach(clearTimeout);
  liveTimers = [];
  // (builds with setLiveAudio: normal sound; older ones: at least the loudspeaker instead of the earpiece)
  const set = (v) => { try { if (typeof ios.setLiveAudio === 'function') ios.setLiveAudio(v); else ios.setCallAudio(v, v); } catch {} };
  if (!on) { if (!inCall) set(false); return; } // (a call still going keeps its sound)
  for (const ms of [0, 800, 2000, 4000, 8000]) liveTimers.push(setTimeout(() => set(true), ms));
}
