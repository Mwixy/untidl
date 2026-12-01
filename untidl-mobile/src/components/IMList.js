// NonUnified UI's chat list: the "Messages" screen of the iOS 17 iMessage UI Kit (Figma: 6vwXTrlwHewWKXpS3oTKTZ, node
// 883:86), ported from its code with its numbers: the bar (Edit · Messages · ⋯ · compose), the search field, pinned chats
// as 95 circles three in a row (a blue dot and a white speech bubble with the last message when unread, the name grey
// under them), then the rows (45 picture, the name 18 semibold, two grey lines of the last message, the time and a ›, a
// hairline from the name on). Colours follow the theme: the kit's light ones, or their dark counterparts.
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, TextInput } from './Txt';
import { Avatar, Icon, Sheet, haptic } from './ui';
import { C } from '../lib/config';
import { S, useS, dmOther, typingIn, setDnd, togglePin, hideChat } from '../lib/data';
import { channelTitle, listTime, previewText, statusLine } from '../lib/format';
import { useRefresh } from '../lib/refresh';
import { t } from '../lib/i18n';

const BLUE = '#3478f6';
const GREY = '#909093';
const light = () => C.scheme === 'light';
const ink = () => (light() ? '#000' : C.strong);

function Pic({ c, size }) {
  const other = c.type === 'dm' ? dmOther(c) : null;
  if (other) return <Avatar u={other} size={size} frame={false} />;
  if (c.icon) return <Avatar src={c.icon} size={size} />;
  // a group: its people's pictures scattered in a grey circle (the kit's "Pin/Group")
  const ppl = c.recipients.filter((r) => r !== S.me?.id).slice(0, 4).map((r) => S.users[r]);
  const k = size / 95;
  const spots = [[9, 12, 45], [52, 38, 35], [56, 12, 23], [25, 58, 29]];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: light() ? '#e9e9ea' : '#2c2c2e' }}>
      {ppl.map((u, i) => <View key={i} style={{ position: 'absolute', left: spots[i][0] * k, top: spots[i][1] * k }}><Avatar u={u} size={spots[i][2] * k} frame={false} /></View>)}
    </View>
  );
}

function Pin({ c, onHold }) {
  const s = useS();
  const n = s.unread[c.id] || 0;
  const p = s.previews[c.id];
  return (
    <Pressable onPress={() => router.push(`/chat/${c.id}`)} onLongPress={() => { haptic.medium(); onHold(c); }} delayLongPress={350} style={st.pin}>
      <View style={st.pinPic}><Pic c={c} size={95} /></View>
      {n && p ? (
        <View style={st.say} pointerEvents="none"><Text style={st.sayText} numberOfLines={2}>{previewText(c, p)}</Text></View>
      ) : null}
      <View style={st.pinName}>
        {n ? <View style={st.dot10} /> : null}
        <Text style={st.pinNameText} numberOfLines={1}>{channelTitle(c)}</Text>
      </View>
    </Pressable>
  );
}

function Row({ c, onHold }) {
  const s = useS();
  const p = s.previews[c.id];
  const n = s.unread[c.id] || 0;
  const other = c.type === 'dm' ? dmOther(c) : null;
  const typing = typingIn(c.id).length > 0;
  return (
    <Pressable onPress={() => router.push(`/chat/${c.id}`)} onLongPress={() => { haptic.medium(); onHold(c); }} delayLongPress={350} style={({ pressed }) => [st.row, pressed && { backgroundColor: light() ? '#e5e5ea' : '#2c2c2e' }]}>
      {n ? <View style={[st.dot10, st.rowDot]} /> : null}
      <View style={st.rowPic}><Pic c={c} size={45} /></View>
      <View style={st.rowMain}>
        <View style={st.rowTop}>
          <Text style={[st.rowName, { color: ink() }]} numberOfLines={1}>{channelTitle(c)}</Text>
          {p ? <Text style={st.rowTime}>{listTime(p.ts)}</Text> : null}
          <Icon name="chevron-right" size={18} color={GREY} />
        </View>
        <Text style={st.rowLine} numberOfLines={2}>
          {typing ? t('typing…') : p ? previewText(c, p) : other ? statusLine(other) : t('{n} members', { n: c.recipients.length })}
        </Text>
        <View style={st.hair} />
      </View>
    </Pressable>
  );
}

export default function IMList({ chats }) {
  const s = useS();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [more, setMore] = useState(false);
  const [held, setHeld] = useState(null); // (a chat held down: pin / unpin, delete from the list)
  const [refreshing, onRefresh] = useRefresh();
  const k = q.trim().toLocaleLowerCase('tr');
  const shown = k ? chats.filter((c) => channelTitle(c).toLocaleLowerCase('tr').includes(k)) : chats;
  const pinned = k ? [] : shown.filter((c) => s.pins.includes(c.id)).slice(0, 9);
  const rest = shown.filter((c) => !pinned.includes(c));
  const dnd = s.me?.status === 'dnd';
  const incoming = Object.values(s.rels).filter((x) => x === 'incoming').length;
  return (
    <View style={{ flex: 1, backgroundColor: light() ? '#fff' : C.bg, paddingTop: insets.top }}>
      {/* the bar: Edit · Messages · ⋯ · compose (Edit: the app's menu; ⋯: scan, friends, do not disturb) */}
      <View style={st.bar}>
        <Pressable hitSlop={10} onPress={() => { haptic.light(); router.push('/menu'); }} style={st.edit}>
          <Text style={st.editText}>{t('Edit')}</Text>
          {s.notifUnread ? <View style={st.badge} /> : null}
        </Pressable>
        <Text style={[st.title, { color: ink() }]}>{t('Messages')}</Text>
        <View style={st.right}>
          <Pressable hitSlop={8} onPress={() => { haptic.light(); setMore(true); }}>
            <Icon name="more-horiz" size={16} color={BLUE} style={st.moreCircle} />
            {incoming ? <View style={[st.badge, { right: -2, top: -2 }]} /> : null}
          </Pressable>
          <Pressable hitSlop={8} onPress={() => { haptic.light(); router.push({ pathname: '/friends', params: { pick: '1' } }); }}><Icon name="edit-square" size={24} color={BLUE} /></Pressable>
        </View>
      </View>
      <FlatList
        data={rest}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => <Row c={item} onHold={setHeld} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={GREY} />}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={(
          <>
            <View style={[st.search, { backgroundColor: light() ? 'rgba(118,118,128,0.12)' : 'rgba(118,118,128,0.24)' }]}>
              <Icon name="search" size={20} color={light() ? 'rgba(60,60,67,0.6)' : 'rgba(235,235,245,0.6)'} />
              <TextInput value={q} onChangeText={setQ} placeholder={t('Search')} placeholderTextColor={light() ? 'rgba(60,60,67,0.6)' : 'rgba(235,235,245,0.6)'} style={[st.searchInput, { color: ink() }]} keyboardAppearance={C.scheme} returnKeyType="search" />
              {q ? <Pressable hitSlop={8} onPress={() => setQ('')}><Icon name="cancel" size={18} color={GREY} /></Pressable> : <Icon name="mic" size={20} color={light() ? 'rgba(60,60,67,0.6)' : 'rgba(235,235,245,0.6)'} />}
            </View>
            {pinned.length ? <View style={st.pins}>{pinned.map((c) => <Pin key={c.id} c={c} onHold={setHeld} />)}</View> : null}
          </>
        )}
        ListFooterComponent={<View style={{ height: 120 }} />}
      />
      <Sheet visible={!!held} onClose={() => setHeld(null)} title={held ? channelTitle(held) : ''} actions={held ? [
        { label: t(s.pins.includes(held.id) ? 'Unpin' : 'Pin'), icon: 'push-pin', onPress: () => togglePin(held.id) },
        { label: t('Delete'), icon: 'delete', danger: true, onPress: () => hideChat(held.id) },
      ] : []} />
      <Sheet visible={more} onClose={() => setMore(false)} actions={[
        { label: t('Scan QR code'), icon: 'qr-code-scanner', onPress: () => router.push('/scan') },
        { label: incoming ? `${t('Friends')} (${incoming})` : t('Friends'), icon: 'people', onPress: () => router.push('/friends') },
        { label: t(dnd ? 'Turn off Do Not Disturb' : 'Do Not Disturb'), icon: 'bedtime', onPress: () => setDnd(!dnd) },
      ]} />
    </View>
  );
}

const st = StyleSheet.create({
  bar: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  edit: { position: 'absolute', left: 16, height: 44, justifyContent: 'center' },
  editText: { color: BLUE, fontSize: 15, fontWeight: '500' },
  title: { fontSize: 17, fontWeight: '600' },
  right: { position: 'absolute', right: 16, flexDirection: 'row', alignItems: 'center', gap: 26 },
  moreCircle: { borderWidth: 1.6, borderColor: BLUE, borderRadius: 11, width: 22, height: 22, textAlign: 'center', lineHeight: 19 },
  badge: { position: 'absolute', right: -8, top: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: '#ff3b30' },
  search: { height: 36, marginHorizontal: 16, marginTop: 4, marginBottom: 10, borderRadius: 10, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6 },
  searchInput: { flex: 1, fontSize: 17, letterSpacing: -0.4, paddingVertical: 0 },
  pins: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 6 },
  pin: { width: '33.33%', alignItems: 'center', marginTop: 26, marginBottom: 6 },
  pinPic: { borderRadius: 48, shadowColor: '#a6a6a6', shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: 5 }, elevation: 5 },
  pinName: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 5, maxWidth: 110 },
  pinNameText: { color: GREY, fontSize: 13, fontWeight: '500' },
  dot10: { width: 10, height: 10, borderRadius: 5, backgroundColor: BLUE },
  say: { position: 'absolute', top: -20, left: 2, maxWidth: 126, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 14, backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 15, elevation: 6 },
  sayText: { color: '#000', fontSize: 12, lineHeight: 15, textAlign: 'center', opacity: 0.9 },
  row: { height: 77, flexDirection: 'row' },
  rowDot: { position: 'absolute', left: 8, top: 33 },
  rowPic: { position: 'absolute', left: 26, top: 15 },
  rowMain: { flex: 1, marginLeft: 83, paddingTop: 9, paddingRight: 16 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  rowName: { flex: 1, fontSize: 18, fontWeight: '600' },
  rowTime: { color: GREY, fontSize: 15 },
  rowLine: { color: GREY, fontSize: 15, lineHeight: 18, marginTop: 2 },
  hair: { position: 'absolute', left: 0, right: -40, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: GREY, opacity: 0.5 },
});
