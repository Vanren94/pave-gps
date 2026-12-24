"""Batiments reels -> description compacte en blocs (emprises decoupees en rectangles), rangee par carreaux de 400 m."""
import sys, ctypes, collections
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from commun import *
from paquet import ecrire
import numpy as np, shapely
from shapely.geometry import Polygon, Point, MultiPolygon
from shapely.strtree import STRtree
from shapely.ops import unary_union
import json, re as regex
lib = ctypes.CDLL(os.path.join(ICI, 'bati.so'))
def polys(g):
    o = []
    if g and g[0] == 'A':
        for p in g[1]:
            if len(p[0]) < 4: continue
            q = Polygon(p[0], [h for h in p[1:] if len(h) > 3])
            if not q.is_valid: q = q.buffer(0)
            o += [q] if q.geom_type == 'Polygon' else list(getattr(q, 'geoms', []))
    return [q for q in o if q.geom_type == 'Polygon' and q.area > 5]
B = []
for b in couche('bat'):
    if b['etat_de_l_objet'] != 'En service': continue
    for q in polys(b['geom']): B.append((q, b))
arbre = STRtree([q for q, _ in B]); print(len(B), 'emprises')
aire = np.array([q.area for q, _ in B])

# ---- Monuments : ils remplacent les vrais batiments a leur emplacement exact ----
zai, eqt = couche('zai'), couche('eqt'); cloches = [(Point(c['geom'][1][0] if c['geom'][0] == 'P' else c['geom'][1][0][0]), c['hauteur']) for c in couche('cpon') if c['nature'] == 'Clocher']
def orient(q, module=None):
    """centre, cap du grand cote, dimensions du rectangle englobant"""
    r = np.array(q.minimum_rotated_rectangle.exterior.coords)[:4]; a, b = r[1] - r[0], r[2] - r[1]; la, lb = np.hypot(*a), np.hypot(*b)
    if la < lb: a, la, lb = b, lb, la
    return r.mean(0), math.atan2(a[1], a[0]), la, lb
mon, oter = [], set()
def retire(q, garde=.45):
    for i in arbre.query(q):
        if B[i][0].intersection(q).area > garde * B[i][0].area: oter.add(int(i))
RUES = json.load(open(os.path.join(ICI, 'brut', '_rues.json')))['rues']
from shapely.geometry import LineString
LR = [LineString(r['P']) for r in RUES if r['k'] in ('prim', 'sec', 'ter', 'loc')]; TR = STRtree(LR)
RAIL = [LineString(l) for r in couche('rail') if r['nature'] == 'Voie ferrée principale' for l in r['geom'][1] if len(l) > 1]; TF = STRtree(RAIL)
def dims_model(nom): return dict(mairie=(46, 42), hotel=(38, 26), eglise=(22, 34), gare=(40, 15))[nom]
for z in zai:
    if z['nature'] != 'Mairie' or 'Relais' in (z['toponyme'] or '') or 'Annexe' in (z['toponyme'] or ''): continue
    ii = sorted({int(i) for p in polys(z['geom']) for i in arbre.query(p) if B[i][0].intersection(p).area > .4 * B[i][0].area}, key=lambda i: -aire[i])
    if not ii: continue
    q = B[ii[0]][0]; c, t, la, lb = orient(q)
    if 'Saint-Maur-des' in z['toponyme']:
        # vraie implantation : carre de 50 x 44 m, facade au sud
        while t > math.pi / 4: t -= math.pi / 2
        while t <= -math.pi / 4: t += math.pi / 2
        mon.append(('mairie', c[0], c[1], t, 1.0, z['toponyme'], 1)); retire(q)
    else:
        n = LR[TR.nearest(Point(c))]; p = n.interpolate(n.project(Point(c))); v = (p.x - c[0], p.y - c[1])
        # facade (-y du modele) tournee vers la rue la plus proche
        best = max((t + k * math.pi / 2 for k in range(4)), key=lambda a: v[0] * math.sin(a) - v[1] * math.cos(a)); s = max(.75, min(1.5, max(la / 38, lb / 26) * .9))
        mon.append(('hotel', c[0], c[1], best, s, z['toponyme'], 1)); retire(q)
        for i in ii[1:]: retire(B[i][0])
for q, b in B:
    if b['nature'] in ('Eglise', 'Chapelle'):
        c, t, la, lb = orient(q); cl = sorted((q.distance(p), p.x, p.y) for p, _ in cloches); L = max(la, 12)
        a = t - math.pi / 2                       # axe long du modele = y ; clocher en -y
        if cl and cl[0][0] < 15:
            if (cl[0][1] - c[0]) * math.sin(a) - (cl[0][2] - c[1]) * math.cos(a) < 0: a += math.pi
        elif -math.cos(a) > 0: a += math.pi       # sans clocher connu : facade visible (sud)
        mon.append(('eglise', c[0], c[1], a, max(.55, min(1.5, L / 34)), None, 1 if b['nature'] == 'Eglise' else 2)); retire(q, .6)
for e in eqt:
    if e['nature'] != 'Gare voyageurs uniquement' or not e['geom']: continue
    g = e['geom']; ps = polys(g); c0 = ps[0].centroid if ps else Point(g[1][0] if g[0] == 'P' else g[1][0][0])
    ii = [int(i) for i in arbre.query(c0.buffer(70)) if 300 < aire[i] < 1300 and B[i][0].distance(c0) < 40 and B[i][1]['usage_1'] == 'Commercial et services']
    rl = RAIL[TF.nearest(c0)]; p = rl.interpolate(rl.project(c0)); d = 3; p2 = rl.interpolate(min(rl.length, rl.project(c0) + d)); p1 = rl.interpolate(max(0, rl.project(c0) - d)); cap = math.atan2(p2.y - p1.y, p2.x - p1.x)
    if ii:
        i = min(ii, key=lambda i: B[i][0].distance(c0)); q = B[i][0]; c, t, la, lb = orient(q)
    else: q = None; c, t, la = np.array([c0.x, c0.y]), cap, 40
    # quais du modele (+y) tournes vers les voies
    v = (p.x - c[0], p.y - c[1]); a = max((t, t + math.pi), key=lambda a: -v[0] * math.sin(a) + v[1] * math.cos(a)); s = max(.8, min(1.35, la / 40))
    if q is None: c = c - np.array([-math.sin(a), math.cos(a)]) * 9
    mon.append(('gare', c[0], c[1], a, s, e['toponyme'], 1))
    if q is not None: retire(q)
for m in mon: # on degage l'emprise du modele
    w, d = dims_model(m[0]); w, d = w * m[4] / 2, d * m[4] / 2; co, si = math.cos(m[3]), math.sin(m[3]); retire(Polygon([(m[1] + x * co - y * si, m[2] + x * si + y * co) for x, y in ((-w, -d), (w, -d), (w, d), (-w, d))]), .5)
print('monuments', collections.Counter(m[0] for m in mon), '| batiments remplaces', len(oter))
for m in mon: 
    if m[0] != 'eglise': print('  ', m[0], m[5], 'echelle %.2f' % m[4], 'cap %.0f' % math.degrees(m[3]))

# ---- Types, hauteurs, toits ----
ECOLE = [p for z in zai if z['categorie'] == 'Science et enseignement' for p in polys(z['geom'])]; TE = STRtree(ECOLE)
ban = couche('ban'); BP = np.array([b['geom'][1][0] for b in ban]); TB = STRtree(shapely.points(BP))
K = [i for i in range(len(B)) if i not in oter]
typ, hau, toi, por, acc = [], [], [], [], []
pi, bi = TB.query_nearest([B[i][0] for i in K], max_distance=16, all_matches=False)
proche = dict(zip(pi.tolist(), bi.tolist()))
for n, i in enumerate(K):
    q, b = B[i]; h = b['hauteur']; u = b['usage_1']; leg = b['construction_legere']; a = aire[i]; nat = b['nature']
    if h is None or h <= 0: h = 2.4 if leg or u == 'Annexe' else 5.5 if a < 300 else 6
    ec = any(ECOLE[j].contains(q.centroid) for j in TE.query(q.centroid)) and a > 60
    mat = (b['materiaux_de_la_toiture'] or '')[:1]; mat = int(mat) if mat.isdigit() else 0
    if leg or h < 2.7 or (a < 26 and h < 4): t = 0
    elif ec: t = 5
    elif u in ('Industriel', 'Agricole') or nat.startswith('Industriel') or nat == 'Serre': t = 3
    elif h <= 12 and a <= 360: t = 1
    else: t = 2
    typ.append(t); hau.append(min(255, max(4, round(h * 2)))); toi.append(mat)
def decouper(idx):
    po, ro, xy = [0], [0], []
    for i in idx:
        q = shapely.simplify(B[i][0], .25); q = q if q.geom_type == 'Polygon' and not q.is_empty else B[i][0]
        for r in [q.exterior, *[h for h in q.interiors if Polygon(h).area > 12]]: c = np.array(r.coords)[:, :2]; xy.append(c); ro.append(ro[-1] + len(c))
        po.append(len(ro) - 1)
    n = len(idx); xy = np.concatenate(xy).astype(np.float64); po, ro = np.array(po, np.int32), np.array(ro, np.int32)
    out, gr, rn, re = np.zeros((n, 6)), np.zeros((n, 2), np.int32), np.zeros(n, np.int32), np.zeros((n * 26, 4), np.uint8)
    p = lambda a, t: a.ctypes.data_as(ctypes.POINTER(t)); k = lib.decouper(n, p(po, ctypes.c_int), p(ro, ctypes.c_int), p(xy, ctypes.c_double), p(out, ctypes.c_double), p(gr, ctypes.c_int), p(rn, ctypes.c_int), p(re, ctypes.c_ubyte), 26)
    return out, gr, rn, re[:k]
out, gr, rn, re = decouper(K); rs = np.r_[0, np.cumsum(rn)]
print('rectangles', len(re), 'moyenne', round(len(re) / len(K), 2), '| types', collections.Counter(typ))
# porte : cote de l'emprise le plus proche de l'adresse
for n, i in enumerate(K):
    j = proche.get(n)
    if j is None or typ[n] == 0: por.append(255); continue
    x, y = BP[j] - out[n, :2]; c, s = math.cos(out[n, 2]), math.sin(out[n, 2]); u, v = (x * c + y * s) / max(1, out[n, 3] / 2), (-x * s + y * c) / max(1, out[n, 4] / 2)
    cote = (1 if u > 0 else 3) if abs(u) > abs(v) else (2 if v > 0 else 0); por.append(cote)
# ---- Rangement par carreaux ----
TC = 400; X0, Y0 = -3400, -3000
car = np.array([(int((out[n, 0] - X0) // TC), int((out[n, 1] - Y0) // TC)) for n in range(len(K))]); cle = car[:, 1] * 64 + car[:, 0]
o = np.lexsort((np.array(typ) == 0, cle)); cs, deb = np.unique(cle[o], return_index=True)
cxl = X0 + (car[:, 0] + .5) * TC; cyl = Y0 + (car[:, 1] + .5) * TC
q16 = lambda a, s=1: np.clip(np.round(np.asarray(a)[o] * s), -32767, 32767).astype(np.int16)
ordre = np.concatenate([np.arange(rs[n], rs[n + 1]) for n in o])
MOD = ['mairie', 'hotel', 'eglise', 'gare']
# ---- Reperes de la ville (lycees, culture, marches, stades, cliniques) : modeles affiches tant que les vrais batiments sont trop petits
SM = unary_union([q for c in couche('com') if c['code_insee'] == '94068' for q in polys(c['geom'])]); shapely.prepare(SM); REP = []
GENRE = {'Lycée': 'lycee', 'Théâtre': 'culture', 'Cinéma': 'culture', 'Musée': 'culture', 'Marché': 'marche', 'Stade': 'sport', 'Hôpital': 'hopital'}
fl = os.path.join(ICI, 'brut/_lieux.json')
if os.path.exists(fl):
    for l in sorted(json.load(open(fl))['lieux'], key=lambda l: l['rang']):
        g = GENRE.get(l['lib']); n = l['nom']
        if g and SM.contains(Point(l['x'], l['y'])) and not regex.search(r'Sep du|Thalgo|médico|accueil|jour', n) and all((l['x'] - r[1]) ** 2 + (l['y'] - r[2]) ** 2 > 90 ** 2 for r in REP): REP.append([g, l['x'], l['y'], n])
print(len(REP), 'reperes :', ', '.join(r[3] for r in REP))
ecrire(os.path.join(SORTIE, 'batiments.bin'), dict(cote=TC, x0=X0, y0=Y0, carreaux=[int(c) for c in cs], debut=[int(d) for d in deb] + [len(K)], modeles=MOD, monuments=[[MOD.index(m[0]), round(m[1], 1), round(m[2], 1), round(m[3], 4), round(m[4], 3), m[5] or '', m[6], int(SM.contains(Point(m[1], m[2])))] for m in mon], reperes=REP), dict(
    x=q16(out[:, 0] - cxl, 50), y=q16(out[:, 1] - cyl, 50), a=np.round((out[:, 2][o] + math.pi / 4) / (math.pi / 2) * 65535).clip(0, 65535).astype(np.uint16), w=np.round(out[:, 3][o] * 50).clip(1, 65535).astype(np.uint16), d=np.round(out[:, 4][o] * 50).clip(1, 65535).astype(np.uint16),
    nx=gr[:, 0][o].astype(np.uint8), ny=gr[:, 1][o].astype(np.uint8), h=np.array(hau)[o].astype(np.uint8), t=np.array(typ)[o].astype(np.uint8), m=np.array(toi)[o].astype(np.uint8), p=np.array(por)[o].astype(np.uint8), rn=rn[o].astype(np.uint8), r=re[ordre].reshape(-1)))
json.dump(dict(oter=sorted(oter)), open(os.path.join(ICI, 'brut', '_oter.json'), 'w'))
