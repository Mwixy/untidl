// Posting to IRL (server/irl.js): up to 10 photos of your real life, from the gallery or the camera, in the order
// chosen (tap one to remove it), a title, a caption and a song (like clips: components/SongSheet.js), Post. Each photo
// goes up as the clips' photos do (clips:photo), then the post.
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Alert } from '../lib/alert';
import { Text, TextInput } from '../components/Txt';
import { Icon, haptic } from '../components/ui';
import { C, url } from '../lib/config';
import { fireEvent, req } from '../lib/data';
import { askCamera, askPhotos } from '../lib/photos';
import { t } from '../lib/i18n';
import SongSheet from '../components/SongSheet';

const MAX = 10;
const OPTS = { quality: 0.7, base64: true, exif: false };

export default function IrlPostScreen() {
  const insets = useSafeAreaInsets();
  const [photos, setPhotos] = useState([]); // { uri, base64, mime }
  const [caption, setCaption] = useState('');
  const [title, setTitle] = useState('');
  const [song, setSong] = useState(null);
  const [songs, setSongs] = useState(false);
  const [busy, setBusy] = useState('');
  const [agreed, setAgreed] = useState(false); // (the warning, ticked before posting)
  const add = (assets) => setPhotos((l) => [...l, ...(assets || []).filter((a) => a.base64).map((a) => ({ uri: a.uri, base64: a.base64, mime: a.mimeType && /png|webp/.test(a.mimeType) ? a.mimeType : 'image/jpeg' }))].slice(0, MAX));
  const gallery = async () => {
    if (!(await askPhotos())) return;
    const r = await ImagePicker.launchImageLibraryAsync({ ...OPTS, mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: MAX - photos.length, orderedSelection: true });
    if (!r.canceled) add(r.assets);
  };
  const camera = async () => {
    if (!(await askCamera())) return;
    const r = await ImagePicker.launchCameraAsync({ ...OPTS, mediaTypes: ['images'] });
    if (!r.canceled) add(r.assets);
  };
  const post = async () => {
    if (!photos.length || busy) return;
    if (!agreed) return Alert.alert('IRL', t('Tick the box first: only real-life photos of you.'));
    const urls = [];
    for (let i = 0; i < photos.length; i++) {
      setBusy(t('Uploading {n}/{m}…', { n: i + 1, m: photos.length }));
      const r = await req('clips:photo', { image: `data:${photos[i].mime};base64,${photos[i].base64}` });
      if (r.error) { setBusy(''); return Alert.alert('IRL', t(r.error)); }
      urls.push(r.url);
    }
    setBusy(t('Posting…'));
    const music = song ? { id: song.id, name: song.name, artist: song.artist, icon: song.icon, start: 0, volume: 0.8 } : undefined;
    const r = await req('irl:post', { photos: urls, title: title.trim(), caption: caption.trim(), ...(music ? { music } : {}) });
    setBusy('');
    if (r.error) return Alert.alert('IRL', t(r.error));
    haptic.success();
    fireEvent('irl:posted', r.post);
    router.back();
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[st.head, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12}><Icon name="close" size={28} color={C.strong} /></Pressable>
        <Text style={st.title}>{t('New IRL post')}</Text>
        <Pressable onPress={post} disabled={!photos.length || !!busy} style={[st.post, (!photos.length || busy || !agreed) && { opacity: 0.5 }]}><Text style={st.postText}>{t('Post')}</Text></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <View style={st.warn}>
          <Icon name="warning" size={22} color="#ff5470" />
          <View style={{ flex: 1 }}>
            <Text style={st.warnTitle}>{t('IRL is for real-life photos of you only')}</Text>
            <Text style={st.warnText}>{t("Only real-life photos of you. If a digital, fake or someone else's photo is found, you will be banned for 1 day.")}</Text>
          </View>
        </View>
        <View style={st.grid}>
          {photos.map((p, i) => (
            <Pressable key={p.uri + i} onPress={() => { haptic.light(); setPhotos((l) => l.filter((_, j) => j !== i)); }} style={st.tile}>
              <Image source={{ uri: p.uri }} style={StyleSheet.absoluteFill} contentFit="cover" />
              <View style={st.num}><Text style={st.numText}>{i + 1}</Text></View>
              <View style={st.x}><Icon name="close" size={14} color="#fff" /></View>
            </Pressable>
          ))}
          {photos.length < MAX ? (
            <>
              <Pressable onPress={gallery} style={[st.tile, st.addTile]}><Icon name="photo-library" size={30} color={C.strong} /><Text style={st.addText}>{t('Gallery')}</Text></Pressable>
              <Pressable onPress={camera} style={[st.tile, st.addTile]}><Icon name="photo-camera" size={30} color={C.strong} /><Text style={st.addText}>{t('Camera')}</Text></Pressable>
            </>
          ) : null}
        </View>
        <Text style={st.count}>{photos.length}/{MAX}</Text>
        <Pressable onPress={() => { haptic.select(); setAgreed((v) => !v); }} style={st.agree}>
          <Icon name={agreed ? 'check-box' : 'check-box-outline-blank'} size={24} color={agreed ? C.brand : C.muted} />
          <Text style={st.agreeText}>{t('I understand: these are real photos of me, and posting anything else gets me banned for 1 day.')}</Text>
        </Pressable>
        <TextInput value={title} onChangeText={(v) => setTitle(v.slice(0, 80))} placeholder={t('Title')} placeholderTextColor={C.faint} style={st.title2} keyboardAppearance={C.scheme} maxLength={80} />
        <TextInput value={caption} onChangeText={(v) => setCaption(v.slice(0, 300))} placeholder={t('Write a caption…')} placeholderTextColor={C.faint} multiline style={st.caption} keyboardAppearance={C.scheme} />
        <Pressable onPress={() => { haptic.light(); setSongs(true); }} style={st.songRow}>
          {song?.icon ? <Image source={{ uri: url(song.icon) }} style={st.songArt} /> : <View style={[st.songArt, st.songNone]}><Icon name="music-note" size={20} color={C.strong} /></View>}
          <View style={{ flex: 1 }}><Text style={st.songName} numberOfLines={1}>{song ? song.name : t('Add a song')}</Text>{song?.artist ? <Text style={st.songArtist} numberOfLines={1}>{song.artist}</Text> : null}</View>
          {song ? <Pressable onPress={() => setSong(null)} hitSlop={10}><Icon name="close" size={20} color={C.muted} /></Pressable> : <Icon name="chevron-right" size={22} color={C.muted} />}
        </Pressable>
        {busy ? <View style={st.busy}><ActivityIndicator color={C.brand} /><Text style={st.busyText}>{busy}</Text></View> : null}
      </ScrollView>
      <SongSheet visible={songs} onClose={() => setSongs(false)} onPick={(x) => { setSong(x); setSongs(false); }} />
    </View>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 10 },
  title: { color: C.strong, fontSize: 18, fontWeight: '800' },
  post: { backgroundColor: C.brand, paddingHorizontal: 18, height: 36, borderRadius: 18, justifyContent: 'center' },
  postText: { color: C.onBrand, fontWeight: '900' },
  warn: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 16, backgroundColor: 'rgba(255,84,112,0.12)', borderWidth: 1, borderColor: 'rgba(255,84,112,0.45)' },
  warnTitle: { color: C.strong, fontWeight: '900', fontSize: 15.5 },
  warnText: { color: C.text, fontSize: 14, lineHeight: 20, marginTop: 2 },
  agree: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 14, backgroundColor: C.bg1 },
  agreeText: { flex: 1, color: C.strong, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '31.5%', aspectRatio: 0.8, borderRadius: 14, overflow: 'hidden', backgroundColor: C.bg1 },
  addTile: { alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderColor: C.bg2, borderStyle: 'dashed' },
  addText: { color: C.strong, fontWeight: '700' },
  num: { position: 'absolute', left: 6, top: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' },
  numText: { color: C.onBrand, fontWeight: '900', fontSize: 12 },
  x: { position: 'absolute', right: 6, top: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' },
  count: { color: C.faint, fontSize: 12, alignSelf: 'flex-end' },
  title2: { backgroundColor: C.bg1, color: C.strong, borderRadius: 14, paddingHorizontal: 12, height: 48, fontSize: 17, fontWeight: '800' },
  songRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 14, backgroundColor: C.bg1 },
  songArt: { width: 44, height: 44, borderRadius: 10 },
  songNone: { backgroundColor: C.bg2, alignItems: 'center', justifyContent: 'center' },
  songName: { color: C.strong, fontWeight: '800', fontSize: 15 },
  songArtist: { color: C.muted, fontSize: 13 },
  caption: { minHeight: 90, backgroundColor: C.bg1, color: C.strong, borderRadius: 14, padding: 12, fontSize: 16, textAlignVertical: 'top' },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 10, justifyContent: 'center' },
  busyText: { color: C.strong, fontWeight: '700' },
});
