// Saved clips (Menü → Saved clips): the clips you saved with the bookmark on a clip, the latest first, as a grid
// (only you see them: clips:saved). Tapping one plays them all from there, full screen.
import { useCallback, useState } from 'react';
import { ActivityIndicator, Dimensions, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '../components/Txt';
import { Stack, useFocusEffect } from 'expo-router';
import { Image } from 'expo-image';
import Reanimated, { FadeIn } from 'react-native-reanimated';
import { C, url } from '../lib/config';
import { req } from '../lib/data';
import { uname } from '../lib/format';
import { playClips } from '../lib/nav';
import { Icon } from '../components/ui';
import { useRefresh } from '../lib/refresh';
import { t } from '../lib/i18n';

const W = (Dimensions.get('window').width - 4) / 3;

export default function Saved() {
  const [clips, setClips] = useState(null);
  const load = () => req('clips:saved').then((r) => setClips((r.clips || []).filter((c) => c.video || c.mp4 || c.photos)));
  useFocusEffect(useCallback(() => { load(); }, [])); // eslint-disable-line react-hooks/exhaustive-deps
  const [refreshing, onRefresh] = useRefresh(load);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen options={{ headerShown: true, title: t('Saved clips'), headerBackButtonDisplayMode: 'minimal', headerStyle: { backgroundColor: C.bg }, headerTintColor: C.strong, headerShadowVisible: false }} />
      {!clips ? <ActivityIndicator color={C.muted} style={{ marginTop: 50 }} /> : (
        <FlatList
          data={clips}
          numColumns={3}
          keyExtractor={(c) => c.id}
          columnWrapperStyle={{ gap: 2 }}
          contentContainerStyle={{ gap: 2, paddingBottom: 30 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.muted} />}
          renderItem={({ item: c, index }) => (
            <Reanimated.View entering={FadeIn.delay(Math.min(index, 12) * 35).duration(260)}>
            <Pressable onPress={() => playClips(clips, index)} style={({ pressed }) => [{ width: W, height: W * 1.4, backgroundColor: C.bg1 }, pressed && { opacity: 0.8 }]}>
              <Image source={{ uri: url(c.thumb) }} style={StyleSheet.absoluteFill} contentFit="cover" />
              <Text style={st.by} numberOfLines={1}>{uname(c.user)}</Text>
              <View style={st.likes}><Icon name="favorite-border" size={13} color="#fff" /><Text style={st.likesN}>{c.likes || 0}</Text></View>
            </Pressable>
            </Reanimated.View>
          )}
          ListEmptyComponent={(
            <View style={st.empty}>
              <Icon name="bookmark-border" size={44} color={C.faint} />
              <Text style={st.emptyText}>{t('Clips you save show up here. Save one with the bookmark next to it.')}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  by: { position: 'absolute', left: 6, top: 5, right: 6, color: '#fff', fontSize: 12, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.7)', textShadowRadius: 3 },
  likes: { position: 'absolute', left: 6, bottom: 5, flexDirection: 'row', alignItems: 'center', gap: 3 },
  likesN: { color: '#fff', fontSize: 12.5, fontWeight: '700', textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3 },
  empty: { alignItems: 'center', gap: 12, paddingTop: 80, paddingHorizontal: 30 },
  emptyText: { color: C.muted, fontSize: 15, textAlign: 'center' },
});
