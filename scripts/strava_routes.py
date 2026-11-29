"""Turn Strava GPX files into small route shapes for the run card.

Usage: python3 -I scripts/strava_routes.py activities.csv out.sql file1.gpx file2.fit ...
(.fit files need the fitparse package.)

Each GPX file is matched to a run in activities.csv by its start time.
For privacy, the first and last 300 m of every route are cut off, and only the
shape is kept: points are scaled into a 100 x 100 box, so no map coordinates
are stored or published.
"""
import csv, math, sys, xml.etree.ElementTree as ET
from datetime import datetime, timezone

TRIM_M = 300
NS = {"g": "http://www.topografix.com/GPX/1/1"}
RUN_TYPES = ("Run", "Trail Run", "Virtual Run")

def fit_points(path):
    from fitparse import FitFile  # only needed for .fit files
    pts = []
    for m in FitFile(path).get_messages("record"):
        v = m.get_values()
        la, lo, t = v.get("position_lat"), v.get("position_long"), v.get("timestamp")
        if la is None or lo is None or t is None:
            continue
        k = 180 / 2 ** 31  # FIT stores positions in "semicircles"
        pts.append((la * k, lo * k, t.strftime("%Y-%m-%dT%H:%M:%SZ")))
    return pts

def points(path):
    if path.lower().endswith(".fit"):
        return fit_points(path)
    root = ET.parse(path).getroot()
    pts = []
    for p in root.iterfind(".//g:trkpt", NS):
        pts.append((float(p.get("lat")), float(p.get("lon")), p.findtext("g:time", namespaces=NS)))
    return pts

def metres(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * 6371000 * math.asin(math.sqrt(h))

def trim(pts):
    dist = [0.0]
    for a, b in zip(pts, pts[1:]):
        dist.append(dist[-1] + metres(a, b))
    total = dist[-1]
    if total < 3 * TRIM_M:
        return []
    return [p for p, d in zip(pts, dist) if TRIM_M <= d <= total - TRIM_M]

def simplify(xy, tol):
    # Douglas-Peucker
    if len(xy) < 3:
        return xy
    keep = [False] * len(xy); keep[0] = keep[-1] = True
    stack = [(0, len(xy) - 1)]
    while stack:
        s, e = stack.pop()
        (x1, y1), (x2, y2) = xy[s], xy[e]
        dx, dy = x2 - x1, y2 - y1
        n = math.hypot(dx, dy) or 1e-9
        best, idx = 0, None
        for i in range(s + 1, e):
            d = abs(dy * xy[i][0] - dx * xy[i][1] + x2 * y1 - y2 * x1) / n
            if d > best:
                best, idx = d, i
        if idx is not None and best > tol:
            keep[idx] = True
            stack += [(s, idx), (idx, e)]
    return [p for p, k in zip(xy, keep) if k]

def shape(pts):
    lat0 = sum(p[0] for p in pts) / len(pts)
    k = math.cos(math.radians(lat0))
    xy = [(p[1] * k, -p[0]) for p in pts]
    minx, maxx = min(x for x, _ in xy), max(x for x, _ in xy)
    miny, maxy = min(y for _, y in xy), max(y for _, y in xy)
    span = max(maxx - minx, maxy - miny) or 1e-9
    ox, oy = (span - (maxx - minx)) / 2, (span - (maxy - miny)) / 2
    xy = [((x - minx + ox) / span * 100, (y - miny + oy) / span * 100) for x, y in xy]
    xy = simplify(xy, 0.35)
    return "M" + " L".join("%.1f %.1f" % p for p in xy)

def main():
    rows = list(csv.reader(open(sys.argv[1], newline="", encoding="utf-8")))
    h = rows[0]
    iid, idate, itype = h.index("Activity ID"), h.index("Activity Date"), h.index("Activity Type")
    runs = []
    for r in rows[1:]:
        if r[itype] in RUN_TYPES:
            st = datetime.strptime(r[idate], "%b %d, %Y, %I:%M:%S %p").replace(tzinfo=timezone.utc)
            runs.append((st, r[iid]))
    out, done, seen = [], 0, set()
    for f in sys.argv[3:]:
        pts = points(f)
        if not pts or not pts[0][2]:
            continue
        st = datetime.strptime(pts[0][2], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=timezone.utc)
        match = [rid for t, rid in runs if abs((t - st).total_seconds()) < 180]
        if not match or match[0] in seen:
            continue  # a ride, walk or lift (not a run), or a file already done
        seen.add(match[0])
        kept = trim(pts)
        if len(kept) < 10:
            continue
        out.append("UPDATE runs SET route = '%s' WHERE id = '%s';" % (shape(kept), match[0]))
        done += 1
    open(sys.argv[2], "w").write("\n".join(out) + "\n")
    print("routes:", done)

main()
