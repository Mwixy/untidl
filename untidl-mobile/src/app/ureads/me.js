// UnReads' Profile tab: your UnReads profile (components/URProfile.js).
import { View } from 'react-native';
import { useS } from '../../lib/data';
import { useUR } from '../../lib/ureads';
import URProfile from '../../components/URProfile';

export default function Me() {
  const s = useS();
  const c = useUR();
  return s.me ? <URProfile id={s.me.id} /> : <View style={{ flex: 1, backgroundColor: c.bg }} />;
}
