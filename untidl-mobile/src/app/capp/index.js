// Sosyal's Home (its own app: app/capp): stories at the top (yours first, + to add one), and under them the first clip
// already playing, as a card. Swiping up grows it to full screen (the stories slide away); from there the clips go one
// per swipe, as in TikTok (components/ClipFeed, a pager, so a fast swipe can't skip one). Pulling down on the first
// clip, the stories button, or tapping Home again brings the stories back; pulling down again (with the stories
// showing) refreshes the feed and the stories. Stories open natively (app/story.js).
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Txt';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, IOS } from '../../lib/config';
import { S, req, useS } from '../../lib/data';
import { uname } from '../../lib/format';
import { Avatar, Icon, haptic } from '../../components/ui';
import ClipFeed from '../../components/ClipFeed';
import { LivePill, LivePop } from '../../components/LiveAd';
import InstaHome from '../../components/InstaHome';
import { commentOpen, useCommenting } from '../../lib/nav';
import { t } from '../../lib/i18n';

const TOP = 50; // the title row
const ROW = 102; // the stories

/** Notifications: a bell with the number of new ones, next to the LIVE button */
function Bell({ color }) {
  const s = useS();
  const n = s.notifUnread || 0;
  return (
    <Pressable onPress={() => { haptic.light(); router.push('/notifs'); }} hitSlop={8} accessibilityLabel={t('Notifications')}>
      <Icon name={n ? 'notifications' : 'notifications-none'} size={27} color={color} />
      {n ? <View style={st.bellBadge}><Text style={st.bellBadgeText}>{n > 99 ? '99+' : n}</Text></View> : null}
    </Pressable>
  );
}

/** a story's circle: a green ring while there is something new in it */
function Story({ g, mine, onPress }) {
  const fresh = g?.stories.some((x) => !x.seen);
  const u = g?.user || S.me;
  const s = useState(() => new Animated.Value(1))[0];
  return (
    <Pressable onPress={() => { haptic.light(); onPress(); }} onPressIn={() => Animated.spring(s, { toValue: 0.95, useNativeDriver: true, speed: 50 }).start()} onPressOut={() => Animated.spring(s, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 0 }).start()} style={st.story}>
      <Animated.View style={[st.ring, { borderColor: fresh ? C.brand : mine && g ? 'rgba(255,255,255,0.25)' : 'transparent', transform: [{ scale: s }] }]}>
        <Avatar u={u} size={62} frame={false} />
        {mine && !g ? <View style={st.add}><Icon name="add" size={14} color="#fff" /></View> : null}
      </Animated.View>
      <Text style={[st.storyName, fresh && { color: C.strong }]} numberOfLines={1}>{mine ? t('Your story') : uname(u)}</Text>
    </Pressable>
  );
}

// (NonUnified UI on: a photo app's home instead: components/InstaHome.js)
export default function SocialHomeLook() {
  const s = useS();
  return s.nonUnified ? <InstaHome /> : <SocialHome />;
}

function SocialHome() {
  const commenting = useCommenting();
  const s = useS();
  const insets = useSafeAreaInsets();
  const nav = useNavigation();
  const [mode, setMode] = useState('foryou');
  const [list, setList] = useState([]);
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(true); // the stories are showing
  const [index, setIndex] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [bottom, setBottom] = useState(0); // (iPhone: the glass tab bar floats over the clip; this is how much of it)
  const ex = useState(() => new Animated.Value(1))[0];
  const feed = useRef(null);
  const HS = insets.top + TOP + ROW;

  const load = async (fresh = false) => {
    if (loading && !fresh) return;
    setLoading(true);
    const have = fresh ? [] : list;
    const r = await req('clips:feed', mode === 'following' ? { following: true, exclude: have.map((c) => c.id).slice(-200) } : { exclude: have.map((c) => c.id).slice(-50) });
    setLoading(false);
    if (r.clips) setList(fresh ? r.clips : [...have, ...r.clips.filter((c) => !have.some((x) => x.id === c.id))]);
  };
  const loadStories = async () => { const r = await req('stories:list'); if (r.groups) setGroups(r.groups); };
  const live = s.ready && s.online; // (and again when the connection comes back)
  useEffect(() => { if (live) load(true); }, [live, mode]); // eslint-disable-line react-hooks/set-state-in-effect -- (loads when the feed changes)
  useFocusEffect(useCallback(() => { if (live) loadStories(); }, [live]));

  const refresh = async () => {
    if (refreshing) return;
    haptic.medium();
    setRefreshing(true);
    await Promise.all([load(true), loadStories()]);
    setRefreshing(false);
    haptic.success();
  };
  const show = (on) => {
    if (on === open) return;
    haptic.light();
    setOpen(on);
    if (on) feed.current?.scrollToOffset({ offset: 0, animated: false });
    Animated.spring(ex, { toValue: on ? 1 : 0, useNativeDriver: true, damping: 22, stiffness: 200, mass: 0.9 }).start();
  };
  // Home tapped again: back to the top, the stories showing
  useEffect(() => nav.addListener?.('tabPress', () => { feed.current?.scrollToOffset({ offset: 0, animated: true }); show(true); }), [nav, open]);
  // (while the stories show: a swipe up on the clip makes it full screen; taps still reach the clip)
  // eslint-disable-next-line react-hooks/refs -- (the list is scrolled when swiped, not while drawing)
  const grow = Gesture.Pan().runOnJS(true).enabled(open).activeOffsetY([-12, 12]).onEnd((e) => { if (e.translationY < -30 || e.velocityY < -500) show(false); else if (e.translationY > 70) refresh(); });

  const mine = groups.find((g) => g.user.id === S.me?.id);
  const others = groups.filter((g) => g.user.id !== S.me?.id);
  const cardTop = ex.interpolate({ inputRange: [0, 1], outputRange: [0, HS - insets.top * 0.15] });
  const cardScale = ex.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] });
  const tabs = (
    <View style={st.tabs}>
      {[['following', 'Following'], ['foryou', 'For You']].map(([k, label]) => (
        <Pressable key={k} onPress={() => { if (mode !== k) { haptic.select(); setMode(k); } }} style={{ alignItems: 'center', paddingHorizontal: 9 }}>
          <Text style={[st.tab, mode === k && st.tabOn]}>{t(label)}</Text>
          <View style={[st.dot, mode !== k && { opacity: 0 }]} />
        </Pressable>
      ))}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {/* (measures how much the tab bar covers at the bottom: the clips' buttons sit right above it) */}
      {IOS ? <SafeAreaView edges={['bottom']} pointerEvents="none" style={st.measure} onLayout={(e) => setBottom(Math.round(e.nativeEvent.layout.height))} /> : null}
      <Animated.View style={[st.top, { paddingTop: insets.top, height: HS, opacity: ex, transform: [{ translateY: ex.interpolate({ inputRange: [0, 1], outputRange: [-60, 0] }) }] }]} pointerEvents={open ? 'auto' : 'none'}>
        <View style={st.title}>
          <Text style={st.big}>{t('Social')}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <LivePill />
            <Bell color={C.strong} />
            <Pressable onPress={() => { haptic.light(); router.push('/art'); }} hitSlop={8} accessibilityLabel={t('Art')}><Icon name="palette" size={26} color={C.strong} /></Pressable>
            <Pressable onPress={() => { haptic.light(); router.push('/search'); }} hitSlop={8} accessibilityLabel={t('Explore')}><Icon name="search" size={27} color={C.strong} /></Pressable>
            <Pressable onPress={() => { haptic.light(); router.push('/upload'); }} hitSlop={10} style={st.corner}><Icon name="add-box" size={26} color={C.strong} /></Pressable>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 10, gap: 4 }}>
          <Story g={mine} mine onPress={() => router.push(mine ? { pathname: '/story', params: { uid: S.me.id } } : '/storypost')} />
          {mine ? (
            <Pressable onPress={() => { haptic.light(); router.push('/storypost'); }} style={st.story}>
              <View style={[st.ring, st.plus]}><Icon name="add" size={28} color={C.strong} /></View>
              <Text style={st.storyName}>{t('Add')}</Text>
            </Pressable>
          ) : null}
          {others.map((g) => <Story key={g.user.id} g={g} onPress={() => router.push({ pathname: '/story', params: { uid: g.user.id } })} />)}
        </ScrollView>
      </Animated.View>
      {refreshing ? <ActivityIndicator color={C.strong} style={[st.spin, { top: HS - 26 }]} /> : null}
      <GestureDetector gesture={grow}>
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 24, overflow: 'hidden', transform: [{ translateY: cardTop }, { scale: cardScale }] }]}>
          <ClipFeed
            list={list} setList={setList} bottom={bottom} onEnd={() => load()} loading={loading}
            listRef={feed} scrollEnabled={!open} onIndex={setIndex} paused={open} at="/capp"
            onScroll={(e) => { if (!open && index === 0 && e.nativeEvent.contentOffset.y < -70) show(true); }}
          />
        </Animated.View>
      </GestureDetector>
      {/* over the full-screen clip: the stories button, For You / Following, search (gone while its comments are open) */}
      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, commenting ? { opacity: commentOpen.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' }) } : null]}>
      <Animated.View pointerEvents={open ? 'none' : 'box-none'} style={[st.over, { top: insets.top + 4, opacity: ex.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><LivePill /><Bell color="#fff" /><Pressable onPress={() => { haptic.light(); router.push('/art'); }} hitSlop={8} accessibilityLabel={t('Art')}><Icon name="palette" size={25} color="#fff" /></Pressable><Pressable onPress={() => { haptic.light(); router.push('/search'); }} hitSlop={8} accessibilityLabel={t('Explore')}><Icon name="search" size={26} color="#fff" /></Pressable></View>
        {tabs}
        <Pressable onPress={() => { haptic.light(); router.push('/upload'); }} hitSlop={10} style={st.corner}><Icon name="add-box" size={27} color="#fff" /></Pressable>
      </Animated.View>
      </Animated.View>
      <LivePop bottom={bottom + 100} />
    </View>
  );
}

const st = StyleSheet.create({
  bellBadge: { position: 'absolute', top: -4, right: -6, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: '#ff3b5c', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  bellBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  measure: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  spin: { position: 'absolute', alignSelf: 'center', zIndex: 3 },
  top: { position: 'absolute', left: 0, right: 0, top: 0 },
  title: { height: TOP, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  big: { color: C.strong, fontSize: 30, fontWeight: '800', letterSpacing: -0.6 },
  story: { width: 76, alignItems: 'center', gap: 5 },
  ring: { width: 70, height: 70, borderRadius: 35, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  plus: { borderColor: 'transparent', backgroundColor: C.bg1 },
  add: { position: 'absolute', right: 0, bottom: 0, width: 22, height: 22, borderRadius: 11, backgroundColor: C.brand, borderWidth: 2, borderColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  storyName: { color: C.muted, fontSize: 12, maxWidth: 72 },
  over: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  corner: { width: 38, alignItems: 'center' },
  tabs: { flexDirection: 'row', alignItems: 'center' },
  tab: { color: 'rgba(255,255,255,0.65)', fontSize: 17, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },
  tabOn: { color: '#fff', fontWeight: '800' },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#fff', marginTop: 3 },
});
