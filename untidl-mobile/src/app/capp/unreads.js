import { C } from '../../lib/config';
// Sosyal's "UnReads" tab: opens UnReads, native, as its own app (app/ureads), and Sosyal goes back to Home under it.
import { useCallback } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';

export default function UnReads() {
  useFocusEffect(useCallback(() => {
    router.navigate('/capp');
    setTimeout(() => router.push('/ureads'), 50);
  }, []));
  return <View style={{ flex: 1, backgroundColor: C.bg }} />;
}
