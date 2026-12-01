// FriendTidl: the "about me" lines anyone can fill in (and "custom": their own title), with their icons.
export const FIELD_NAMES = { gender: 'Gender', playing: 'Currently Playing', song: 'Favourite Song', movie: 'Favourite Movie', game: 'Favourite Game', show: 'Favourite Show', fandom: 'Fandoms', hobby: 'Hobbies' };
export const FIELD_ICONS = { gender: 'wc', playing: 'sports-esports', song: 'music-note', movie: 'movie', game: 'videogame-asset', show: 'live-tv', fandom: 'auto-awesome', hobby: 'palette', custom: 'label' };
/** the "gender" line's choices (only these; shown on the card, never used to filter or match) */
export const GENDERS = [['female', 'Girl / Woman'], ['male', 'Boy / Man'], ['nonbinary', 'Non-binary'], ['other', 'Other']];
/** what a line shows: the gender line's choice in words, any other line as written */
export const fieldValue = (f, t) => (f.k === 'gender' ? t((GENDERS.find(([k]) => k === f.v) || [, f.v])[1]) : f.v);
