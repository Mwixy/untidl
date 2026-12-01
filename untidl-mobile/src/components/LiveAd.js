// The ads for lives around the app (server/lives.js lives:promo): before Christmas, "LIVE is coming this Christmas"
// with "Remind me" (and its Dalga); once open, "LIVE is here!" with "Go LIVE". LiveAd: a card for the top of a list
// (chats, notifications); LivePill: the small red LIVE button (Clips, Sosyal's title); LivePop: a card that slides in
// over the clips now and then.
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Text } from './Txt';
import { Icon, haptic } from './ui';
import { C } from '../lib/config';
import { onEvent, req, useS } from '../lib/data';
import { t } from '../lib/i18n';

const RED = '#ff2d55';
let cache = null, at = 0;
const closed = new Set(); // (closed this session, per place)
async function promo() {
  if (cache && Date.now() - at < 60e3) return cache;
  const r = await Promise.race([req('lives:promo'), new Promise((res) => setTimeout(() => res({ error: 'timeout' }), 4000))]);
  if (r.error || !r.rewards) return null;
  cache = r; at = Date.now();
  return r;
}
onEvent('lives:open', () => { cache = null; });
function usePromo() {
  const s = useS();
  const [p, setP] = useState(cache);
  useEffect(() => { if (s.ready && s.online) promo().then((r) => r && setP(r)); }, [s.ready, s.online]);
  return [p, setP];
}
const words = (p) => {
  const remind = p.rewards?.find((r) => r.k === 'remind');
  const first = p.rewards?.find((r) => r.k === 'first');
  return p.open
    ? { title: t('LIVE is here!'), sub: first && !first.done ? t('Go live for the first time and get {n} Dalga.', { n: first.n }) : t('Go live and get wave gifts from everyone watching.'), btn: t('Go LIVE') }
    : { title: t('LIVE is coming with the Christmas Update'), sub: p.reminded ? t("You'll be told when it opens, with your Dalga.") : t('Tap "Remind me" and get {n} Dalga when it opens.', { n: remind?.n || 0 }), btn: p.reminded ? t('See more') : t('Remind me') };
};
async function act(p, setP) {
  haptic.medium();
  if (!p.open && !p.reminded) { const r = await req('lives:remind', { on: true }); if (!r.error) { cache = r; setP?.(r); } }
  router.push('/lives');
}

export function LiveAd({ where }) {
  const [p, setP] = usePromo();
  const [, redraw] = useState(0);
  if (!p || closed.has(where)) return null;
  const w = words(p);
  return (
    <Pressable onPress={() => act(p, setP)} style={({ pressed }) => [st.ad, pressed && { opacity: 0.9 }]}>
      <View style={st.ic}><Icon name="videocam" size={20} color="#fff" /></View>
      <View style={{ flex: 1 }}><Text style={st.title} numberOfLines={1}>{w.title}</Text><Text style={st.sub} numberOfLines={2}>{w.sub}</Text></View>
      <View style={st.btn}><Text style={st.btnText}>{w.btn}</Text></View>
      <Pressable hitSlop={10} onPress={() => { closed.add(where); redraw((x) => x + 1); }}><Icon name="close" size={16} color={C.muted} /></Pressable>
    </Pressable>
  );
}

export function LivePill({ style }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => { const a = Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 1, duration: 800, useNativeDriver: true }), Animated.timing(pulse, { toValue: 0, duration: 800, useNativeDriver: true })])); a.start(); return () => a.stop(); }, [pulse]);
  return (
    <Pressable hitSlop={8} accessibilityLabel={t('LIVE')} onPress={() => { haptic.light(); router.push('/lives'); }} style={style}>
      <Animated.View style={[st.pill, { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }]}>
        <Icon name="sensors" size={20} color="#fff" />
      </Animated.View>
    </Pressable>
  );
}

/** now and then over the clips (not more than every 2 minutes; first after ~12 s) */
export function LivePop({ bottom = 90 }) {
  const [p, setP] = usePromo();
  const [show, setShow] = useState(false);
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let tm = setTimeout(function next() {
      setShow(true);
      Animated.spring(y, { toValue: 1, useNativeDriver: true, speed: 14 }).start();
      tm = setTimeout(() => { Animated.timing(y, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => setShow(false)); tm = setTimeout(next, 120e3); }, 9000);
    }, 12e3);
    return () => clearTimeout(tm);
  }, [y]);
  if (!p || !show || closed.has('pop')) return null;
  const w = words(p);
  return (
    <Animated.View style={[st.pop, { bottom, opacity: y, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] }]}>
      <Pressable onPress={() => { setShow(false); act(p, setP); }} style={st.popIn}>
        <View style={st.ic}><Icon name="videocam" size={20} color="#fff" /></View>
        <View style={{ flex: 1 }}><Text style={st.popTitle} numberOfLines={1}>{w.title}</Text><Text style={st.popSub} numberOfLines={2}>{w.sub}</Text></View>
        <View style={st.btn}><Text style={st.btnText}>{w.btn}</Text></View>
        <Pressable hitSlop={10} onPress={() => { closed.add('pop'); setShow(false); }}><Icon name="close" size={16} color="#fff" /></Pressable>
      </Pressable>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  ad: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, marginVertical: 8, padding: 10, borderRadius: 12, backgroundColor: C.bg2 },
  ic: { width: 36, height: 36, borderRadius: 8, backgroundColor: RED, alignItems: 'center', justifyContent: 'center' },
  title: { color: C.strong, fontWeight: '800', fontSize: 15 },
  sub: { color: C.muted, fontSize: 12.5 },
  btn: { backgroundColor: RED, height: 32, paddingHorizontal: 12, borderRadius: 16, justifyContent: 'center' },
  btnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  // (a square red button with the live icon, no words)
  pill: { alignItems: 'center', justifyContent: 'center', backgroundColor: RED, width: 30, height: 30, borderRadius: 9 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#fff' },
  pillText: { color: '#fff', fontWeight: '900', fontSize: 12.5, letterSpacing: 0.6 },
  pop: { position: 'absolute', left: 12, right: 12, zIndex: 20 },
  popIn: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: '#16181c' },
  popTitle: { color: '#fff', fontWeight: '800', fontSize: 14.5 },
  popSub: { color: 'rgba(255,255,255,0.75)', fontSize: 12.5 },
});
