// Talking to the web app that runs behind the native screens (components/WebHost.js): it logs in and makes the
// calls. The page side is public/js/mobileapp.js ('accord:mobile' events in, ReactNativeWebView.postMessage out).
import UntidlCall from '../../modules/untidl-call/src/UntidlCallModule';

let webRef = null;
// the web layer's answers about a voice recording (public/js/mobileapp.js voiceCmd): whoever is listening
const vrecListeners = new Set();
export const onVrec = (fn) => { vrecListeners.add(fn); return () => vrecListeners.delete(fn); };
export const emitVrec = (m) => vrecListeners.forEach((fn) => fn(m));
let ready = false;
let queue = [];

export function setWebRef(ref) { webRef = ref; }
export function setWebReady(on) {
  ready = on;
  if (!on) return;
  const q = queue;
  queue = [];
  q.forEach(sendWeb);
}
/** an event for the page; kept until it has loaded */
export function sendWeb(detail) {
  if (!ready) return void queue.push(detail);
  const js = `window.dispatchEvent(new CustomEvent('accord:mobile', { detail: ${JSON.stringify(detail)} })); true;`;
  // the native way also works while the app is in the background (notification buttons during a call)
  if (!UntidlCall.evalJs?.(js)) webRef?.injectJavaScript(js);
}
