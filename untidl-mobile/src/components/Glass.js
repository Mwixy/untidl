// Liquid Glass: Apple's own glass (iOS 26's SwiftUI .glassEffect, through Expo UI) behind whatever is put in it; on
// older iPhones and on Android a dark, see-through frosted look with a thin light edge. The children are normal
// React Native views on top of the glass.
//   <Glass radius={30} style={…}>…</Glass>          a panel, a pill (radius = half the height) or a circle
import { Platform, StyleSheet, View } from 'react-native';

const LIQUID = Platform.OS === 'ios' && parseInt(String(Platform.Version), 10) >= 26;
let UI = null;
if (LIQUID) {
  try {
    const ui = require('@expo/ui/swift-ui');
    const mod = require('@expo/ui/swift-ui/modifiers');
    if (ui.Host && ui.RoundedRectangle && mod.glassEffect) UI = { ...ui, ...mod };
  } catch { UI = null; }
}

/** is it Apple's real glass here (iOS 26) */
export const liquidGlass = !!UI;

export function Glass({ radius = 999, style, children, tint, clear = false, pointerEvents }) {
  const r = typeof radius === 'number' ? radius : 999;
  return (
    <View pointerEvents={pointerEvents} style={[{ borderRadius: r }, !UI && st.frost, tint && !UI ? { backgroundColor: tint } : null, style]}>
      {UI ? (
        <UI.Host style={[StyleSheet.absoluteFill, { borderRadius: r }]} pointerEvents="none">
          <UI.RoundedRectangle cornerRadius={r} modifiers={[
            UI.foregroundStyle('#00000000'),
            UI.glassEffect({ glass: { variant: clear ? 'clear' : 'regular', ...(tint ? { tint } : {}) }, shape: 'roundedRectangle', cornerRadius: r }),
          ]} />
        </UI.Host>
      ) : null}
      {children}
    </View>
  );
}

const st = StyleSheet.create({
  frost: { backgroundColor: 'rgba(40,40,44,0.72)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
});
