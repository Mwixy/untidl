// UnReads' Home (native): For you / Following, newest reads, pull to refresh (a fresh For You each time: what you've
// seen goes down, server/unreads.js), more as you scroll. Not joined yet: the joining screens (app/urjoin.js) first.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useFocusEffect, useNavigation } from 'expo-router';
import { Text } from '../../components/Txt';
import { Avatar, Icon, haptic } from '../../components/ui';
import URLogo from '../../components/URLogo';
import ReadItem from '../../components/ReadItem';
import { req, useS } from '../../lib/data';
import { UR, keep, loadMe, useUR, leaveUnreads } from '../../lib/ureads';
import { t } from '../../lib/i18n';

// (reads already told to the server this time the app is open)
const seenIds = new Set();

export default function Home() {
  const s = useS();
  const c = useUR();
  const ins = useSafeAreaInsets();
  const [tab, setTab] = useState('foryou');
  const [items, setItems] = useState([]);
  const [next, setNext] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ready, setReady] = useState(!!UR.me?.joined);
  const busy = useRef(false);
  const listRef = useRef(null);
  const nav = useNavigation();
  // Home tapped again: back to the top
  useEffect(() => nav.addListener?.('tabPress', () => { if (nav.isFocused?.()) listRef.current?.scrollToOffset({ offset: 0, animated: true }); }), [nav]);

  // (joined? if not, the joining screens)
  useFocusEffect(useCallback(() => {
    let live = true;
    loadMe().then((r) => {
      if (!live) return;
      if (r.error) return;
      if (!r.joined) router.push('/urjoin');
      else setReady(true);
    });
    return () => { live = false; };
  }, []));

  const load = useCallback(async (from = 0, which = tab) => {
    if (busy.current) return;
    busy.current = true;
    const r = await req('reads:feed', { tab: which, from });
    busy.current = false;
    setLoading(false);
    setRefreshing(false);
    if (r.error) return;
    const got = r.items.map((p) => ({ key: (p.repostBy ? 'r' + p.repostBy.id : '') + p.id, id: keep(p).id, repostBy: p.repostBy || null }));
    setItems((was) => (from ? [...was, ...got.filter((x) => !was.some((y) => y.key === x.key))] : got));
    setNext(r.next);
  }, [tab]);
  useEffect(() => { if (ready) { setLoading(true); setItems([]); load(0, tab); } }, [ready, tab]); // eslint-disable-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect

  // reads that were on screen: For You puts them lower next time
  const [onViewable] = useState(() => ({ viewableItems }) => {
    const ids = viewableItems.map((v) => v.item.id).filter((id) => !seenIds.has(id));
    if (!ids.length) return;
    ids.forEach((id) => seenIds.add(id));
    req('reads:seen', { ids });
  });

  const header = (
    <View>
      <View style={[st.top, { paddingTop: ins.top + 4 }]}>
        <Pressable onPress={() => { haptic.light(); leaveUnreads(); }} hitSlop={12} style={st.corner}><Icon name="arrow-back-ios-new" size={22} color={c.text} /></Pressable>
        <Pressable onPress={() => { listRef.current?.scrollToOffset({ offset: 0, animated: true }); }}><URLogo size={30} color={c.text} word /></Pressable>
        <View style={st.corner} />
      </View>
      <View style={[st.tabs, { borderBottomColor: c.line }]}>
        {[['foryou', 'For you'], ['following', 'Following']].map(([k, l]) => (
          <Pressable key={k} onPress={() => { haptic.light(); setTab(k); }} style={st.tab}>
            <Text style={{ color: tab === k ? c.text : c.muted, fontWeight: '700', fontSize: 15 }}>{t(l)}</Text>
            {tab === k ? <View style={[st.bar, { backgroundColor: c.text }]} /> : null}
          </Pressable>
        ))}
      </View>
      <Pressable onPress={() => router.push('/urcompose')} style={({ pressed }) => [st.start, { borderBottomColor: c.line }, pressed && { backgroundColor: c.bg2 }]}>
        {s.me ? <Avatar u={s.me} size={40} /> : null}
        <View style={{ flex: 1 }}>
          <Text style={{ color: c.text, fontSize: 15, fontWeight: '700' }} numberOfLines={1}>{s.me?.username || ''}</Text>
          <Text style={{ color: c.muted, fontSize: 15 }}>{t("What's new?")}</Text>
        </View>
      </Pressable>
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        ref={listRef}
        data={items}
        keyExtractor={(x) => x.key}
        renderItem={({ item }) => <ReadItem id={item.id} repostBy={item.repostBy} />}
        ListHeaderComponent={header}
        ListEmptyComponent={loading ? <ActivityIndicator color={c.muted} style={{ marginTop: 40 }} /> : <Text style={[st.empty, { color: c.muted }]}>{t(tab === 'following' ? 'Follow people to see their reads here.' : 'Nothing here yet. Be the first to post a read!')}</Text>}
        ListFooterComponent={next !== null && items.length ? <ActivityIndicator color={c.muted} style={{ margin: 20 }} /> : <View style={{ height: 30 }} />}
        onEndReached={() => { if (next !== null && items.length) load(next); }}
        onEndReachedThreshold={1.5}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60, minimumViewTime: 800 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(0); }} tintColor={c.muted} />}
      />
    </View>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 8 },
  corner: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center' },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1.5 },
  start: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  post: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 7 },
  empty: { textAlign: 'center', marginTop: 50, paddingHorizontal: 30, fontSize: 15 },
});
