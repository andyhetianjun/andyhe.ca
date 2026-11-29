# andyhe.ca

My personal website. It's plain HTML, CSS and JavaScript, hosted on Cloudflare Pages. A few small Cloudflare Functions handle the live parts: my latest workout, my lifting and running history, and what I'm listening to on Spotify.

This file explains what I built and why I built it that way.

## What I wanted

- **One screen, one photo.** The home page fits in the window with no scrolling. A big photo album sits in the middle, my name is on the left, links are on the right. Someone should learn who I am in a few seconds.
- **Black and gold.** Midnight black, not pure black, with gold text and icons and rose gold on hover.
- **Show real things I do.** My lifting and running are live from the apps I use, not typed in by hand. My music is live from Spotify.
- **Keep it simple to change.** Adding a photo, or changing which photo starts a group, should mean editing one line.

## How it's built, and why

### No framework

The site is a handful of pages, so there's no framework and no build tool. `build.sh` just copies files into `dist/`. Plain files load fast, and there's nothing to upgrade or break.

### Home page

- **Photo album** (`album.js`, `photos.js`). The photos are in groups: Me, Cat, Nature, Loved ones and Food. The first photo in each group is its cover.
  - Left alone, the album moves to the next group's cover every 5 seconds, so visitors see a little of everything.
  - Hovering pins the photo, and scrolling flips through that group. Since the page itself never scrolls, the scroll wheel can mean "next photo".
  - When the mouse leaves, the album carries on. Coming back to a group starts again from its cover.
  - On phones, swiping does the same thing.
  - A group's other photos only download when someone looks at that group, so the page stays light.
  - Photos are resized to 1400 px, and their location data is removed.
- **Name.** "Andy He" and "CS @ Waterloo" are the same width (`home.js` measures them), so they read as one block. My Chinese name, 何天俊, runs down the left side with its pinyin.
- **Waterloo card.** Hovering "Waterloo" shows a short note about the University of Waterloo and its co-op program, with a link to the school's About page. Not every company abroad knows the school, so this saves them a search.
- **Theme** (`style.css`). It's one dark theme with no light mode, so the site always looks the way I designed it. The background has a soft glow and a faint grain, so it feels like leather instead of a flat screen.

### Exercise

- **Lifting comes from Hevy** (`lib/hevy.js`). Hevy's public profile only shows my latest workout. So a small Cloudflare Worker (`workers/hevy-sync`) checks every hour and saves each new workout to a Cloudflare D1 database. My older history came from a one-time Hevy export (`scripts/import_hevy_csv.py`).
  - I used to log some dumbbell lifts as one dumbbell and later as both. `db/adjustments.sql` fixes the older sets so the charts compare like with like.
- **Runs come from my Strava export** (`scripts/import_strava_csv.py`). Weight-training entries in the export are copies that Hevy sent to Strava, so they're skipped to avoid counting a workout twice.
- **Past year only.** Totals, the calendar and the strength chart all cover today back to the same day last year. Every number on the page covers the same window, so the numbers agree with each other.
- **Two colours.** Lifts are gold and runs are rose, everywhere on the page, so they're easy to tell apart.
- **Route shapes** (`scripts/strava_routes.py`). The run card shows the shape of my latest route. For privacy, the first and last 300 m are cut off, and only the shape is kept, scaled into a 100 × 100 box. There are no map coordinates and no map underneath, so the route can't be traced back to where I live.
- **Muscle map** (`muscles.js`). The lift card shows a front and back body with the muscles from that workout filled in. Main muscles are solid, and supporting ones are lighter. It runs on Hevy's own muscle labels, so new exercises work without code changes. The figures are drawn for this site rather than borrowed from Hevy, since Hevy's images belong to Hevy.

### Music

- **What I'm listening to** (`functions/api/now-playing.js`). The player shows the song playing right now, or the last one played.
- **My Spotify Wrapped** (`wrapped.js`, `functions/api/wrapped.js`). This grew out of my project [Monthly Spotify Wrapped](https://github.com/andyhetianjun/monthly-wrapped). A button under the player opens a card with:
  - my top songs and artists for the last 4 weeks, 6 months or year;
  - my top decade and genres, and how many different artists are in my top 50;
  - my #1 song, playable right in the card.
  - The card takes its colour from my #1 album cover, the way Spotify's own Wrapped changes colour.
  - The button only appears once real numbers have loaded, so no one sees an empty card.
  - Spotify's 2026 rules removed a lot of data for small apps, and many artists no longer have genres. So every number comes from just two calls (top songs and top artists). When genres are missing, the card shows the artist with the most songs in my top 50 instead.
  - Results are kept for 6 hours, which stays well inside Spotify's limits.
  - Visitors never sign in to anything. Only songs and artists are linked, never the account.
- **Connecting Spotify** (`functions/api/spotify-connect.js`, `functions/spotify-callback.js`, `lib/spotify.js`). I approve the site once, and it saves its own sign-in to the database. There's nothing to copy and paste. The approval link only works when made by the site.

### Testing on the real domain

While I build, `andyhe.ca` shows an "I'm working on it!" page. The real site lives at `/testing` behind a password (`functions/_middleware.js`), so I can try everything on the real domain before anyone sees it.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `style.css` | Home page and the one stylesheet |
| `photos.js`, `photos/` | The album: groups, order, covers |
| `album.js`, `home.js`, `live.js` | Album, name sizing, music and latest workout |
| `wrapped.js` | The Spotify Wrapped card |
| `exercise/`, `exercise.js`, `muscles.js`, `workout.js` | Exercise page |
| `projects/`, `reflection/` | Other pages |
| `functions/` | Cloudflare Pages Functions (the `/api` endpoints, the password gate) |
| `lib/` | Code shared by the functions and the worker |
| `workers/hevy-sync/` | The hourly Hevy job |
| `db/` | Database tables and one-time fixes |
| `scripts/` | One-time importers for Hevy and Strava exports |
| `coming-soon/` | The public "working on it" page |

## Running it

- `sh build.sh` builds `dist/`, which goes to Cloudflare Pages.
- Keys are encrypted environment variables in Cloudflare, never in this repo: `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` and `TEST_PASSWORD`.
- The database is bound as `DB`. Its tables are in `db/schema.sql`.
- Exports from Hevy and Strava stay in `data/`, which is never committed.
