"""Turn a Hevy workout export (.csv) into SQL for the andyhe-lifting database.
Usage: python3 scripts/import_hevy_csv.py data/hevy-export.csv > out.sql
Times in the export are Toronto local time; they're stored in UTC."""
import csv, sys, datetime
from zoneinfo import ZoneInfo

TZ = ZoneInfo("America/Toronto")

def utc(s):
    d = datetime.datetime.strptime(s, "%b %d, %Y, %I:%M %p").replace(tzinfo=TZ)
    return d.astimezone(datetime.timezone.utc)

def q(v):
    if v is None or v == "":
        return "NULL"
    return "'" + str(v).replace("'", "''") + "'"

def num(v):
    return "NULL" if v in (None, "") else str(float(v)).rstrip("0").rstrip(".")

rows = list(csv.DictReader(open(sys.argv[1], encoding="utf-8-sig")))
workouts = {}
for r in rows:
    workouts.setdefault((r["title"], r["start_time"]), []).append(r)

now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
out = []
for (title, start), sets in workouts.items():
    s, e = utc(start), utc(sets[0]["end_time"])
    wid = "w" + s.strftime("%Y%m%dT%H%M")
    out.append(
        "INSERT OR IGNORE INTO workouts (id,title,start_time,end_time,description,source,saved_at) VALUES "
        f"({q(wid)},{q(title)},{q(s.strftime('%Y-%m-%dT%H:%M:%SZ'))},{q(e.strftime('%Y-%m-%dT%H:%M:%SZ'))},{q(sets[0]['description'])},'export',{q(now)});"
    )
    ex_i, last = -1, None
    for r in sets:
        if r["exercise_title"] != last or r["set_index"] == "0":
            ex_i += 1
            last = r["exercise_title"]
        out.append(
            "INSERT OR IGNORE INTO sets (workout_id,exercise_index,exercise_title,set_index,set_type,weight_lbs,reps,distance_km,duration_seconds,rpe) VALUES "
            f"({q(wid)},{ex_i},{q(r['exercise_title'])},{int(r['set_index'])},{q(r['set_type'])},{num(r['weight_lbs'])},{num(r['reps'])},{num(r['distance_km'])},{num(r['duration_seconds'])},{num(r['rpe'])});"
        )
print("\n".join(out))
print(f"-- {len(workouts)} workouts, {len(rows)} sets", file=sys.stderr)
