#!/usr/bin/env python3
"""
Builds packages/api/src/lib/places/places.json: airports with an IATA code and
scheduled flights, their cities and countries, for the flight and hotel search
boxes (type "JED", "Jeddah" or "جدة").

Source: OurAirports (https://ourairports.com/data/), public domain.
  curl -sSO https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv
  curl -sSO https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/countries.csv
  python3 tools/build-places.py airports.csv countries.csv
"""
import csv, json, sys, os

airports_csv, countries_csv = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(__file__), "..", "packages", "api", "src", "lib", "places", "places.json")

# City names our users expect, where the source names the airport's town.
CITY_OVERRIDES = {"MED": "Madinah", "ISB": "Islamabad", "TIF": "Taif", "DMM": "Dammam", "HBE": "Alexandria", "SZB": "Kuala Lumpur", "KUL": "Kuala Lumpur", "SAW": "Istanbul", "MCT": "Muscat", "CGP": "Chittagong", "GIZ": "Jazan", "KWI": "Kuwait", "SPX": "Giza"}
# Other names people type for a city (searched, not shown).
ALIASES = {"MED": ["Medina", "Al Madinah", "Madina"], "JED": ["Jedda", "Jiddah", "Makkah", "Mecca", "مكة", "مكه"], "DAC": ["Dacca"], "CGP": ["Chattogram"], "CCU": ["Calcutta"], "BOM": ["Bombay"], "MAA": ["Madras"], "CGK": ["Djakarta"], "IST": ["Constantinople"], "CAI": ["Misr"]}
# Arabic names for the cities pilgrims and agencies use most (by airport code).
ARABIC = {
  "JED": "جدة", "MED": "المدينة المنورة", "RUH": "الرياض", "DMM": "الدمام", "TIF": "الطائف", "AHB": "أبها", "TUU": "تبوك", "GIZ": "جازان", "ELQ": "القصيم", "YNB": "ينبع", "HOF": "الأحساء", "TUI": "طريف", "AJF": "الجوف", "HAS": "حائل", "ABT": "الباحة", "EAM": "نجران", "ULH": "العلا", "NUM": "نيوم",
  "DXB": "دبي", "AUH": "أبوظبي", "SHJ": "الشارقة", "DOH": "الدوحة", "BAH": "البحرين", "KWI": "الكويت", "MCT": "مسقط", "AMM": "عمّان", "BEY": "بيروت", "CAI": "القاهرة", "HBE": "الإسكندرية", "BGW": "بغداد", "KRT": "الخرطوم", "CMN": "الدار البيضاء", "TUN": "تونس", "ALG": "الجزائر", "IST": "إسطنبول", "SAW": "إسطنبول",
  "KHI": "كراتشي", "LHE": "لاهور", "ISB": "إسلام آباد", "PEW": "بيشاور", "MUX": "ملتان", "SKT": "سيالكوت", "DAC": "دكا", "CGP": "شيتاغونغ", "DEL": "دلهي", "BOM": "مومباي", "HYD": "حيدر آباد", "CCJ": "كاليكوت", "COK": "كوتشي",
  "CGK": "جاكرتا", "SUB": "سورابايا", "KUL": "كوالالمبور", "SIN": "سنغافورة", "LHR": "لندن", "LGW": "لندن", "MAN": "مانشستر", "CDG": "باريس", "JFK": "نيويورك",
}
# IATA metropolitan city codes: one code for all of a city's airports.
METRO = {
  "LON": ("London", "GB", ["LHR", "LGW", "STN", "LTN", "LCY", "SEN"]), "NYC": ("New York", "US", ["JFK", "EWR", "LGA"]), "PAR": ("Paris", "FR", ["CDG", "ORY"]),
  "IST": None, "MIL": ("Milan", "IT", ["MXP", "LIN", "BGY"]), "ROM": ("Rome", "IT", ["FCO", "CIA"]), "STO": ("Stockholm", "SE", ["ARN", "BMA"]),
  "TYO": ("Tokyo", "JP", ["HND", "NRT"]), "OSA": ("Osaka", "JP", ["KIX", "ITM"]), "SEL": ("Seoul", "KR", ["ICN", "GMP"]), "BJS": ("Beijing", "CN", ["PEK", "PKX"]),
  "SHA": ("Shanghai", "CN", ["PVG", "SHA"]), "MOW": ("Moscow", "RU", ["SVO", "DME", "VKO"]), "CHI": ("Chicago", "US", ["ORD", "MDW"]), "WAS": ("Washington", "US", ["IAD", "DCA", "BWI"]),
  "YTO": ("Toronto", "CA", ["YYZ", "YTZ"]), "JKT": ("Jakarta", "ID", ["CGK", "HLP"]), "BKK": None, "DXB": None,
}
METRO = {k: v for k, v in METRO.items() if v}

import re
def clean_city(raw):
    """'Paris (Roissy-en-France, Val-d'Oise)' -> ('Paris', ['Roissy-en-France', ...]);
    'Manchester, Greater Manchester' -> 'Manchester'; 'Muscat/Seeb' -> 'Muscat'."""
    extra = [x.strip() for x in re.findall(r"\(([^)]*)\)", raw) for x in x.split(",")]
    base = re.sub(r"\s*\([^)]*\)", "", raw).strip()
    parts = [x.strip() for x in re.split(r"[,/]", base) if x.strip()]
    return (parts[0] if parts else raw), extra + parts[1:]

countries = {r["code"]: r["name"] for r in csv.DictReader(open(countries_csv, encoding="utf-8"))}
rank = {"large_airport": 3, "medium_airport": 2, "small_airport": 1}
airports = []
for r in csv.DictReader(open(airports_csv, encoding="utf-8")):
    code = r["iata_code"].strip().upper()
    if not code or len(code) != 3 or r["scheduled_service"] != "yes" or r["type"] not in rank:
        continue
    city, extra = clean_city(r["municipality"] or r["name"])
    city = CITY_OVERRIDES.get(code) or city
    aliases = [a for a in dict.fromkeys(ALIASES.get(code, []) + extra) if a and a != city]
    airports.append([code, r["name"], city, r["iso_country"], round(float(r["latitude_deg"]), 4), round(float(r["longitude_deg"]), 4), rank[r["type"]], aliases])
airports.sort(key=lambda a: (-a[6], a[0]))
codes = {a[0] for a in airports}
metros = [[code, name, country, [c for c in members if c in codes]] for code, (name, country, members) in METRO.items()]
used = {a[3] for a in airports}
out = {
  "source": "OurAirports (ourairports.com), public domain",
  "countries": {k: v for k, v in countries.items() if k in used},
  "airports": airports,
  "metros": metros,
  "arabic": ARABIC,
}
json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(f"{len(airports)} airports, {len(metros)} city codes, {len(out['countries'])} countries -> {os.path.relpath(OUT)} ({os.path.getsize(OUT)//1024} KB)")
