// The keyboard library (react-native-keyboard-controller) only exists in builds from 1.4.0 on: on older ones the
// screens come as an update and fall back to React Native's own KeyboardAvoidingView.
import { Fragment } from 'react';
import { Dimensions, Keyboard, KeyboardAvoidingView as RNKeyboardAvoidingView, Platform, TurboModuleRegistry } from 'react-native';

let kc = null;
try { if (TurboModuleRegistry.get('KeyboardController')) kc = require('react-native-keyboard-controller'); } catch { kc = null; }

export const KeyboardProvider = kc ? kc.KeyboardProvider : Fragment;
export const KeyboardAvoidingView = kc ? kc.KeyboardAvoidingView : RNKeyboardAvoidingView;

/**
 * How far up a bar has to go to sit on the keyboard: cb(height), 0 when it's down; returns the unsubscribe.
 * Some Androids make the window smaller for the keyboard and some (edge-to-edge, and with the keyboard library) don't:
 * whatever the window already shrank by is taken off, so the bar is raised exactly once on every phone.
 */
export function onKeyboard(cb) {
  const ios = Platform.OS === 'ios';
  let base = Dimensions.get('window').height, kb = 0;
  const tell = () => cb(kb ? Math.max(0, Math.round(kb - Math.max(0, base - Dimensions.get('window').height))) : 0);
  const a = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (e) => { kb = e?.endCoordinates?.height || 0; tell(); });
  const b = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => { kb = 0; tell(); setTimeout(() => { if (!kb) base = Dimensions.get('window').height; }, 120); });
  // (the window can shrink a moment after the keyboard says it's up)
  const c = Dimensions.addEventListener('change', () => { if (kb) tell(); else base = Dimensions.get('window').height; });
  return () => { a.remove(); b.remove(); c?.remove?.(); };
}
