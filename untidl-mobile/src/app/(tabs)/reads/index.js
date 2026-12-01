// UnReads in the tab bar: opens UnReads, its own app inside the app (app/ureads), over everything (as Sosyal does).
import { useCallback } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { C } from '../../../lib/config';

export default function UnReadsTab() {
  useFocusEffect(useCallback(() => { router.push('/ureads'); }, []));
  return <View style={{ flex: 1, backgroundColor: C.bg }} />;
}
