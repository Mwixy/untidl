// Someone's IRL posts full screen (from their profile's IRL tab, components/ProfileSections.js): starts at the post
// tapped, swipe up for their others (server/irl.js irl:user). Back at the top left.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/Txt';
import { Icon } from '../components/ui';
import { IrlPager } from '../components/IrlFull';
import { req } from '../lib/data';
import { t } from '../lib/i18n';

export default function IrlView() {
  const { userId, start } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const [posts, setPosts] = useState(null);
  useEffect(() => { req('irl:user', { userId: String(userId || '') }).then((r) => setPosts(r.error ? [] : r.posts || [])); }, [userId]);
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <Stack.Screen options={{ headerShown: false, animation: 'fade' }} />
      {!posts ? <ActivityIndicator color="#fff" style={{ marginTop: 160 }} /> : (
        <IrlPager
          posts={posts}
          start={String(start || '')}
          bottom={insets.bottom}
          onGone={(id) => setPosts((l) => l.filter((p) => p.id !== id))}
          empty={<Text style={st.none}>{t('No IRL posts yet.')}</Text>}
          header={(
            <View style={[st.head, { top: insets.top + 6 }]} pointerEvents="box-none">
              <Pressable onPress={() => router.back()} hitSlop={12} style={st.back}><Icon name="arrow-back-ios-new" size={20} color="#fff" /></Pressable>
              <Text style={st.logo}>IRL</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  head: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  logo: { color: '#fff', fontSize: 22, fontWeight: '900', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 4 },
  none: { color: '#fff', textAlign: 'center', marginTop: 160 },
});
