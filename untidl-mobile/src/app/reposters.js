// Who reposted a clip (tapping "Ali reposted" on it), each with the note they wrote. Opened with ?id= and ?list= (the
// people the clip already came with, shown at once); clips:reposters then fills in everyone. Tapping someone opens
// their profile; tapping yourself lets you change your note.
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../components/Txt';
import { router, useLocalSearchParams } from 'expo-router';
import { C } from '../lib/config';
import { S, req } from '../lib/data';
import { uname } from '../lib/format';
import { Avatar, Icon, haptic } from '../components/ui';
import { t } from '../lib/i18n';

export default function Reposters() {
  const { id, list } = useLocalSearchParams();
  const [people, setPeople] = useState(() => { try { return JSON.parse(list) || []; } catch { return []; } });
  useEffect(() => {
    // (a server that doesn't know clips:reposters yet: the people the clip came with stay)
    req('clips:reposters', { id }).then((r) => { if (r.people) setPeople((p) => [...p.filter((x) => x.me), ...r.people]); });
  }, [id]);
  // (the sheet goes down first: from a clip, a screen opened on top of it would be under the sheet)
  const open = (p) => {
    haptic.light();
    const note = S.repostNote;
    router.back();
    setTimeout(() => (p.me ? note?.() : router.push(`/user/${p.user.id}`)), 320);
  };
  return (
    <View style={{ flex: 1 }}>
      <Text style={st.title}>{t('Reposted by')}</Text>
      <FlatList
        data={people}
        keyExtractor={(p) => p.user.id}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
        renderItem={({ item: p }) => (
          <Pressable onPress={() => open(p)} style={({ pressed }) => [st.row, pressed && { opacity: 0.6 }]}>
            <Avatar u={p.user} size={44} frame={false} />
            <View style={{ flex: 1 }}>
              <Text style={st.name} numberOfLines={1}>{p.me ? t('You') : uname(p.user)}</Text>
              {p.text ? <Text style={st.note}>“{p.text}”</Text> : p.me ? <Text style={st.add}>{t('Add a note')}</Text> : <Text style={st.at} numberOfLines={1}>@{p.user.username}</Text>}
            </View>
            {p.me ? <Icon name="edit" size={15} color={C.muted} /> : null}
          </Pressable>
        )}
      />
    </View>
  );
}

const st = StyleSheet.create({
  title: { color: C.strong, fontSize: 17, fontWeight: '800', textAlign: 'center', paddingTop: 20, paddingBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  name: { color: C.strong, fontSize: 15.5, fontWeight: '700' },
  note: { color: C.text, fontSize: 14.5, lineHeight: 20, marginTop: 1 },
  at: { color: C.muted, fontSize: 13 },
  add: { color: C.muted, fontSize: 13.5 },
});
