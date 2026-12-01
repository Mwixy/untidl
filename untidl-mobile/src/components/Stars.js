// 1–5 stars: shown (a commission's rating, an artist's average) or chosen (onPick: tap a star).
import { Pressable, View } from 'react-native';
import { Icon, haptic } from './ui';

export default function Stars({ value = 0, size = 16, onPick, gap = 2 }) {
  const v = Number(value) || 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap }}>
      {[1, 2, 3, 4, 5].map((i) => {
        const name = v >= i ? 'star' : v >= i - 0.5 ? 'star-half' : 'star-border';
        const star = <Icon name={name} size={size} color={v >= i - 0.5 ? '#f5b800' : 'rgba(255,255,255,0.35)'} />;
        return onPick ? <Pressable key={i} hitSlop={6} onPress={() => { haptic.select(); onPick(i); }}>{star}</Pressable> : <View key={i}>{star}</View>;
      })}
    </View>
  );
}
