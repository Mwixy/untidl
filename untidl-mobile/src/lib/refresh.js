// Pull down to refresh, on any list: `const [refreshing, onRefresh] = useRefresh(load)`, then
// <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>. `load` is the
// screen's own loading (a profile, the notifications…); without one, everything is asked for again (lib/data.js).
import { useState } from 'react';
import { refreshAll } from './data';
import { haptic } from '../components/ui';

export function useRefresh(load) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    haptic.light();
    try { await (load ? load() : refreshAll()); } finally { setRefreshing(false); }
  };
  return [refreshing, onRefresh];
}
