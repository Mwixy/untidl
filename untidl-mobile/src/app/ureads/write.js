// UnReads' + tab: opens writing a read (app/urcompose.js) and goes back to Home underneath.
import { useCallback } from 'react';
import { View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useUR } from '../../lib/ureads';

export default function Write() {
  const c = useUR();
  useFocusEffect(useCallback(() => {
    router.navigate('/ureads');
    setTimeout(() => router.push('/urcompose'), 50);
  }, []));
  return <View style={{ flex: 1, backgroundColor: c.bg }} />;
}
