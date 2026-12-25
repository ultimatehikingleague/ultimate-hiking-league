"""Offline GeoNames reconciliation for approved calendar batches. No network or database access."""
import argparse
import csv
import json
import re
import zipfile
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo


def key(name):
    return re.sub("[ .’'‐–-]", "", name.lower())


def load(path, field):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        if path.suffix.lower() == ".csv":
            return list(csv.DictReader(stream))
        data = json.load(stream)
        return data[field] if isinstance(data, dict) else data


def matches(archive, wanted):
    # Retain only the names requested for this country. Homonyms stay unresolved.
    found = {}
    country = archive.stem
    with zipfile.ZipFile(archive) as z, z.open(country + ".txt") as rows:
        for line in rows:
            a = line.decode().split("\t")
            if a[8] != country or a[6] != "P" or a[7] in ("PPLQ", "PPLH", "PPLW", "PPLS"):
                continue
            for k in {key(a[1]), key(a[2])} & wanted:
                lat, lon, gid = float(a[4]), float(a[5]), int(a[0])
                if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                    raise ValueError(gid)
                found[k] = None if k in found else (lat, lon, gid)
    return found


def text(s):
    return f"convert_from(decode('{s.encode().hex()}','hex'),'UTF8')"


def prepare(events, places, directory, today):
    exact = set()
    known = defaultdict(set)
    for p in places:
        code, city = p["country_code"], p["city"]
        exact.add((code, city))
        known[code, key(city)].add((float(p["latitude"]), float(p["longitude"])))

    pending = defaultdict(dict)
    report = []
    for e in events:
        code, city = e.get("country_code") or e.get("country"), e.get("city")
        day = date.fromisoformat(e["event_date"])
        if day < today:
            continue
        if not code or not re.fullmatch("[A-Z]{2}", code) or not city or not city.strip():
            report.append((code, city, "check-input"))
            continue
        if (code, city) in exact:
            report.append((code, city, "existing"))
            continue
        k = key(city)
        if len(k) < 3 or len(known[code, k]) > 1:
            report.append((code, city, "review"))
        elif known[code, k]:
            report.append((code, city, "reuse-by-trigger"))
        else:
            pending[code].setdefault(city, set()).add((day.isoformat(), e["title"]))

    sql = ["begin;"]
    for code, cities in pending.items():
        archive = directory / (code + ".zip")
        hits = matches(archive, {key(c) for c in cities}) if archive.is_file() else {}
        for city, refs in cities.items():
            hit = hits.get(key(city))
            if not hit:
                report.append((code, city, "review"))
                continue
            lat, lon, gid = hit
            report.append((code, city, f"GeoNames {gid}"))
            names = ", ".join(f"(date '{d}', {text(t)})" for d, t in sorted(refs))
            # Do not materialize rejected candidates, stale coordinates or duplicate places.
            sql.append(f"""insert into public.event_places(country_code,city,latitude,longitude,source)
select '{code}', {text(city)}, {lat}, {lon}, 'GeoNames {gid} CC BY 4.0'
where exists (
  select from public.events_master e
  where e.country_code='{code}' and e.city={text(city)}
    and (e.event_date,e.title) in ({names})
    and e.event_date >= (now() at time zone 'Europe/Berlin')::date
)
and not exists (
  select from public.event_places p where p.country_code='{code}'
    and uhl_geo.place_key(p.city)=uhl_geo.place_key({text(city)})
)
on conflict (country_code,city) do nothing;""")
    sql.append("commit;")
    return "\n".join(sql) + "\n", report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("candidates", "places", "geonames", "output"):
        parser.add_argument(arg, type=Path)
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    for path in (args.geonames, args.output):
        if root in path.resolve().parents or path.resolve() == root:
            parser.error("Keep the gazetteer and generated files outside the repository")
    if not args.geonames.is_dir():
        parser.error("Missing local GeoNames directory")
    sql, rows = prepare(load(args.candidates, "candidates"), load(args.places, "places"),
                        args.geonames, datetime.now(ZoneInfo("Europe/Berlin")).date())
    args.output.mkdir(parents=True, exist_ok=False)
    (args.output / "places.sql").write_text(sql, encoding="ascii")
    (args.output / "review.json").write_text(json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf8")
