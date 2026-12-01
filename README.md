# UnTidl

UnTidl is an all-in-one social app: servers with text and voice channels, DMs and groups, voice and video calls,
short video clips with a For You feed, stories, short posts, live streams, and a lot more — built by one teenage
developer in 2026. It is no longer run as a service, so the whole thing is open source now: take it, learn from it,
run your own.

## What's in here

| Folder | What it is |
|---|---|
| [`untidl-server/`](untidl-server/) | **UnTidl Server** — Node.js (Express + Socket.IO). Accounts, chat, calls, clips, moderation, everything. Serves the web app too. |
| [`untidl-web/`](untidl-web/) | **UnTidl Web** — the website and the web app (plain JavaScript, HTML and CSS, no build step), plus the Windows desktop app (Electron) in `desktop/`. |
| [`untidl-mobile/`](untidl-mobile/) | **UnTidl Mobile App** — iPhone and Android, made with Expo (React Native). |

## Quick start (your own server)

```bash
cd untidl-server
npm install
cp accord.config.example.json accord.config.json   # then fill in what you use (see untidl-server/README.md)
npm run server                                      # http://localhost:3000
```

Set `"domain"` in `accord.config.json` to the address you host it at (for example `"chat.example.com"`): every link the
server makes (emails, invites, sign-in, the website) uses it. Without it, everything says `untidl.com`.

## Good to know

- **Data** is kept as JSON files in `untidl-server/data/` (made on first start). There is no database to set up.
- **Most outside services are optional**: email codes (Resend), the "are you human" check (Cloudflare Turnstile),
  payments (Stripe), age checks (Didit), GIFs (Klipy), calls through firewalls (a TURN server), iPhone push (APNs).
  Leave a section out of the config and that feature is off.
- **Video** (clips, stories, voice messages) needs ffmpeg; it comes with the `ffmpeg-static` package.
- Comments in the code explain *why* things are the way they are — start reading at `untidl-server/server/index.js`.

## License

[GNU AGPL-3.0](LICENSE). You can use, change and share UnTidl, also to run it for others — but if you run a changed
version as a service, you must share your changes under the same license. Please give your fork its own name and logo
so people don't confuse it with the original UnTidl. Third-party pieces are listed in [CREDITS.md](CREDITS.md).
