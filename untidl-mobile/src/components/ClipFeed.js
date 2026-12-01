// A vertical pager of clips (one per swipe). Only the clip on screen plays, and only while this screen is the one
// in front and the app is open: switching tabs, opening a chat or leaving the app pauses it.
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Animated, AppState, FlatList, View } from 'react-native';
import { Text } from './Txt';
import { useIsFocused, usePathname } from 'expo-router';
import { C } from '../lib/config';
import { commentOpen, commentingFeed, useCommenting } from '../lib/nav';
import ClipItem from './ClipItem';
import { t } from '../lib/i18n';

// at: the screen's own address ('/capp', '/capp/clips'): the feed only counts as showing while the app is on exactly
// that one (a tab beside it, such as LIVE, is open: nothing here plays or loads), not only when it says it's focused
export default function ClipFeed({ list, setList, bottom = 0, onEnd, loading, start = 0, header, scrollEnabled = true, listRef, onScroll, onScrollEndDrag, onIndex, paused = false, at }) {
  const path = usePathname();
  const focused = useIsFocused() && (!at || path === at || path === at + '/index');
  const commenting = useCommenting();
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const [index, setIndex] = useState(start);
  const [height, setHeight] = useState(0);
  const [muted, setMuted] = useState(false);
  const [feed] = useState(() => Math.random().toString(36).slice(2)); // (this feed, for its clips' comments)
  const [holding, setHolding] = useState(false); // (2x held on a clip: the feed doesn't scroll, so moving the finger keeps it)
  useEffect(() => { const s = AppState.addEventListener('change', (st) => setAppActive(st === 'active')); return () => s.remove(); }, []);
  // which clip plays: the one the swipe settled on (a fast swipe past several clips doesn't start each of them on the
  // way); the visible one as well, a moment after it is fully on screen (a scroll made by the app itself)
  const pick = useCallback((i) => { if (i == null || i < 0) return; setIndex((was) => (was === i ? was : i)); onIndex?.(i); }, [onIndex]);
  const [onViewable] = useState(() => ({ viewableItems }) => { if (viewableItems[0]) pick(viewableItems[0].index); });
  const settle = (e) => { if (height) pick(Math.round(e.nativeEvent.contentOffset.y / height)); };
  // (one function per clip, kept: a clip on screen isn't drawn again because the feed changed around it)
  const [changers] = useState(() => new Map());
  const change = (id) => {
    if (!changers.has(id)) changers.set(id, (next) => setList((l) => l.map((c) => (c.id === id ? (typeof next === 'function' ? next(c) : next) : c))));
    return changers.get(id);
  };
  const playing = appActive && !paused;
  // (its comments are a screen over this one, but the clip plays on behind them, small)
  const shrunk = commenting != null && list[index]?.id === commenting && commentingFeed() === feed;
  return (
    <View style={{ flex: 1, backgroundColor: '#000' }} onLayout={(e) => setHeight(Math.round(e.nativeEvent.layout.height))}>
      {height ? (
        <FlatList
          ref={listRef}
          scrollEnabled={scrollEnabled && !holding}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onScrollEndDrag={onScrollEndDrag}
          onMomentumScrollEnd={settle}
          data={list}
          keyExtractor={(c) => c.id}
          renderItem={({ item, index: i }) => <ClipItem clip={item} active={playing && i === index && (focused || shrunk)} near={focused || shrunk ? Math.abs(i - index) <= 1 : i === index} shrunk={shrunk && i === index} height={height} muted={muted} setMuted={setMuted} bottom={bottom} onChange={change(item.id)} feed={feed} onFast={setHolding} />}
          pagingEnabled
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={{ itemVisiblePercentThreshold: 95, minimumViewTime: 120 }}
          getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
          initialScrollIndex={start && list.length > start ? start : undefined}
          // (the clips around the one on screen are already there and loading, so a swipe never waits for one)
          windowSize={5}
          initialNumToRender={2}
          maxToRenderPerBatch={2}
          removeClippedSubviews={false}
          onEndReached={onEnd}
          onEndReachedThreshold={2}
          contentInsetAdjustmentBehavior="never"
          automaticallyAdjustContentInsets={false}
          ListEmptyComponent={<View style={{ height, alignItems: 'center', justifyContent: 'center' }}>{loading ? <ActivityIndicator color="#fff" /> : <Text style={{ color: C.muted }}>{t('No clips yet.')}</Text>}</View>}
        />
      ) : null}
      <Animated.View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, opacity: shrunk ? commentOpen.interpolate({ inputRange: [0, 0.5], outputRange: [1, 0], extrapolate: 'clamp' }) : 1 }}>{header}</Animated.View>
    </View>
  );
}
