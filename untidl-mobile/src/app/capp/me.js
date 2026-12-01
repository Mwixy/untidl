// Clips' Profile tab: your profile with your clips (components/ProfileView.js).
import { View } from 'react-native';
import { C } from '../../lib/config';
import { useS } from '../../lib/data';
import ProfileView from '../../components/ProfileView';

export default function Me() {
  const s = useS();
  return s.me ? <ProfileView id={s.me.id} /> : <View style={{ flex: 1, backgroundColor: C.bg }} />;
}
