"""Turn activities.csv from a Strava archive into SQL for the andyhe-lifting database.
Usage: python3 scripts/import_strava_csv.py data/strava-activities.csv > out.sql
Only runs are kept (Run, Trail Run, Virtual Run). Weight Training entries are the
copies Hevy sent to Strava, so they're skipped. Strava export dates are in UTC."""
import csv, sys, datetime

KEEP = {"Run", "Trail Run", "Virtual Run"}

def q(v):
    return "NULL" if v in (None, "") else "'" + str(v).replace("'", "''") + "'"

def num(v):
    try:
        return str(float(v))
    except (TypeError, ValueError):
        return "NULL"

r = csv.reader(open(sys.argv[1], encoding="utf-8-sig"))
head = next(r)
col = {}
for i, c in enumerate(head):
    col.setdefault(c, i)  # first column wins (Distance in km, Elapsed Time in seconds)

now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
out, kept = [], 0
for row in r:
    if row[col["Activity Type"]] not in KEEP:
        continue
    start = datetime.datetime.strptime(row[col["Activity Date"]], "%b %d, %Y, %I:%M:%S %p").strftime("%Y-%m-%dT%H:%M:%SZ")
    moving = row[col["Moving Time"]]
    out.append(
        "INSERT INTO runs (id,name,type,start_time,distance_km,moving_seconds,elapsed_seconds,elevation_m,saved_at) VALUES "
        f"({q(row[col['Activity ID']])},{q(row[col['Activity Name']])},{q(row[col['Activity Type']])},{q(start)},"
        f"{num(row[col['Distance']])},{num(moving) if moving else 'NULL'},{num(row[col['Elapsed Time']])},{num(row[col['Elevation Gain']])},{q(now)}) "
        "ON CONFLICT(id) DO UPDATE SET name=excluded.name, type=excluded.type, start_time=excluded.start_time, distance_km=excluded.distance_km, "
        "moving_seconds=excluded.moving_seconds, elapsed_seconds=excluded.elapsed_seconds, elevation_m=excluded.elevation_m, saved_at=excluded.saved_at;"
    )
    kept += 1
print("\n".join(out))
print(f"-- {kept} runs", file=sys.stderr)
