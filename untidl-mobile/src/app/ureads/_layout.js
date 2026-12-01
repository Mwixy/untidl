// UnReads as its own app inside the app (native), as Sosyal is (app/capp): its own tab bar with Home, Search, + to
// write, Activity and Profile. Opened from Sosyal's UnReads tab or the Menu; Home's back arrow leaves it.
// Five tabs at most: iPhone puts a sixth into a "More" menu.
import { useEffect } from 'react';
import { BackHandler, Platform } from 'react-native';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { VectorIcon } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { useUR, leaveUnreads } from '../../lib/ureads';
import { t } from '../../lib/i18n';

export default function UnReadsApp() {
  const c = useUR();
  useEffect(() => { const b = BackHandler.addEventListener('hardwareBackPress', () => { leaveUnreads(); return true; }); return () => b.remove(); }, []);
  const tab = (name, label, sf, sfOn, md) => (
    <NativeTabs.Trigger name={name}>
      {Platform.OS === 'web' ? null : <NativeTabs.Trigger.Icon sf={{ default: sf, selected: sfOn }} src={<VectorIcon family={MaterialIcons} name={md} />} />}
      <NativeTabs.Trigger.Label hidden>{t(label)}</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
  );
  return (
    <NativeTabs tintColor={c.text} iconColor={c.muted} {...(Platform.OS === 'android' ? { backgroundColor: c.bg, indicatorColor: c.bg2, rippleColor: c.bg2 } : {})}>
      {tab('index', 'Home', 'house', 'house.fill', 'home')}
      {tab('search', 'Search', 'magnifyingglass', 'magnifyingglass', 'search')}
      {tab('write', 'New read', 'square.and.pencil', 'square.and.pencil', 'edit-square')}
      {tab('activity', 'Activity', 'heart', 'heart.fill', 'favorite-border')}
      {tab('me', 'Profile', 'person', 'person.fill', 'person-outline')}
    </NativeTabs>
  );
}
