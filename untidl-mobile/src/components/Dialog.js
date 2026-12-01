// Draws the app's pop-ups (lib/alert.js): a dark card in the middle of a dimmed screen, the title, the words, and
// the buttons (two side by side, more under each other; the main one filled, a dangerous one red, Cancel quiet).
// Put <DialogHost /> last in the root and in every screen shown over everything.
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from './Txt';
import { C } from '../lib/config';
import { addHost, done, useCurrent, useTopHost } from '../lib/alert';
import { t } from '../lib/i18n';

let keys = 0;

export function DialogHost({ base = false }) {
  const [key] = useState(() => ++keys);
  useEffect(() => addHost(key, base), [key, base]);
  const top = useTopHost();
  const d = useCurrent();
  if (top !== key || !d) return null;
  return <Dialog key={d.id} d={d} />;
}

function Dialog({ d }) {
  const { width, height } = useWindowDimensions();
  const a = useState(() => new Animated.Value(0))[0];
  const [leaving, setLeaving] = useState(false);
  useEffect(() => { Animated.timing(a, { toValue: 1, duration: 200, easing: Easing.bezier(0.2, 0.9, 0.1, 1), useNativeDriver: true }).start(); }, [a]);
  const buttons = d.buttons || [{ text: t('Okay') }];
  const cancel = buttons.find((b) => b.style === 'cancel');
  const close = (b) => {
    if (leaving) return;
    setLeaving(true);
    Animated.timing(a, { toValue: 0, duration: 140, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      done(d.id);
      if (b) setTimeout(() => b.onPress?.(), 0);
      else d.options?.onDismiss?.();
    });
  };
  // (tapping outside: the Cancel button, or nothing when there is no way to back out)
  const outside = () => { if (cancel) close(cancel); else if (d.options?.cancelable) close(null); };
  // two short buttons side by side, Cancel on the left; otherwise one under the other, Cancel last
  const row = buttons.length === 2 && buttons.every((b) => String(b.text || '').length <= 14);
  const ordered = row ? [...buttons].sort((x, y) => (x.style === 'cancel' ? -1 : y.style === 'cancel' ? 1 : 0)) : [...buttons].sort((x, y) => (x.style === 'cancel' ? 1 : y.style === 'cancel' ? -1 : 0));
  const main = ordered.filter((b) => b.style !== 'cancel' && b.style !== 'destructive').pop();
  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000 }]} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, st.dim, { opacity: a }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={outside} />
      </Animated.View>
      <View style={st.center} pointerEvents="box-none">
        <Animated.View style={[st.card, { width: Math.min(340, width - 48), maxHeight: height * 0.8, opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}>
          <ScrollView bounces={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
            {d.title ? <Text style={st.title}>{d.title}</Text> : null}
            {d.message ? <Text style={[st.message, !d.title && { color: C.strong, fontSize: 16 }]}>{d.message}</Text> : null}
          </ScrollView>
          <View style={[st.buttons, row && { flexDirection: 'row' }]}>
            {ordered.map((b, i) => {
              const kind = b.style === 'destructive' ? 'danger' : b.style === 'cancel' ? 'quiet' : b === main ? 'main' : 'other';
              return (
                <Pressable key={i} onPress={() => close(b)} style={({ pressed }) => [st.btn, row && { flex: 1 }, st[kind], pressed && { opacity: 0.75 }]}>
                  <Text style={[st.btnText, st[kind + 'Text']]} numberOfLines={2}>{b.text || t('Okay')}</Text>
                </Pressable>
              );
            })}
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  dim: { backgroundColor: 'rgba(0,0,0,0.6)' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  card: { borderRadius: 24, backgroundColor: C.bg2, padding: 22, paddingBottom: 16, gap: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.1)', shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 30, shadowOffset: { width: 0, height: 12 } },
  title: { color: C.strong, fontSize: 18.5, fontWeight: '800', textAlign: 'center', letterSpacing: -0.2 },
  message: { color: C.muted, fontSize: 15, lineHeight: 21, textAlign: 'center' },
  buttons: { gap: 8 },
  btn: { minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10 },
  btnText: { fontSize: 15.5, fontWeight: '700', textAlign: 'center' },
  main: { backgroundColor: C.brand },
  mainText: { color: C.onBrand },
  other: { backgroundColor: 'rgba(255,255,255,0.08)' },
  otherText: { color: C.strong },
  danger: { backgroundColor: 'rgba(237,66,69,0.16)' },
  dangerText: { color: C.red },
  quiet: { backgroundColor: 'transparent' },
  quietText: { color: C.muted },
});
