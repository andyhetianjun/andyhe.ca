"""Fill in older plays from a Spotify data download (Account privacy -> Download your data).

Usage: python3 -I scripts/import_spotify_history.py BEFORE out.sql file1.json file2.json ...
  BEFORE  only plays that finished before this UTC time are kept (use the first play in the
          site's own log, so nothing is counted twice), e.g. 2026-11-29T00:00:00Z

Works with both kinds of download:
  - "Account data": StreamingHistory_music_*.json (endTime, artistName, trackName, msPlayed)
  - "Extended streaming history": Streaming_History_Audio_*.json (ts, ms_played, track name,
    artist and track id)
Plays under 30 seconds are skipped, the same rule Spotify uses for "recently played", so old
and new numbers mean the same thing. Podcasts and audiobooks are skipped.
"""
import json, sys
from datetime import datetime, timezone

def q(v):
    return "NULL" if v is None else "'" + str(v).replace("'", "''") + "'"

def rows(path):
    with open(path, encoding="utf-8") as f:
        for r in json.load(f):
            if "ts" in r:  # extended history
                name, artist = r.get("master_metadata_track_name"), r.get("master_metadata_album_artist_name")
                uri = r.get("spotify_track_uri") or ""
                yield r["ts"], name, artist, uri.split(":")[-1] if uri.startswith("spotify:track:") else None, r.get("ms_played") or 0
            elif "endTime" in r:  # account data, minute precision, UTC
                yield r["endTime"].replace(" ", "T") + ":00Z", r.get("trackName"), r.get("artistName"), None, r.get("msPlayed") or 0

def main():
    before, out, files = sys.argv[1], sys.argv[2], sys.argv[3:]
    cutoff = datetime.fromisoformat(before.replace("Z", "+00:00"))
    seen, lines = set(), []
    for path in files:
        for ts, name, artist, tid, ms in rows(path):
            if not name or not artist or ms < 30000:
                continue
            t = datetime.fromisoformat(ts.replace("Z", "+00:00")).astimezone(timezone.utc)
            if t >= cutoff:
                continue
            # The account-data download only has minutes, so plays ending in the same minute
            # get a millisecond apart to keep each one.
            key = t.strftime("%Y-%m-%dT%H:%M:%S.") + "%03dZ" % (t.microsecond // 1000)
            n = 0
            while key in seen:
                n += 1
                key = t.strftime("%Y-%m-%dT%H:%M:%S.") + "%03dZ" % min(999, t.microsecond // 1000 + n)
            seen.add(key)
            lines.append("INSERT OR IGNORE INTO plays (played_at, track_id, track, artist, ms, source) VALUES "
                         f"({q(key)}, {q(tid)}, {q(name)}, {q(artist)}, {int(ms)}, 'download');")
    with open(out, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    print(f"{len(lines)} plays written to {out}")

if __name__ == "__main__":
    main()
