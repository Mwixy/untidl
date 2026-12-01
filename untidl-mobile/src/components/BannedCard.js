// A ban's link in a chat (untidl.com/banned/<id>), as a gift's card: who was banned, with the picture they had then
// (kept by the server, as a banned account shows as deleted), and Click to play: the fire (app/banfire.js).
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Txt';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { C, SERVER } from '../lib/config';
import { Avatar, haptic } from './ui';
import { t } from '../lib/i18n';

export const BANNED_RE = /\/banned\/([a-f0-9]{16})(?![a-f0-9])/;

export default function BannedCard({ id }) {
  const [u, setU] = useState(null);
  useEffect(() => { fetch(`${SERVER}/api/bancard/${id}`).then((r) => (r.ok ? r.json() : null)).then(setU).catch(() => {}); }, [id]);
  if (!u) return null;
  return (
    <View style={st.card}>
      <View style={st.left}>
        <Text style={st.title} numberOfLines={3}>{t('{name} was banned', { name: u.displayName })}</Text>
        <Pressable onPress={() => { haptic.medium(); router.push({ pathname: '/banfire', params: { id } }); }} style={({ pressed }) => [st.play, pressed && { opacity: 0.8 }]}>
          <Text style={st.playText}>{t('Click to play')}</Text>
        </Pressable>
      </View>
      <View style={st.art}>
        <LinearGradient colors={['#ff8a00', '#e8590c', '#7a1500']} start={{ x: 0.5, y: 1 }} end={{ x: 0.5, y: 0 }} style={StyleSheet.absoluteFill} />
        <Avatar u={{ ...u, status: 'offline' }} size={68} frame={false} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { width: 280, minHeight: 112, flexDirection: 'row', borderRadius: 12, overflow: 'hidden', backgroundColor: C.bg2, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(255,255,255,0.1)', marginTop: 4 },
  left: { flex: 1, padding: 12, gap: 10, justifyContent: 'space-between' },
  title: { color: '#fff', fontSize: 15.5, fontWeight: '800', lineHeight: 20 },
  play: { alignSelf: 'flex-start', paddingHorizontal: 14, height: 34, borderRadius: 6, backgroundColor: '#da373c', justifyContent: 'center' },
  playText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  art: { width: 104, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
