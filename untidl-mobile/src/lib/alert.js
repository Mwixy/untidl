// The app's own pop-up, in place of the phone's system alert (React Native's Alert): the same call,
// Alert.alert(title, message, buttons, options), drawn by components/Dialog.js in the app's colours.
// There is a DialogHost at the root and one in each screen shown over everything (a full-screen modal, a sheet);
// the newest one that is open draws it, so it is never behind such a screen.
//   buttons: [{ text, onPress, style: 'cancel' | 'destructive' | 'default' }] (none: one "Okay")
//   options: { cancelable (tap outside = the cancel button), onDismiss }
import { useSyncExternalStore } from 'react';

let queue = []; // the pop-ups waiting, the first one showing
let hosts = []; // the hosts open, the newest last
let n = 0;
const subs = new Set();
const tell = () => { for (const f of subs) f(); };
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };

export const Alert = {
  alert(title, message, buttons, options) {
    queue = [...queue, { id: ++n, title: title == null ? '' : String(title), message: message == null ? '' : String(message), buttons: Array.isArray(buttons) && buttons.length ? buttons : null, options: options || {} }];
    tell();
  },
};

/** the pop-up on top (taken off the list when it is answered) */
export const current = () => queue[0] || null;
export function done(id) { queue = queue.filter((x) => x.id !== id); tell(); }

/** a host is open (returns: it closed); only the newest draws. `base`: the root's, used only when no screen has one */
export function addHost(key, base = false) { hosts = base ? [key, ...hosts] : [...hosts, key]; tell(); return () => { hosts = hosts.filter((x) => x !== key); tell(); }; }
export const useTopHost = () => useSyncExternalStore(subscribe, () => hosts[hosts.length - 1] ?? null);
export const useCurrent = () => useSyncExternalStore(subscribe, current);
