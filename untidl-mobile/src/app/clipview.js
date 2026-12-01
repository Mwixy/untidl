// Clips played full screen, starting at the one tapped: someone's clips from their profile grid (`user`), or a list
// handed over by lib/nav.js playClips (`list`: Explore, search results), or one clip by its `id` (a link, a web screen).
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { req, useS } from '../lib/data';
import { takeClips } from '../lib/nav';
import { Icon } from '../components/ui';
import ClipFeed from '../components/ClipFeed';

export default function ClipView() {
  const { user, start, list: given, id } = useLocalSearchParams();
  const s = useS();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState(() => (given ? takeClips() || [] : null));
  useEffect(() => {
    if (given || !s.ready || !s.online) return;
    if (id) req('clips:get', { id }).then((r) => (r.clip ? setList([r.clip]) : router.back()));
    else req('clips:of', { userId: user }).then((r) => !r.error && setList(r.clips || []));
  }, [user, id, given, s.ready, s.online]);
  const back = <Pressable onPress={() => router.back()} hitSlop={12} style={{ position: 'absolute', top: insets.top + 6, left: 12, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' }}><Icon name="arrow-back-ios-new" size={22} color="#fff" /></Pressable>;
  if (!list) return <View style={{ flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color="#fff" />{back}</View>;
  return <ClipFeed list={list} setList={setList} start={Number(start) || 0} bottom={insets.bottom} header={back} />;
}
