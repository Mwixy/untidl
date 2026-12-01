// npm run shop:names: every Store item the team added (shared frames, banners, bundles) with its key, kind and theme,
// to write a tagline for each (public/js/store.js NAME_TAGS). Prints only the Store's own things, no user data.
const path = require('path');
const fs = require('fs');
const file = path.join(process.env.ACCORD_DATA || path.join(__dirname, '..', 'data'), 'core.json');
const D = JSON.parse(fs.readFileSync(file, 'utf8'));
const shop = D.settings?.shop || {};
const meta = shop.meta || {};
const rows = [];
for (const [id, f] of Object.entries(D.sharedFrames || {})) rows.push({ key: 'frame:x:' + id, kind: 'frame', name: f.name, theme: meta['frame:x:' + id]?.theme || f.group || '' });
for (const x of Object.values(shop.items || {})) rows.push({ key: `${x.kind}:${x.id}`, kind: x.kind, name: x.name, theme: meta[`${x.kind}:${x.id}`]?.theme || '' });
console.log(JSON.stringify(rows));
