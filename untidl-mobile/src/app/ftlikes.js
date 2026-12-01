// FriendTidl → "Wants to be your friend": who swiped right on you and is waiting (server ft:likes), newest first, as
// tiles. Tap one: their card, with ✓ (you're friends: "Found Friend!") or ✕. Without Tide Pro: the first 5, and the
// rest blurred behind "See everyone with Tide Pro".
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, router, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import { Alert } from '../lib/alert';
import { Text } from '../components/Txt';
import { Icon, haptic } from '../components/ui';
import FtAvatar from '../components/FtAvatar';
import { C } from '../lib/config';
import { req } from '../lib/data';
import { uname } from '../lib/format';
import { BG, avatarUri } from '../lib/ftavatar';
import { FIELD_ICONS, FIELD_NAMES, fieldValue } from '../lib/ftfields';
import { t } from '../lib/i18n';

const GREEN = '#3ecf8e', RED = '#ff5470';

export default function FtLikes() {
  const { width } = useWindowDimensions();
  const [r, setR] = useState(null);
  const [open, setOpen] = useState(null);
  const insets = useSafeAreaInsets();
  // (its own way out: Sosyal catches Android's back button for itself, so it never reached this page)
  const leave = () => { haptic.light(); if (router.canGoBack()) router.back(); else router.navigate('/capp/friends'); };
  useEffect(() => { const b = BackHandler.addEventListener('hardwareBackPress', () => { leave(); return true; }); return () => b.remove(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // (a server that doesn't know this yet never answers: an error after 10 s instead of loading forever)
  const load = useCallback(async () => {
    const x = await Promise.race([req('ft:likes'), new Promise((ok) => setTimeout(() => ok({ error: "Couldn't load this. Try again in a moment." }), 10000))]);
    setR(x.error || !Array.isArray(x.people) ? { error: x.error || "Couldn't load this. Try again in a moment." } : x);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const tile = Math.floor((width - 16 * 2 - 12) / 2);
  const answer = async (c, dir) => {
    haptic.medium();
    setOpen(null);
    setR((x) => ({ ...x, people: x.people.filter((p) => p.id !== c.id), total: x.total - 1 }));
    const x = await req('ft:swipe', { userId: c.id, dir });
    if (x.error) Alert.alert('FriendTidl', t(x.error));
    load();
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[st.top, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={leave} hitSlop={12} style={st.back} accessibilityLabel={t('Back')}><Icon name="arrow-back" size={26} color={C.strong} /></Pressable>
        <Text style={st.topTitle} numberOfLines={1}>{t('Wants to be your friend')}</Text>
      </View>
      {!r ? <ActivityIndicator style={{ marginTop: 80 }} color={C.muted} /> : r.error ? (
        <View style={{ alignItems: 'center', gap: 14, marginTop: 80 }}>
          <Text style={st.empty}>{t(r.error)}</Text>
          <Pressable onPress={() => { setR(null); load(); }} style={({ pressed }) => [st.retry, pressed && { opacity: 0.7 }]}><Text style={st.retryText}>{t('Try again')}</Text></Pressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}>
          <Text style={st.lead}>{r.total ? t('{n} people swiped right on you. Swipe right on them too to be friends.', { n: r.total }) : t('Nobody is waiting right now. When someone swipes right on you, they show up here.')}</Text>
          <View style={st.grid}>
            {r.people.map((c) => (
              <Pressable key={c.id} onPress={() => { haptic.light(); setOpen(c); }} style={({ pressed }) => [st.tile, { width: tile, height: tile * 1.25, backgroundColor: BG[c.avatar?.bg] || BG[0] }, pressed && { transform: [{ scale: 0.97 }] }]}>
                <FtAvatar a={c.avatar} size={tile} radius={0} />
                <View style={st.tileFoot}><Text style={st.tileName} numberOfLines={1}>{c.name || uname(c.user)}</Text><Icon name="favorite" size={16} color={RED} /></View>
              </Pressable>
            ))}
            {r.lockedAvatars.map((a, i) => (
              <Pressable key={'l' + i} onPress={() => { haptic.light(); router.push('/tide'); }} style={[st.tile, { width: tile, height: tile * 1.25, backgroundColor: BG[a.bg] }]}>
                <Image source={{ uri: avatarUri(a) }} style={{ width: tile, height: tile }} blurRadius={18} />
                <View style={st.lock}><Icon name="lock" size={26} color="#fff" /></View>
                <View style={st.tileFoot}><View style={st.blurName} /></View>
              </Pressable>
            ))}
          </View>
          {r.locked ? (
            <Pressable onPress={() => { haptic.medium(); router.push('/tide'); }} style={({ pressed }) => [st.pro, pressed && { opacity: 0.9 }]}>
              <Icon name="workspace-premium" size={26} color="#2b1d00" />
              <View style={{ flex: 1 }}>
                <Text style={st.proTitle}>{t('{n} more want to be your friend', { n: r.locked })}</Text>
                <Text style={st.proSub}>{t('See everyone who swiped right on you with Tide Pro.')}</Text>
              </View>
              <Icon name="chevron-right" size={24} color="#2b1d00" />
            </Pressable>
          ) : null}
        </ScrollView>
      )}
      <Modal visible={!!open} transparent animationType="fade" onRequestClose={() => setOpen(null)}>
        <Pressable style={st.dim} onPress={() => setOpen(null)} />
        {open ? (
          <View style={st.sheet}>
            <View style={[st.sheetTop, { backgroundColor: BG[open.avatar?.bg] || BG[0] }]}><FtAvatar a={open.avatar} size={200} radius={0} /></View>
            <View style={{ padding: 18, gap: 6 }}>
              <Text style={st.name}>{open.name || uname(open.user)}</Text>
              <Text style={st.handle}>@{open.user?.username}</Text>
              {open.bio ? <Text style={st.bio}>{open.bio}</Text> : null}
              {(open.fields || []).slice(0, 5).map((f, i) => (
                <View key={i} style={st.field}><Icon name={FIELD_ICONS[f.k] || 'label'} size={16} color={C.brand} /><Text style={st.fieldText} numberOfLines={1}><Text style={st.fieldLabel}>{f.k === 'custom' ? f.label : t(FIELD_NAMES[f.k])}: </Text>{fieldValue(f, t)}</Text></View>
              ))}
              <View style={st.btns}>
                <Pressable onPress={() => answer(open, 'l')} style={({ pressed }) => [st.round, { borderColor: RED }, pressed && { transform: [{ scale: 0.9 }] }]}><Icon name="close" size={30} color={RED} /></Pressable>
                <Pressable onPress={() => answer(open, 'r')} style={({ pressed }) => [st.round, st.roundBig, { borderColor: GREEN }, pressed && { transform: [{ scale: 0.9 }] }]}><Icon name="check" size={36} color={GREEN} /></Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </Modal>
    </View>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingBottom: 8 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  topTitle: { flex: 1, color: C.strong, fontSize: 19, fontWeight: '900' },
  lead: { color: C.muted, fontSize: 15, lineHeight: 21 },
  empty: { color: C.muted, textAlign: 'center', paddingHorizontal: 24 },
  retry: { paddingHorizontal: 20, height: 42, borderRadius: 21, backgroundColor: C.bg2, justifyContent: 'center' },
  retryText: { color: C.strong, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { borderRadius: 20, overflow: 'hidden' },
  tileFoot: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, backgroundColor: 'rgba(0,0,0,0.55)' },
  tileName: { flex: 1, color: '#fff', fontWeight: '900', fontSize: 16 },
  blurName: { height: 12, width: '60%', borderRadius: 6, backgroundColor: 'rgba(255,255,255,0.4)' },
  lock: { position: 'absolute', top: '32%', alignSelf: 'center', width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center' },
  pro: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 20, backgroundColor: '#ffc83d' },
  proTitle: { color: '#2b1d00', fontWeight: '900', fontSize: 16 },
  proSub: { color: '#4a3500', fontSize: 13.5, marginTop: 2 },
  dim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { position: 'absolute', left: 16, right: 16, top: '12%', borderRadius: 28, backgroundColor: C.bg1, overflow: 'hidden' },
  sheetTop: { height: 200, alignItems: 'center', justifyContent: 'flex-end' },
  name: { color: C.strong, fontSize: 26, fontWeight: '900' },
  handle: { color: C.muted, fontSize: 14, marginTop: -4 },
  bio: { color: C.text, fontSize: 15, lineHeight: 21, marginTop: 4 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fieldText: { flex: 1, color: C.strong, fontSize: 14.5 },
  fieldLabel: { color: C.muted, fontWeight: '800' },
  btns: { flexDirection: 'row', justifyContent: 'center', gap: 30, marginTop: 12 },
  round: { width: 60, height: 60, borderRadius: 30, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  roundBig: { width: 70, height: 70, borderRadius: 35 },
});
