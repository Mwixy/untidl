// The fire of a ban's link, over whatever is on screen: the web page draws it (public/banned.html) and says when it is
// over; the same drawing as on the website.
import { useEffect } from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
import { router, useLocalSearchParams } from 'expo-router';
import { SERVER } from '../lib/config';

const close = () => { if (router.canGoBack()) router.back(); };

export default function BanFire() {
  const { id } = useLocalSearchParams();
  useEffect(() => { const tm = setTimeout(close, 9000); return () => clearTimeout(tm); }, []); // (if the page never says so)
  return (
    <View style={{ flex: 1 }} pointerEvents="none">
      <WebView source={{ uri: `${SERVER}/banned/${id}?play=1` }} onMessage={close} onError={close} style={{ flex: 1, backgroundColor: 'transparent' }} containerStyle={{ backgroundColor: 'transparent' }} originWhitelist={['*']} javaScriptEnabled scrollEnabled={false} />
    </View>
  );
}
