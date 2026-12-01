// Picking a song (Deezer through the server: music:search; popular ones until something is typed). Shared by posting
// (app/upload.js) and lives (app/live.js).
import { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useVideoPlayer } from 'expo-video';
import { solo, useStopWhenAway } from '../lib/playing';
import { Text } from './Txt';
import { Icon, SearchBox, Sheet, haptic } from './ui';
import { C, url } from '../lib/config';
import { req } from '../lib/data';
import { t } from '../lib/i18n';

/** the songs: popular ones until something is typed (music:search), tap one to choose it */
export default function SongSheet({ visible, onClose, onPick }) {
  const [q, setQ] = useState('');
  // (▶ on a song: it plays here until another is played, one is picked, or the list closes)
  const [playing, setPlaying] = useState(null);
  const player = useVideoPlayer(playing && visible ? url(`/musicpreview/${playing}.mp3`) : null, (p) => { p.loop = true; p.volume = 0.9; solo(p); p.play(); });
  useStopWhenAway(player, () => setPlaying(null));
  useEffect(() => { if (!visible) setPlaying(null); }, [visible]); // eslint-disable-line react-hooks/set-state-in-effect
  void player;
  const [list, setList] = useState(null);
  useEffect(() => {
    if (!visible) return;
    const tm = setTimeout(() => req('music:search', { q: q.trim() }).then((r) => setList(r.music || [])), q ? 350 : 0);
    return () => clearTimeout(tm);
  }, [q, visible]);
  return (
    // (inline: this screen is shown over everything, so a sheet drawn in the app's PortalHost would be behind it)
    <Sheet inline visible={visible} onClose={onClose} tall header={<SearchBox value={q} onChangeText={setQ} placeholder={t('Search songs')} style={{ marginHorizontal: 0 }} />}>
      {!list ? <ActivityIndicator color={C.muted} style={{ marginTop: 30 }} /> : (
        <FlatList data={list} keyExtractor={(x) => String(x.id)} keyboardShouldPersistTaps="handled" renderItem={({ item: x }) => (
          <Pressable onPress={() => { haptic.select(); setPlaying(null); onPick(x); }} style={({ pressed }) => [st.song, pressed && { backgroundColor: 'rgba(255,255,255,0.06)' }]}>
            {x.icon ? <Image source={{ uri: url(x.icon) }} style={st.cover} /> : <View style={[st.cover, st.coverNone]}><Icon name="music-note" size={20} color={C.muted} /></View>}
            <View style={{ flex: 1 }}>
              <Text style={st.songName} numberOfLines={1}>{x.name}</Text>
              <Text style={st.songArtist} numberOfLines={1}>{x.artist}</Text>
            </View>
            <Pressable hitSlop={10} onPress={() => { haptic.select(); setPlaying((id) => (id === x.id ? null : x.id)); }} style={[st.play, playing === x.id && st.playOn]}>
              <Icon name={playing === x.id ? 'pause' : 'play-arrow'} size={22} color={playing === x.id ? '#000' : C.strong} />
            </Pressable>
          </Pressable>
        )} ListEmptyComponent={<Text style={st.none}>{t('No songs found.')}</Text>} />
      )}
    </Sheet>
  );
}

const st = StyleSheet.create({
  song: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 12 },
  cover: { width: 48, height: 48, borderRadius: 8 },
  coverNone: { backgroundColor: C.bg1, alignItems: 'center', justifyContent: 'center' },
  songName: { color: C.strong, fontSize: 15.5, fontWeight: '700' },
  songArtist: { color: C.muted, fontSize: 13.5 },
  none: { color: C.muted, textAlign: 'center', marginTop: 30 },
  play: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  playOn: { backgroundColor: '#fff' },
});
