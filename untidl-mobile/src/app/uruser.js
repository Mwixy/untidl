// Someone's UnReads profile (native), by id or @username.
import { useLocalSearchParams } from 'expo-router';
import URProfile from '../components/URProfile';

export default function URUser() {
  const { id, username } = useLocalSearchParams();
  return <URProfile id={id ? String(id) : undefined} username={username ? String(username) : undefined} back />;
}
