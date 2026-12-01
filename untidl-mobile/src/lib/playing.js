// Music in the app (a clip's song, a profile's song, a story's, a live's, the song picker's preview): only one at a
// time, and never once its screen isn't the one in front or the app is in the background.
//   solo(player)                 call right before playing a song: the one that played before stops
//   useStopWhenAway(player, cb)  in the component that has the player: paused (and cb called) as soon as its screen
//                                is left (another screen pushed over it, another tab) or the app goes to the background,
//                                and when the component goes away; returns whether it may play now
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';

let now = null;
const stop = (p) => { try { p?.pause(); } catch { /* released */ } };
export function solo(p) {
  if (now && now !== p) stop(now);
  now = p || null;
}
export function unsolo(p) { if (now === p) now = null; }

export function useStopWhenAway(player, onStop) {
  const focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => { const s = AppState.addEventListener('change', (st) => setActive(st === 'active')); return () => s.remove(); }, []);
  const here = focused && active;
  useEffect(() => { if (!here && player) { stop(player); onStop?.(); } }, [here, player]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { stop(player); unsolo(player); }, [player]);
  return here;
}
