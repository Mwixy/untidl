// Someone's profile (components/ProfileView.js), under a see-through navigation bar over the banner.
import { useState } from 'react';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useS } from '../../lib/data';
import { HeaderBtn } from '../../components/ui';
import ProfileView from '../../components/ProfileView';

// (its own back button: opened from a full screen clip or story, the system's is missing, and there's no swipe back)
const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function Profile() {
  const { id } = useLocalSearchParams();
  const s = useS();
  const [menu, setMenu] = useState(false);
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: '', headerTransparent: true, headerTintColor: '#fff', headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false,
        headerLeft: () => <HeaderBtn icon="arrow-back" color="#fff" onPress={back} />,
        headerRight: () => (id !== s.me?.id ? <HeaderBtn icon="more-horiz" onPress={() => setMenu(true)} /> : null) }} />
      <ProfileView id={id} menu={menu} setMenu={setMenu} />
    </>
  );
}
