"""Mobilier de rue en volume (lampadaires, feux, panneaux stop) et ouvrages (parapets et piles de ponts)."""
import sys, pickle
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from commun import *
from paquet import ecrire
from voirie_osm import Voirie, objets
import numpy as np, shapely
from shapely.geometry import LineString, Polygon, Point
from shapely.ops import unary_union, linemerge
from shapely.strtree import STRtree
E = json.load(open(os.path.join(BRUT, '_rues.json')))['rues']; O, _ = objets(); V = Voirie(E); TC, X0, Y0 = 400, -3400, -3000
def polys(g): return [Polygon(p[0]).buffer(0) for p in g[1] if len(p[0]) > 3] if g and g[0] == 'A' else []
BAT = STRtree([q for b in couche('bat') for q in polys(b['geom'])]); M, det = [], []   # M : x, y, angle, type ; det : details au sol pour les tuiles
bout = {}
for i, r in enumerate(E):
    if r['vF'] or r['vB']:
        for p in (r['P'][0], r['P'][-1]): bout.setdefault((round(p[0], 1), round(p[1], 1)), []).append(i)
def vers_carrefour(q): # cap de la rue en allant vers le carrefour le plus proche
    e, s, _, t, _, L = q; P = E[e]['P']; a, b = (len(bout.get((round(p[0], 1), round(p[1], 1)), [])) >= 3 for p in (P[0], P[-1]))
    if E[e]['su'] and not (E[e]['vF'] and E[e]['vB']): return t if E[e]['vF'] else t + math.pi
    return t if (b and (not a or L - s < s)) or (not a and not b) else t + math.pi
for x, y, _ in O['l']: # lampadaire tourne vers la rue
    q = V.proche(x, y, 16); a = math.atan2(q[4][1] - y, q[4][0] - x) if q else 0; M.append((x, y, a, 0))
vus = []
for x, y, _ in O['f']:
    q = V.proche(x, y, 7)
    if not q: continue
    t = vers_carrefour(q); w = E[q[0]]['larg'] / 2 + 1.0; X, Y = (x, y) if abs(q[2]) > 2.5 else (q[4][0] + math.sin(t) * w, q[4][1] - math.cos(t) * w)
    if any(math.hypot(X - u, Y - v) < 4 for u, v in vus): continue
    vus.append((X, Y)); M.append((X, Y, t, 1)); det.append((X, Y, 'feu', 0, 0))
nf = len(vus)
for x, y, _ in O['s']:
    q = V.proche(x, y, 7)
    if q: t = vers_carrefour(q); w = E[q[0]]['larg'] / 2; M.append((q[4][0] + math.sin(t) * (w + .9), q[4][1] - math.cos(t) * (w + .9), t, 2)); det.append((*q[4], 'stop', t, E[q[0]]))
for x, y, _ in O['g']:
    q = V.proche(x, y, 7)
    if q: det.append((*q[4], 'cedez', vers_carrefour(q), E[q[0]]))
for x, y, t in O['c']:
    if t.startswith('unmarked') or '|no|' in t: continue
    q = V.proche(x, y, 5)
    if q and E[q[0]]['k'] != 'auto': det.append((*q[4], 'zebra', q[3], E[q[0]]))
for x, y, t in O['r']:
    if t in ('chicane', 'choker', 'island'): continue
    q = V.proche(x, y, 5)
    if q: det.append((*q[4], 'dos', q[3], E[q[0]]))
D = []
for x, y, k, t, r in det:
    w = round(max(3, min(14, r['larg']))) if r else 0; su = 1 if r and r['su'] else 0
    if k == 'zebra' and any(d[2] == k and abs(d[0] - x) < 2.5 and abs(d[1] - y) < 2.5 for d in D[-60:]): continue
    D.append((x, y, k, round(90 - math.degrees(t)) % 360, w, su))
pickle.dump(D, open(os.path.join(BRUT, '_details.pkl'), 'wb')); import collections; print('details au sol', collections.Counter(d[2] for d in D), '| feux', nf)
# ---- Ponts : tablier, parapets, piles
eau = unary_union([q for e in couche('eau') for q in polys(e['geom'])]); P = [r for r in E if r['niv'] >= 1 and r['k'] not in ('esc',) and r['L'] > 4]; B = []; G = [LineString(r['P']) for r in P]
demi = [r['larg'] / 2 + (1.9 if r['k'] in ('prim', 'sec', 'ter', 'loc', 'auto', 'bret') else .5) for r in P]; dalle = [g.buffer(w, cap_style='flat', join_style='mitre') for g, w in zip(G, demi)]; tablier = unary_union([d.buffer(.3) for d in dalle]).buffer(-.3); tablier = [t for t in getattr(tablier, 'geoms', [tablier]) if t.area > 12]
pb = {(round(p[0], 1), round(p[1], 1)) for r in P for p in (r['P'][0], r['P'][-1])}; autres = [(LineString(r['P']), r['larg'] / 2 + 2.6) for r in E if r['niv'] < 1 and any((round(p[0], 1), round(p[1], 1)) in pb for p in (r['P'][0], r['P'][-1]))]
ouvert = unary_union([g.buffer(w, cap_style='round') for g, w in autres]) if autres else Polygon()
np_, npi = 0, 0
for t in tablier:
    b = t.simplify(.15).exterior.difference(ouvert); b = linemerge(b) if b.geom_type == 'MultiLineString' else b
    for l in getattr(b, 'geoms', [b]):
        if l.is_empty or l.length < 3: continue
        c = list(l.coords)
        for u, v in zip(c, c[1:]):
            L = math.dist(u, v)
            if L < .4: continue
            n = max(1, round(L / 40))
            for k in range(n): f = (k + .5) / n; B.append((u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f, 0, 1.0, L / n / 2 + .15, .22, math.atan2(v[1] - u[1], v[0] - u[0]), 0)); np_ += 1
for g, w, r in zip(G, demi, P):
    h = g.intersection(eau)
    if h.is_empty or h.length < 24 or r['larg'] < 4: continue
    n = max(1, round(h.length / 26)); h = max(getattr(h, 'geoms', [h]), key=lambda x: x.length)
    for k in range(1, n + 1):
        q = h.interpolate(k / (n + 1), normalized=True); u, v = h.interpolate(max(0, k / (n + 1) - .02), normalized=True), h.interpolate(min(1, k / (n + 1) + .02), normalized=True); a = math.atan2(v.y - u.y, v.x - u.x); d = max((t for t in tablier if t.buffer(1).contains(q)), key=lambda t: t.area, default=None)
        if d is None: continue
        tr = LineString([(q.x - math.sin(a) * 60, q.y + math.cos(a) * 60), (q.x + math.sin(a) * 60, q.y - math.cos(a) * 60)]).intersection(d); tr = min(getattr(tr, 'geoms', [tr]), key=lambda s: s.distance(q))
        if tr.is_empty: continue
        for e in (tr.coords[0], tr.coords[-1]): s = math.copysign(1, (e[0] - q.x) * -math.sin(a) + (e[1] - q.y) * math.cos(a)); B.append((e[0] - math.sin(a) * s * 1.1, e[1] + math.cos(a) * s * 1.1, 0, .75, 1.7, 1.6, a, 1)); npi += 1
pickle.dump([list(t.simplify(.2).exterior.coords) for t in tablier], open(os.path.join(BRUT, '_tabliers.pkl'), 'wb'))
def ranger(A, x, y): c = ((np.c_[A[:, x], A[:, y]] - [X0, Y0]) // TC).astype(int); k = c[:, 1] * 64 + c[:, 0]; o = np.argsort(k, kind='stable'); cs, d = np.unique(k[o], return_index=True); return A[o], (np.c_[A[:, x], A[:, y]] - ([X0, Y0] + (c + .5) * TC))[o], [int(v) for v in cs], [int(v) for v in d] + [len(A)]
M = np.array([m for m in M if EMPRISE[0] < m[0] < EMPRISE[2] and EMPRISE[1] < m[1] < EMPRISE[3]]); M, r, cs, d = ranger(M, 0, 1); B = np.array(B); B, rb, cb, db = ranger(B, 0, 1); ang = lambda a: np.round((a % (2 * math.pi)) / (2 * math.pi) * 65535).astype(np.uint16)
ecrire(os.path.join(SORTIE, 'mobilier.bin'), dict(cote=TC, x0=X0, y0=Y0, carreaux=cs, debut=d, pcarreaux=cb, pdebut=db), dict(x=np.round(r[:, 0] * 50).astype(np.int16), y=np.round(r[:, 1] * 50).astype(np.int16), a=ang(M[:, 2]), px=np.round(rb[:, 0] * 50).astype(np.int16), py=np.round(rb[:, 1] * 50).astype(np.int16), ph=np.round(B[:, 3] * 100).astype(np.uint16), pl=np.round(B[:, 4] * 100).astype(np.uint16), pw=np.round(B[:, 5] * 100).astype(np.uint16), pa=ang(B[:, 6]), pt=B[:, 7].astype(np.uint8), t=M[:, 3].astype(np.uint8)))
print('lampadaires, feux, stops', np.bincount(M[:, 3].astype(int)), '| tabliers', len(tablier), 'parapets', np_, 'piles', npi)
