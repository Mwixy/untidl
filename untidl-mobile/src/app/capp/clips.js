// Sosyal's Clips tab: clips full screen, one per swipe, as the short-video apps: Following / For You at the top with
// search on the right, the buttons down the right side (components/ClipFeed + ClipItem). Replaced the @ (UnReads) tab;
// UnReads has its own tab in the main tab bar.
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../../components/Txt';
import { Icon, haptic } from '../../components/ui';
import ClipFeed from '../../components/ClipFeed';
import { LivePill, LivePop } from '../../components/LiveAd';
import { IOS } from '../../lib/config';
import { PERF, req, useSel } from '../../lib/data';
import { t } from '../../lib/i18n';

export default function ClipsTab() {
  const live = useSel((x) => !!(x.ready && x.online));
  const [opened] = useState(() => Date.now());
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState('foryou');
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [bottom, setBottom] = useState(0);
  const feed = useRef(null);
  const load = async (fresh = false) => {
    if (loading && !fresh) return;
    setLoading(true);
    const have = fresh ? [] : list;
    const r = await req('clips:feed', mode === 'following' ? { following: true, exclude: have.map((c) => c.id).slice(-200) } : { exclude: have.map((c) => c.id).slice(-50) });
    setLoading(false);
    if (r.clips) setList(fresh ? r.clips : [...have, ...r.clips.filter((c) => !have.some((x) => x.id === c.id))]);
    // (once: how long the app took, for the server's log)
    if (r.clips && !PERF.sent) {
      PERF.sent = true;
      const now = Date.now();
      req('perf:report', { platform: Platform.OS, version: Platform.Version, connect: PERF.connect - PERF.start, ready: PERF.ready - PERF.start, opened: opened - PERF.start, feed: now - opened, total: now - PERF.start, clips: r.clips.length });
    }
  };
  useEffect(() => { if (live) load(true); }, [live, mode]); // eslint-disable-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {IOS ? <SafeAreaView edges={['bottom']} pointerEvents="none" style={st.measure} onLayout={(e) => setBottom(Math.round(e.nativeEvent.layout.height))} /> : null}
      <ClipFeed list={list} setList={setList} bottom={bottom} onEnd={() => load()} loading={loading} listRef={feed} scrollEnabled at="/capp/clips" />
      <View pointerEvents="box-none" style={[st.top, { top: insets.top + 6 }]}>
        <LivePill style={{ width: 60 }} />
        <View style={st.tabs}>
          {[['following', 'Following'], ['foryou', 'For You']].map(([k, label]) => (
            <Pressable key={k} onPress={() => { if (mode !== k) { haptic.select(); setMode(k); } }} style={{ alignItems: 'center', paddingHorizontal: 10 }}>
              <Text style={[st.tab, mode === k && st.tabOn]}>{t(label)}</Text>
              <View style={[st.bar, mode !== k && { opacity: 0 }]} />
            </Pressable>
          ))}
        </View>
        <Pressable hitSlop={10} onPress={() => { haptic.light(); router.push('/search'); }} style={{ width: 60, alignItems: 'flex-end' }}><Icon name="search" size={28} color="#fff" /></Pressable>
      </View>
      <LivePop bottom={bottom + 90} />
    </View>
  );
}

const st = StyleSheet.create({
  measure: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  top: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  tabs: { flexDirection: 'row', alignItems: 'center' },
  tab: { color: 'rgba(255,255,255,0.65)', fontSize: 17, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 4 },
  tabOn: { color: '#fff', fontWeight: '800' },
  bar: { width: 26, height: 3, borderRadius: 2, backgroundColor: '#fff', marginTop: 4 },
});
