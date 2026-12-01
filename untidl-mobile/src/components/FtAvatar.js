// A FriendTidl avatar (lib/ftavatar.js draws it as SVG; expo-image shows it). crop 'head': the face close up.
import { useMemo } from 'react';
import { Image } from 'expo-image';
import { avatarUri } from '../lib/ftavatar';

export default function FtAvatar({ a, size = 120, width, height, crop, noBg, radius, style }) {
  const key = JSON.stringify(a || {});
  const uri = useMemo(() => avatarUri(JSON.parse(key), { crop, noBg }), [key, crop, noBg]);
  const w = width ?? size, h = height ?? size;
  return <Image source={{ uri }} style={[{ width: w, height: h, borderRadius: radius ?? Math.min(w, h) * 0.22 }, style]} contentFit="cover" cachePolicy="memory" transition={0} />;
}
