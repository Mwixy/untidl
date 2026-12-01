// Text and TextInput: on iPhone the system font (SF Pro, as every iOS app); on Android Inter, the web app's font.
// Inter comes as fixed weights (assets/fonts/Inter-400 … 800, built in by the expo-font plugin): fontWeight picks the file.
// Emoji in any text are drawn as Twemoji pictures, as the web app draws them (lib/emoji.js), so they look the same in
// every part of the app and on every phone, not the phone's own emoji. (A text box can't hold pictures: there the
// phone's emoji stay.)
import { Platform, Text as RNText, TextInput as RNTextInput, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { EMOJI, twemoji } from '../lib/emoji';

const FAMILY = { 100: 400, 200: 400, 300: 400, 400: 400, normal: 400, 500: 500, 600: 600, 700: 700, bold: 700, 800: 800, 900: 800 };
function inter(style) {
  if (Platform.OS === 'ios') return style;
  const f = StyleSheet.flatten(style) || {};
  if (f.fontFamily) return style; // (code and the like keep their own font)
  return [style, { fontFamily: `Inter-${FAMILY[f.fontWeight || 400] || 400}`, fontWeight: 'normal' }];
}

// (quick check first: most texts have no emoji and stay exactly as they were)
const HAS = /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u;
function pictures(str, size, key) {
  const out = [];
  let last = 0, i = 0;
  for (const m of str.matchAll(EMOJI)) {
    // (©, ® and ™ stay letters)
    if (/^[©®™]$/.test(m[0])) continue;
    if (m.index > last) out.push(str.slice(last, m.index));
    out.push(<Image key={`${key}e${i++}`} source={{ uri: twemoji(m[0]) }} style={{ width: size, height: size }} contentFit="contain" cachePolicy="memory-disk" />);
    last = m.index + m[0].length;
  }
  if (!i) return str;
  if (last < str.length) out.push(str.slice(last));
  return out;
}
function withTwemoji(children, style) {
  const has = (c) => (typeof c === 'string' ? HAS.test(c) : Array.isArray(c) && c.some(has));
  if (!has(children)) return children;
  const size = Math.round(((StyleSheet.flatten(style) || {}).fontSize || 14) * 1.15);
  const walk = (c, k) => (typeof c === 'string' ? pictures(c, size, k) : Array.isArray(c) ? c.map((x, j) => walk(x, `${k}.${j}`)) : c);
  return walk(children, 't');
}

export function Text({ style, children, ...props }) {
  return <RNText {...props} style={inter(style)}>{withTwemoji(children, style)}</RNText>;
}
// (no autofill unless a box asks for it: Android's password manager took the message box for a login and offered
// saved emails and passwords over the keyboard. A box that wants it says so: autoComplete="email", secureTextEntry…)
export function TextInput({ style, ...props }) {
  const wants = props.secureTextEntry || (props.autoComplete && props.autoComplete !== 'off');
  return <RNTextInput {...(wants ? {} : { autoComplete: 'off', importantForAutofill: 'no', textContentType: 'none' })} {...props} style={inter(style)} />;
}
