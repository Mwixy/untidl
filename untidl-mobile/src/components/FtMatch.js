// "Found Friend!": over everything when two people swiped right on each other in FriendTidl (server ft:match, which
// also made them friends). The two avatars fly in from the sides and bump, rings and little shapes burst out, the
// words pop up; then "Say hi" (their DM) or "Keep swiping".
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { router } from 'expo-router';
import { Text } from './Txt';
import { Icon, haptic } from './ui';
import { Alert } from '../lib/alert';
import FtAvatar from './FtAvatar';
import { S, onEvent, req } from '../lib/data';
import { uname } from '../lib/format';
import { t } from '../lib/i18n';

const COLORS = ['#7b5cff', '#3ecf8e', '#ffd23f', '#ff6fb5', '#2bb3c0', '#ff9f1c'];

/** one of the shapes that burst out from where the avatars meet */
function Bit({ i, n }) {
  const p = useSharedValue(0);
  const angle = (Math.PI * 2 * i) / n + (i % 2 ? 0.2 : -0.1);
  const dist = 120 + (i % 3) * 40;
  useEffect(() => { p.value = withDelay(380, withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) })); }, [p]);
  const st = useAnimatedStyle(() => ({
    opacity: p.value < 0.75 ? Math.min(1, p.value * 6) : (1 - p.value) * 4,
    transform: [{ translateX: Math.cos(angle) * dist * p.value }, { translateY: Math.sin(angle) * dist * p.value + 40 * p.value * p.value }, { rotate: `${p.value * (i % 2 ? 300 : -300)}deg` }, { scale: 0.4 + p.value * 0.8 }],
  }));
  const shape = i % 3 === 0 ? { width: 12, height: 12, borderRadius: 6 } : i % 3 === 1 ? { width: 14, height: 6, borderRadius: 3 } : { width: 10, height: 10, borderRadius: 2 };
  return <Animated.View style={[styles.bit, shape, { backgroundColor: COLORS[i % COLORS.length] }, st]} />;
}
/** a ring that grows out and fades */
function Ring({ delay }) {
  const p = useSharedValue(0);
  useEffect(() => { p.value = withDelay(delay, withTiming(1, { duration: 1000, easing: Easing.out(Easing.quad) })); }, [p, delay]);
  const st = useAnimatedStyle(() => ({ opacity: (1 - p.value) * 0.8, transform: [{ scale: 0.3 + p.value * 2.4 }] }));
  return <Animated.View style={[styles.ring, st]} />;
}

function Scene({ card, onClose }) {
  const { width } = useWindowDimensions();
  const A = Math.min(150, width * 0.36);
  const left = useSharedValue(-width), right = useSharedValue(width), words = useSharedValue(0), tilt = useSharedValue(0);
  useEffect(() => {
    haptic.success?.();
    left.value = withSpring(-A * 0.42, { damping: 11, stiffness: 120 });
    right.value = withSpring(A * 0.42, { damping: 11, stiffness: 120 });
    tilt.value = withDelay(350, withSequence(withTiming(1, { duration: 120 }), withSpring(0, { damping: 5 })));
    words.value = withDelay(450, withSpring(1, { damping: 9, stiffness: 140 }));
  }, [A, left, right, tilt, words]);
  const l = useAnimatedStyle(() => ({ transform: [{ translateX: left.value }, { rotate: `${-8 - tilt.value * 8}deg` }] }));
  const r = useAnimatedStyle(() => ({ transform: [{ translateX: right.value }, { rotate: `${8 + tilt.value * 8}deg` }] }));
  const w = useAnimatedStyle(() => ({ opacity: Math.min(1, words.value), transform: [{ scale: 0.4 + words.value * 0.6 }, { translateY: (1 - words.value) * 30 }] }));
  const me = S.ftMine?.profile?.avatar;
  const hi = async () => {
    haptic.light();
    onClose();
    const x = await req('dm:open', { userId: card.id });
    const id = x?.channelId;
    if (id) router.push(`/chat/${id}`);
  };
  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.wrap}>
      <Animated.Text style={[styles.title, w]}>{t('Found Friend!')}</Animated.Text>
      <Animated.Text style={[styles.sub, w]}>{t('You and {name} are friends now', { name: uname(card.user) })}</Animated.Text>
      <View style={[styles.stage, { height: A * 1.3 }]}>
        <Ring delay={350} /><Ring delay={520} />
        {Array.from({ length: 18 }, (_, i) => <Bit key={i} i={i} n={18} />)}
        <Animated.View style={[styles.av, l]}>{me ? <FtAvatar a={me} size={A} radius={A * 0.28} /> : null}</Animated.View>
        <Animated.View style={[styles.av, r]}><FtAvatar a={card.avatar} size={A} radius={A * 0.28} /></Animated.View>
        <Animated.View style={[styles.heart, w]}><Icon name="handshake" size={30} color="#fff" /></Animated.View>
      </View>
      <Animated.View style={[{ alignSelf: 'stretch', gap: 10 }, w]}>
        <Pressable onPress={hi} style={({ pressed }) => [styles.btn, pressed && { opacity: 0.85 }]}><Icon name="waving-hand" size={20} color="#1b1530" /><Text style={styles.btnText}>{t('Say hi')}</Text></Pressable>
        <Pressable onPress={onClose} style={({ pressed }) => [styles.btn2, pressed && { opacity: 0.7 }]}><Text style={styles.btn2Text}>{t('Keep swiping')}</Text></Pressable>
      </Animated.View>
    </Animated.View>
  );
}

export default function FtMatch() {
  const [queue, setQueue] = useState([]);
  useEffect(() => onEvent('ft:match', (c) => setQueue((q) => (q.some((x) => x.id === c.id) ? q : [...q, c]))), []);
  // (the 5th friend found: the Dalga, after "Found Friend!")
  useEffect(() => onEvent('ft:reward', (d) => setTimeout(() => { haptic.success?.(); Alert.alert(t('You won {n} Dalga!', { n: d.n }), t('You found 5 friends on FriendTidl. The Dalga is in your balance.')); }, 2500)), []);
  const card = queue[0];
  if (!card) return null;
  return (
    <Modal visible transparent animationType="none" onRequestClose={() => setQueue((q) => q.slice(1))} statusBarTranslucent>
      <Scene key={card.id} card={card} onClose={() => setQueue((q) => q.slice(1))} />
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: 'rgba(16,10,36,0.94)', alignItems: 'center', justifyContent: 'center', padding: 28, gap: 18 },
  title: { color: '#fff', fontSize: 40, fontWeight: '900', textAlign: 'center', letterSpacing: -0.5 },
  sub: { color: 'rgba(255,255,255,0.75)', fontSize: 16, textAlign: 'center', marginTop: -8 },
  stage: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', marginVertical: 18 },
  av: { position: 'absolute', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  heart: { position: 'absolute', bottom: -6, width: 56, height: 56, borderRadius: 28, backgroundColor: '#7b5cff', alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: '#100a24' },
  ring: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 4, borderColor: '#b9a6ff' },
  bit: { position: 'absolute' },
  btn: { height: 54, borderRadius: 27, backgroundColor: '#ffd23f', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnText: { color: '#1b1530', fontSize: 17, fontWeight: '900' },
  btn2: { height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)' },
  btn2Text: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
