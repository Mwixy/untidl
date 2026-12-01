// UnReads' logo: "ur" in a round speech bubble, the same drawing as the web app's (public/js/clips.js UR_LOGO), as
// a picture in any colour. `word`: with "UnReads" written next to it, as Threads' top bar.
import { View } from 'react-native';
import { Image } from 'expo-image';
import { Text } from './Txt';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="M24 4C12.4 4 4 12.2 4 23.4c0 6 2.5 11 6.6 14.4L9 44l7.4-3.4c2.4.8 4.9 1.2 7.6 1.2 11.6 0 20-8.2 20-19.4S35.6 4 24 4Z" fill="none" stroke="#fff" stroke-width="3.6" stroke-linejoin="round"/><path d="M15.5 17v8.2c0 3.6 2.4 5.8 5.6 5.8s5.6-2.2 5.6-5.8V17M31.5 31V22.5c0-3 1.7-4.9 4.6-4.9" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/></svg>';
// (base64: some Android phones show nothing for a plain-text SVG link)
const SRC = { uri: typeof btoa === 'function' ? 'data:image/svg+xml;base64,' + btoa(SVG) : 'data:image/svg+xml;utf8,' + encodeURIComponent(SVG) };

export default function URLogo({ size = 32, color = '#fff', word = false }) {
  const pic = <Image source={SRC} style={{ width: size, height: size }} tintColor={color} contentFit="contain" />;
  if (!word) return pic;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.18 }}>
      {pic}
      <Text style={{ color, fontSize: size * 0.82, fontWeight: '800', fontStyle: 'italic', letterSpacing: -size * 0.035 }}>UnReads</Text>
    </View>
  );
}
