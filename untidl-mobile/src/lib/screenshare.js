// Sharing the phone's screen in a call (lib/call.js setScreen).
// Android: react-native-webrtc's getDisplayMedia (the system asks "Start recording or casting?"; its foreground
//   service needs FOREGROUND_SERVICE_MEDIA_PROJECTION, in app.json from build 14).
// iPhone: the ReplayKit extension (targets/broadcast, from build 15) sends the screen to the app; getDisplayMedia
//   starts listening for it, then iOS's own "Start Broadcast" sheet is opened from a hidden picker (ScreenPicker,
//   kept in the root layout).
// Older builds have neither: they are asked to update instead.
import { useEffect, useRef } from 'react';
import { NativeModules, Platform, View, findNodeHandle } from 'react-native';
import Constants from 'expo-constants';
import { rtc } from './webrtc';

const BUILD = parseInt(Constants.nativeBuildVersion, 10) || 0;
/** can this build share its screen */
export const canShareScreen = () => !!rtc()?.mediaDevices?.getDisplayMedia && (Platform.OS === 'ios' ? BUILD >= 15 : Platform.OS === 'android' && BUILD >= 14);

let picker = null;
/** iPhone: iOS's "Start Broadcast" sheet (the screen-share extension is chosen in it already) */
export function showScreenPicker() {
  const tag = picker ? findNodeHandle(picker) : null;
  if (!tag) return false;
  try { NativeModules.ScreenCapturePickerViewManager?.show(tag); return true; } catch { return false; }
}

/** the hidden picker iOS needs on screen to open its sheet */
export function ScreenPicker() {
  const ref = useRef(null);
  useEffect(() => { picker = ref.current; return () => { if (picker === ref.current) picker = null; }; }, []);
  const W = Platform.OS === 'ios' && canShareScreen() ? rtc() : null;
  if (!W?.ScreenCapturePickerView) return null;
  const Picker = W.ScreenCapturePickerView;
  return <View pointerEvents="none" style={{ position: 'absolute', width: 1, height: 1, opacity: 0, left: -10, top: -10 }}><Picker ref={ref} style={{ width: 1, height: 1 }} /></View>;
}
