// Where tapping a notification goes: the bell's list (app/notifs.js) and a push tapped on the phone (WebHost) open the
// same place. `n`: a list row ({ kind, clip: { id, gone }, live, users }) or a push's data ({ kind, clip: id, live, from }).
import { router } from 'expo-router';
import { openPage } from './nav';
import { S } from './data';

export function openNotif(n) {
  if (!n) return false;
  const clip = n.clip && typeof n.clip === 'object' ? (n.clip.gone ? null : n.clip.id) : n.clip;
  const user = n.users?.[0]?.id || n.from;
  if (n.kind === 'live' && n.live) router.push({ pathname: '/live', params: { id: n.live } });
  else if (n.kind === 'lives_open') router.push('/lives');
  else if (n.kind === 'unreads_activity') router.push('/ureads/activity');
  else if (['art_like', 'art_comment', 'art_repost'].includes(n.kind)) router.push({ pathname: '/art', params: { userId: S.me?.id } });
  else if (n.kind?.startsWith('art_')) router.push('/artorders');
  else if (n.kind?.startsWith('creator_')) router.push('/notifs');
  else if (n.kind === 'clip_rejected') openPage('tickets');
  else if (n.kind === 'friend_request' || n.kind === 'friend_accept') router.push('/friends');
  else if (clip) openPage('clip', clip);
  else if (user) router.push(`/user/${user}`);
  else router.push('/notifs');
  return true;
}
