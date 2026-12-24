"""Arbres : semis regulier dans les bois, haies et parcs reels (IGN), hors batiments et chaussees."""
import sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from commun import *
from paquet import ecrire
import numpy as np, shapely
from shapely.geometry import Polygon, LineString
from shapely.strtree import STRtree
def polys(g):
    o = []
    if g and g[0] == 'A':
        for p in g[1]:
            if len(p[0]) > 3:
                q = Polygon(p[0], [h for h in p[1:] if len(h) > 3]); q = q if q.is_valid else q.buffer(0)
                o += [q] if q.geom_type == 'Polygon' else list(getattr(q, 'geoms', []))
    return [q for q in o if q.geom_type == 'Polygon' and q.area > 4]
rng = np.random.default_rng(7)
V = [(q, v['nature']) for v in couche('veg') for q in polys(v['geom'])]
Z = [(q, 'Parc') for z in couche('zai') if z['nature_detaillee'] in ('Parc', 'Square') for q in polys(z['geom']) if q.area > 200]
C = [(q, 'Cimetiere') for z in couche('cim') for q in polys(z['geom'])]
print('surface boisee (ha)', round(sum(q.area for q, _ in V) / 1e4), '| parcs', len(Z))
bat = [q for b in couche('bat') for q in polys(b['geom'])]; TB = STRtree(bat)
rues = json.load(open(os.path.join(ICI, 'brut', '_rues.json')))['rues']; ru = [LineString(r['P']) for r in rues if r['k'] not in ('pied', 'cyc', 'esc')]; lr = np.array([r['larg'] / 2 for r in rues if r['k'] not in ('pied', 'cyc', 'esc')]); TR = STRtree(ru)
rail = [LineString(l) for r in couche('rail') if r['position_par_rapport_au_sol'] in ('0', 0, None) for l in r['geom'][1] if len(l) > 1]; TF = STRtree(rail)
eau = [q for e in couche('eau') for q in polys(e['geom'])]; TE = STRtree(eau)
P, S = [], []
def semer(q, pas, t0, t1, proba=1):
    a, b, c, d = q.bounds; nx, ny = max(1, math.ceil((c - a) / pas)), max(1, math.ceil((d - b) / pas))
    gx, gy = np.meshgrid(a + (np.arange(nx) + .5) * pas, b + (np.arange(ny) + .5) * pas); p = np.c_[gx.ravel(), gy.ravel()] + rng.uniform(-.33, .33, (nx * ny, 2)) * pas
    p = p[shapely.contains_xy(q, p[:, 0], p[:, 1])]
    if len(p) == 0: p = np.array([[q.representative_point().x, q.representative_point().y]])
    if proba < 1: p = p[rng.random(len(p)) < proba]
    P.append(p); S.append(rng.uniform(t0, t1, len(p)))
for q, n in V:
    if n == 'Haie': semer(q, 5.0, 1.6, 2.6)
    elif n == 'Bois': semer(q, 9.0, 2.6, 4.4)
    else: semer(q, 12.5, 3.6, 5.6)
for q, n in Z: semer(q, 17, 2.8, 4.4, .75)
for q, n in C: semer(q, 24, 2.0, 3.0, .6)
P = np.concatenate(P); S = np.concatenate(S); print('semis brut', len(P))
# arbres isoles et rangees d'arbres releves dans OpenStreetMap : ils passent avant le semis
from voirie_osm import objets
O, RG = objets(); vrai, tv = [], []
def taille(h, c=''):
    try: return max(1.6, min(4.6, float(c) / 2 if c else float(h) * .27))
    except ValueError: return None
for x, y, t in O['t']: h, c, _ = t.split('|'); vrai.append((x, y)); tv.append(taille(h, c) or rng.uniform(2.0, 3.0))
for h, l in RG:
    g = LineString(l) if len(l) > 1 else None
    if g is None or g.length < 4: continue
    n = max(1, round(g.length / 8))
    for k in range(n + 1): q = g.interpolate(k * g.length / n); vrai.append((q.x, q.y)); tv.append((taille(h) or 2.5) * rng.uniform(.9, 1.1))
vrai = np.array(vrai); tv = np.array(tv); print('arbres releves', len(vrai))
pt = shapely.points(P); ok = np.ones(len(P), bool)
i, j = TB.query(pt, predicate='dwithin', distance=np.minimum(S * .45, 1.4)); ok[i] = False
i, j = TR.query(pt, predicate='dwithin', distance=6.0); d = shapely.distance(pt[i], np.array(ru)[j]); ok[i[d < lr[j] + .4]] = False
i, j = TF.query(pt, predicate='dwithin', distance=3.2); ok[i] = False
i, j = TE.query(pt, predicate='within'); ok[i] = False
P, S = P[ok], S[ok]
a, _ = STRtree(shapely.points(vrai)).query(shapely.points(P), predicate='dwithin', distance=4.5); g = np.ones(len(P), bool); g[a] = False; P, S = P[g], S[g]
d = np.array([TB.query(p, predicate='within').size == 0 for p in shapely.points(vrai)]); P, S = np.r_[vrai[d], P], np.r_[tv[d], S]
E0 = EMPRISE; m = (P[:, 0] - 2 > E0[0]) & (P[:, 0] + 2 < E0[2]) & (P[:, 1] - 2 > E0[1]) & (P[:, 1] + 2 < E0[3]); P, S = P[m], S[m]  # rien au-dela du bord de la carte
# doublons (couches superposees)
from scipy.spatial import cKDTree
t = cKDTree(P); sup = np.zeros(len(P), bool)
for a, b in t.query_pairs(2.4):
    if not sup[a] and not sup[b]: sup[b if S[a] >= S[b] else a] = True
P, S = P[~sup], S[~sup]; print('arbres', len(P))
TC, X0, Y0 = 400, -3400, -3000
car = ((P - [X0, Y0]) // TC).astype(int); cle = car[:, 1] * 64 + car[:, 0]; o = np.argsort(cle, kind='stable'); cs, deb = np.unique(cle[o], return_index=True); ctr = np.array([X0, Y0]) + (car + .5) * TC
rel = np.round((P - ctr)[o] * 10).astype(np.int16)
# arbres de rue (couronne au-dessus de la chaussee ou du trottoir) : bit 7 de la taille ; l'application les fait plus petits de loin pour laisser voir la rue
i, j = TR.query(shapely.points(P), predicate='dwithin', distance=14.0); d = shapely.distance(shapely.points(P)[i], np.array(ru)[j]); rue = np.zeros(len(P), bool); rue[i[d < lr[j] + 5.0]] = True; print('arbres de rue', int(rue.sum()))
ecrire(os.path.join(SORTIE, 'arbres.bin'), dict(cote=TC, x0=X0, y0=Y0, carreaux=[int(c) for c in cs], debut=[int(d) for d in deb] + [len(P)]), dict(x=rel[:, 0], y=rel[:, 1], s=(np.round(S[o] * 20).astype(np.uint8) & 127) | (rue[o].astype(np.uint8) << 7)))
np.save(os.path.join(ICI, 'brut', '_arbres.npy'), np.c_[P, S])
