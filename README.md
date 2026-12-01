<p align="center">
  <img src="untidl-web/public/logo-512.png" alt="UnTidl logo" width="96" height="96">
</p>

<h1 align="center">UnTidl</h1>

<p align="center">An all-in-one social app: servers with text and voice channels, DMs, calls, a short-video feed, stories, posts and live streams. On the web, Windows, iPhone and Android, with one Node.js server behind all of them.</p>

<p align="center">
  <a href="untidl-server"><img src="https://img.shields.io/badge/Server-Node.js%20%2B%20Socket.IO-8ab83a" alt="Server: Node.js + Socket.IO"></a>
  <a href="untidl-web"><img src="https://img.shields.io/badge/Web-vanilla%20JS%2C%20no%20build-f59e0b" alt="Web: vanilla JS, no build step"></a>
  <a href="untidl-mobile"><img src="https://img.shields.io/badge/Mobile-Expo%2058%20%2F%20React%20Native-3b82f6" alt="Mobile: Expo 58 / React Native"></a>
  <a href="untidl-web/desktop"><img src="https://img.shields.io/badge/Desktop-Electron%2033-8b5cf6" alt="Desktop: Electron 33"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-AGPL--3.0-111114" alt="AGPL-3.0 license"></a>
</p>

<p align="center">
  <img src="untidl-web/public/img/site/app-en.webp" alt="UnTidl web app: a server with text and voice channels" width="820">
</p>

> [!NOTE]
> UnTidl is no longer run as a service. The whole project is open source so anyone can learn from it or host their own.

## What's in the repo

| Folder | Part | Built with |
|---|---|---|
| [`untidl-server/`](untidl-server) | **UnTidl Server**: accounts, chat, calls, clips, moderation, the API. It also serves the web app. | Node.js, Express, Socket.IO, ffmpeg |
| [`untidl-web/`](untidl-web) | **UnTidl Web**: the website and the web app | Plain JavaScript modules, HTML, CSS, no build step |
| [`untidl-web/desktop/`](untidl-web/desktop) | **UnTidl for Windows**: a desktop window around the web app | Electron, electron-builder |
| [`untidl-mobile/`](untidl-mobile) | **UnTidl Mobile App** for iPhone and Android, with native screens | Expo, React Native, Expo Router |

## Quick start

You need [Node.js](https://nodejs.org) 20 or later.

```bash
git clone https://github.com/Mwixy/untidl.git
cd untidl/untidl-server
npm install
cp accord.config.example.json accord.config.json
npm run server
```

Then open **http://localhost:3000**. Data is stored as JSON files in `untidl-server/data/`, which is created the first time the server starts, so there is no database to set up.

To host it for other people, set `"domain"` in `accord.config.json` to your address (for example `"chat.example.com"`). Every link the server makes uses it: emails, invites, sign-in pages and the website. Each part's README has the details:
[server](untidl-server/README.md) · [web and desktop](untidl-web/README.md) · [mobile](untidl-mobile/README.md).

## Features

### Chat
- **Servers** with text channels, voice channels and forum channels, categories, invites and a Discover page
- **Roles and per-channel permissions**, server settings, and an audit trail of moderation actions
- **DMs and group chats**, friends, and a friend finder
- Markdown, replies, reactions, polls, stickers, custom emoji, GIFs (Klipy) and link previews
- **Voice messages**, file and image uploads (HEIC is converted in the browser), and search

### Calls
- Voice and video calls with **screen sharing**, in voice channels and in DMs
- A TURN relay, so calls also work behind strict networks and don't reveal people's IP addresses
- On iPhone and Android, calls ring on the phone's own call screen (CallKit, ConnectionService and APNs VoIP push)

### Social
- **Clips**: short videos with a *For You* feed that learns what each person likes, plus hashtags, comments, reposts and saved clips
- **Stories** that disappear after 24 hours
- **UnReads**: short text posts with threads and follows, like Threads
- **Lives**: live streams
- IRL posts, an art board where people offer, order and share art, study rooms with a focus timer, games, tournaments, contests, streaks and a yearly *Wrapped*

### For developers
- **Bots**: a bot API, plus a no-code bot builder in the app
- **OAuth apps** and "Sign in with UnTidl" for other sites
- A developer site and a studio page

### Accounts and safety
- Email codes for sign-up and login (Resend), two-factor login (TOTP), **QR-code login** from the phone, and a list of signed-in devices
- Reports, moderation tools, and detection of impersonation, comment spam and throwaway email addresses
- Cloudflare Turnstile against bots, and optional age checks (Didit)

### Apps
- **Web**: works in any modern browser and installs as a PWA
- **Windows**: an Electron app with its own installer
- **iPhone and Android**: one Expo app with native screens (chats, servers, clips, stories, UnReads, lives, menu), push notifications, and over-the-air updates through EAS

## Configuration

Everything outside the core is optional. Leave a section out of `accord.config.json` and that feature is turned off.

| Section | Turns on |
|---|---|
| `domain` | Your own address in every link |
| `email` | Sign-up and login codes (Resend) |
| `turnstile` | The human check on sign-up and login |
| `turn` | Calls through firewalls |
| `klipy` | The GIF picker |
| `apns` | iPhone call push |
| `didit` | Age checks |
| `stripe` | Paid features (tiers, coins, boosts). They are **paused** in [`server/lockdown.js`](untidl-server/server/lockdown.js) |

Secrets can also come from environment variables (`RESEND_API_KEY`, `STRIPE_SECRET_KEY`, …). Never commit your `accord.config.json`: it is already listed in `.gitignore`.

## How it's built

- **One process, live over Socket.IO.** [`server/index.js`](untidl-server/server/index.js) sets up the HTTP routes and the socket connection. Each feature has its own file in `server/`, and each file starts with a comment that says how the feature works and what it stores.
- **No frontend build.** The browser loads `untidl-web/public/js/*.js` directly as ES modules, so a change shows up as soon as you save the file and reload.
- **The phone app is native, with the web app behind it.** Screens in `untidl-mobile/src/app` are native React Native. A hidden web view keeps the session and handles a few flows such as login, through [`src/lib/web.js`](untidl-mobile/src/lib/web.js).
- **Restarts without downtime.** `npm start` runs [`scripts/run.js`](untidl-server/scripts/run.js), which keeps the server running and swaps in a new process on restart without dropping requests.

## License

UnTidl is licensed under the [GNU AGPL-3.0](LICENSE). You can use it, change it and host it, but if you run a changed version for other people, you have to share your source code under the same license.

If you publish your own version, **please give it your own name and logo** so people don't mix it up with the original UnTidl. The third-party fonts, emoji and libraries keep their own licenses, listed in [CREDITS.md](CREDITS.md).

<p align="center"><sub>Made by <a href="https://github.com/Mwixy">Mwixy</a> in 2026.</sub></p>
