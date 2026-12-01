// Making FriendTidl known, as UnReads was: "FriendTidl is here", once per account a few seconds after the app opens
// (not for someone who already has a card): three cards fanning out, what it is in three lines, "Find friends" or
// "Later". And FtBanner: a card at the top of Chats until you've made your FriendTidl card (or closed it).
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';
import { Text } from './Txt';
import { Icon, haptic } from './ui';
import FtAvatar from './FtAvatar';
import { C } from '../lib/config';
import { S, changed, req, useS } from '../lib/data';
import { BG, randomAvatar } from '../lib/ftavatar';
import { t } from '../lib/i18n';

const open = () => { haptic.medium(); router.push('/capp/friends'); };
const keyOf = (what) => `untidl.ft.${what}.${S.me?.id || ''}`;

/** a card of the fan: comes in tilted, then floats gently */
function FanCard({ a, i }) {
  const y = useSharedValue(0);
  useEffect(() => { y.value = withDelay(600 + i * 200, withRepeat(withSequence(withTiming(-6, { duration: 1400 }), withTiming(0, { duration: 1400 })), -1)); }, [y, i]); // eslint-disable-line react-hooks/immutability -- (Reanimated)
  const st = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const rot = [-12, 0, 12][i], dx = [-70, 0, 70][i];
  return (
    <Animated.View entering={ZoomIn.delay(150 + i * 120).springify().damping(12)} style={[styles.fan, { zIndex: i === 1 ? 2 : 1, transform: [{ translateX: dx }, { rotate: `${rot}deg` }, { scale: i === 1 ? 1 : 0.86 }] }]}>
      <Animated.View style={[styles.fanCard, { backgroundColor: BG[a.bg] }, st]}>
        <FtAvatar a={a} size={110} radius={0} />
        <View style={styles.fanFoot}><View style={styles.fanLine} /><View style={[styles.fanLine, { width: '55%' }]} /></View>
      </Animated.View>
    </Animated.View>
  );
}

export default function FtPromo() {
  const s = useS();
  const [show, setShow] = useState(false);
  const [faces] = useState(() => [randomAvatar(), randomAvatar(), randomAvatar()]);
  const ready = !!(s.ready && s.token && s.me?.id && s.uiMode === 'native' && !s.me?.underage);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    const tm = setTimeout(async () => {
      const k = keyOf('intro');
      if (await SecureStore.getItemAsync(k).catch(() => '1')) return;
      const me = await req('ft:me');
      if (!live || me.error || me.profile || me.tooYoung || me.banned) { SecureStore.setItemAsync(k, '1').catch(() => {}); return; }
      if (S.callShown || S.promoShown) return; // (not over a call or the Wrapped pop-up: next time the app opens)
      SecureStore.setItemAsync(k, '1').catch(() => {});
      S.ftMine = me;
      changed();
      setShow(true);
    }, 9000);
    return () => { live = false; clearTimeout(tm); };
  }, [ready]);
  if (!show) return null;
  const close = () => setShow(false);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View style={styles.dim}>
        <Animated.View entering={FadeInDown.springify().damping(15)} style={styles.sheet}>
          <View style={styles.newTag}><Text style={styles.newText}>{t('New')}</Text></View>
          <View style={styles.fanRow}>{faces.map((a, i) => <FanCard key={i} a={a} i={i} />)}</View>
          <Text style={styles.title}>{t('FriendTidl is here')}</Text>
          <Text style={styles.sub}>{t('Find new friends your age who like the same games, songs and shows as you.')}</Text>
          {[['brush', 'Draw your own avatar and write a little about you.'], ['swipe', 'Swipe right to be friends, left to skip.'], ['handshake', 'Both swipe right: Found Friend! Only friends, never dating.']].map(([ic, line], i) => (
            <Animated.View key={ic} entering={FadeInDown.delay(400 + i * 120)} style={styles.step}>
              <View style={styles.stepIc}><Icon name={ic} size={20} color="#7b5cff" /></View><Text style={styles.stepText}>{t(line)}</Text>
            </Animated.View>
          ))}
          <View style={styles.win}><Icon name="waves" size={18} color="#58c7ff" /><Text style={styles.winText}>{t('Make your card and find 5 friends: you win 3 Dalga!')}</Text></View>
          <Text style={styles.where}>{t('Find it in Sosyal, the FriendTidl tab.')}</Text>
          <View style={styles.btns}>
            <Pressable onPress={close} style={({ pressed }) => [styles.later, pressed && { opacity: 0.7 }]}><Text style={styles.laterText}>{t('Later')}</Text></Pressable>
            <Pressable onPress={() => { close(); open(); }} style={({ pressed }) => [styles.go, pressed && { opacity: 0.85 }]}><Text style={styles.goText}>{t('Find friends')}</Text></Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

/** at the top of Chats: until you've made your card (or closed it) */
export function FtBanner() {
  const s = useS();
  const [hidden, setHidden] = useState(true);
  const [faces] = useState(() => [randomAvatar(), randomAvatar(), randomAvatar()]);
  useEffect(() => { SecureStore.getItemAsync(keyOf('banner')).then((v) => setHidden(v === '1')).catch(() => {}); }, [s.me?.id]);
  if (hidden || s.ftMine?.profile || s.me?.underage) return null;
  const hide = () => { haptic.light(); setHidden(true); SecureStore.setItemAsync(keyOf('banner'), '1').catch(() => {}); };
  return (
    <Pressable onPress={open} style={({ pressed }) => [styles.banner, pressed && { opacity: 0.85 }]}>
      <View style={styles.bannerFaces}>{faces.map((a, i) => <FtAvatar key={i} a={a} size={34} radius={11} style={{ marginLeft: i ? -12 : 0, borderWidth: 2, borderColor: '#2a1f55' }} />)}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.bannerTitle}>{t('FriendTidl is here')}</Text>
        <Text style={styles.bannerSub} numberOfLines={1}>{t('Find 5 friends, win 3 Dalga')}</Text>
      </View>
      <Pressable onPress={hide} hitSlop={10}><Icon name="close" size={18} color="rgba(255,255,255,0.6)" /></Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 18 },
  sheet: { borderRadius: 28, backgroundColor: '#17122e', padding: 22, paddingTop: 18, alignItems: 'center', gap: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(185,166,255,0.25)' },
  newTag: { alignSelf: 'flex-end', backgroundColor: '#ff5470', paddingHorizontal: 9, height: 22, borderRadius: 11, justifyContent: 'center' },
  newText: { color: '#fff', fontWeight: '900', fontSize: 11.5 },
  fanRow: { height: 170, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', marginTop: -8 },
  fan: { position: 'absolute' },
  fanCard: { width: 110, borderRadius: 20, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  fanFoot: { backgroundColor: '#ffffff', padding: 8, gap: 5 },
  fanLine: { height: 6, borderRadius: 3, backgroundColor: '#e4e0f2', width: '80%' },
  title: { color: '#fff', fontSize: 27, fontWeight: '900', textAlign: 'center' },
  sub: { color: 'rgba(255,255,255,0.72)', fontSize: 15, lineHeight: 21, textAlign: 'center', marginBottom: 4 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, alignSelf: 'stretch', backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 14, padding: 10 },
  stepIc: { width: 34, height: 34, borderRadius: 10, backgroundColor: 'rgba(123,92,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  stepText: { flex: 1, color: '#fff', fontSize: 14.5, fontWeight: '600' },
  win: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'stretch', padding: 10, borderRadius: 14, backgroundColor: 'rgba(88,199,255,0.14)' },
  winText: { flex: 1, color: '#bfe9ff', fontWeight: '800', fontSize: 14 },
  where: { color: 'rgba(255,255,255,0.5)', fontSize: 12.5, textAlign: 'center', marginTop: 2 },
  btns: { flexDirection: 'row', gap: 10, alignSelf: 'stretch', marginTop: 6 },
  later: { flex: 1, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  laterText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  go: { flex: 1.4, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', backgroundColor: '#ffd23f' },
  goText: { color: '#1b1530', fontWeight: '900', fontSize: 16 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 12, marginVertical: 6, padding: 12, borderRadius: 18, backgroundColor: '#2a1f55' },
  bannerFaces: { flexDirection: 'row' },
  bannerTitle: { color: '#fff', fontWeight: '900', fontSize: 15 },
  bannerSub: { color: 'rgba(255,255,255,0.7)', fontSize: 13 },
});
