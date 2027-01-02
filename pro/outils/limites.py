# Fabrique pro/limites.json : régions et parcs naturels d'Europe de l'Ouest, d'après Overture Maps (données OpenStreetMap, ODbL).
# Entrée : div.parquet (divisions/division_area, pays et régions) et park.parquet (base/land_use, parcs), extraits de la version 2026-12-16.0.
# python3 limites.py dossier_des_parquets limites.json    (pip install pyarrow shapely)
import sys, json, re, collections
import pyarrow.parquet as pq
from shapely import wkb, make_valid
from shapely.ops import unary_union
src, out = sys.argv[1:3]
PAYS = dict(FR='France', IT='Italie', ES='Espagne', CH='Suisse', MC='Monaco', AD='Andorre', DE='Allemagne', AT='Autriche', BE='Belgique', LU='Luxembourg', LI='Liechtenstein', SI='Slovénie', PT='Portugal', NL='Pays-Bas', SM='Saint-Marin', VA='Vatican')
SEUL = set('MC AD LU LI SI PT SM VA'.split())  # pas de régions utiles : le pays suffit
NOMS = {'Pays basque autonome': 'Pays basque', 'Communauté Valencienne': 'Communauté valencienne'}
nom = lambda r: dict(r['names'].get('common') or []).get('fr') or r['names']['primary']
def anneaux(g, tol, petit):
    g = make_valid(g).simplify(tol / 100000, preserve_topology=True); res = []
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon' or p.area < petit / 9000: continue  # km² vers degrés², environ
        for a in [p.exterior, *[i for i in p.interiors if (lambda q: q.area)(type(p)(i)) > petit / 9000]]:
            x0 = y0 = 0; d = []
            for lon, lat in a.coords[:-1]:
                x, y = round(lat * 1e4), round(lon * 1e4); d += [x - x0, y - y0]; x0, y0 = x, y
            res.append(d)
    return res
zones = []
for r in pq.read_table(src + '/div.parquet').to_pylist():
    c, n = r['country'], nom(r)
    if (r['subtype'] == 'country') != (c in SEUL) or n in ('Ceuta', 'Melilla', 'Plazas de Soberanía', 'Îles Canaries'): continue
    zones.append([PAYS[c] if c in SEUL else NOMS.get(n, n), c, 'pays' if c in SEUL else 'région', anneaux(wkb.loads(r['geometry']), 80, 1 if c not in ('MC', 'VA') else 0)])
parcs = collections.defaultdict(list)
for r in pq.read_table(src + '/park.parquet').to_pylist():
    n = re.sub(r'\s*\(.*?\)|\s*[-–] Parco .*| - Kernzone.*', '', nom(r)).strip()
    if re.search(r'marin\b|Kernzone|LSG|Wattenmeer|Vadehavet|Talassemtane|Gouraya|Khénifra', n): continue
    parcs[n].append(make_valid(wkb.loads(r['geometry'])))
for n, g in sorted(parcs.items()):
    a = anneaux(unary_union(g), 120, 2)
    if a: zones.append([n, '', 'parc', a])
json.dump(dict(source='© OpenStreetMap, Overture Maps 2026-12-16.0, ODbL', pays=PAYS, zones=zones), open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(zones), 'zones', sum(len(a) // 2 for z in zones for a in z[3]), 'points')
