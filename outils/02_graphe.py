"""Graphe de calcul d'itineraire (noeuds, aretes orientees, interdictions de tourner)."""
import sys, json, collections
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from commun import *
from paquet import ecrire
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
J = json.load(open(os.path.join(ICI, 'brut', '_rues.json'))); E = J['rues']
dm = lambda p: (round(p[0] * 10), round(p[1] * 10))
nid, N = {}, []
def noeud(p):
    k = dm(p)
    if k not in nid: nid[k] = len(N); N.append(k)
    return nid[k]
a = np.array([noeud(r['P'][0]) for r in E]); b = np.array([noeud(r['P'][-1]) for r in E])
KL = ['prim', 'sec', 'ter', 'loc', 'priv', 'pied', 'cyc', 'esc', 'auto', 'bret']
noms = sorted({r['nom'] for r in E if r['nom']}); ni = {n: i + 1 for i, n in enumerate(noms)}
refs = sorted({r['ref'] for r in E if r['ref']}); ri = {n: i + 1 for i, n in enumerate(refs)}
def comp(F, B):
    F, B = np.array(F), np.array(B); i = np.r_[a[F], b[B]]; j = np.r_[b[F], a[B]]
    n, l = connected_components(coo_matrix((np.ones(len(i)), (i, j)), shape=(len(N), len(N))), directed=True, connection='strong')
    g = np.bincount(l).argmax(); return (l[a] == g) & (l[b] == g), (l == g).sum()
cv, n1 = comp([r['vF'] and not r['restr'] for r in E], [r['vB'] and not r['restr'] for r in E])
cb, n2 = comp([r['bF'] for r in E], [r['bB'] for r in E]); cp, n3 = comp([r['pied'] for r in E], [r['pied'] for r in E])
print('noeuds', len(N), 'aretes', len(E), '| reseau connexe voiture', n1, 'velo', n2, 'pied', n3)
# ---- Zone a faibles emissions du Grand Paris, d'apres l'arrete AP/2024/415 (annexes 2 et 3). Joinville, Nogent, Saint-Maurice et Paris y sont en entier ;
# Creteil, Maisons-Alfort et Champigny seulement a l'interieur de l'A86. Les autoroutes, leurs bretelles et un troncon de Joinville n'en font pas partie.
ENTIERES, PARTIELLES = {'94042', '94052', '94069', '75112'}, {'94028', '94046', '94017'}
A86 = np.array(sorted((round(p[1]), p[0]) for r in E if r['ref'] == 'A86' or (r['ref'] == 'A4' and min(q[0] for q in r['P']) > -2970) for p in r['P']))
def zfe(r):
    if r['k'] in ('auto', 'bret') or (r['com'] == '94042' and r['nom'] == 'Avenue Pierre Mendès-France'): return 0
    x, y = r['P'][len(r['P']) // 2]; return int(r['com'] in ENTIERES or (r['com'] in PARTIELLES and A86[0, 0] < y < A86[-1, 0] and x < np.interp(y, A86[:, 0], A86[:, 1])))
Z = [zfe(r) for r in E]; print('rues dans la ZFE', sum(Z), collections.Counter(r['com'] for r, z in zip(E, Z) if z))
fl = np.array([r['vF'] | r['vB'] << 1 | r['bF'] << 2 | r['bB'] << 3 | r['pied'] << 4 | r['restr'] << 5 | r['prestr'] << 6 | r['rp'] << 7 | r['deux'] << 8 | r['cyc'] << 9 | int(cv[i]) << 11 | int(cb[i]) << 12 | int(cp[i]) << 13 | Z[i] << 14 for i, r in enumerate(E)], np.uint16)
gd, go = [], [0]
for r in E:
    P = [dm(p) for p in r['P']]
    for p, q in zip(P, P[1:]): gd += [q[0] - p[0], q[1] - p[1]]
    go.append(len(gd) // 2)
gd = np.array(gd); assert abs(gd).max() < 32000
# ---- Limitations de vitesse, feux et stops (OpenStreetMap)
from voirie_osm import Voirie, objets, limitations
vl = limitations(E); O, _ = objets(); V = Voirie(E); deg = np.bincount(np.r_[[a[i] for i, r in enumerate(E) if r['vF'] or r['vB']], [b[i] for i, r in enumerate(E) if r['vF'] or r['vB']]].astype(int), minlength=len(N))
feux, stops = set(), set()
for k, dmax in (('f', 32), ('s', 24)):
    for x, y, _ in O[k]:
        q = V.proche(x, y)
        if not q: continue
        e, s, _, _, _, L = q; fin = min(((s, a[e], 1), (L - s, b[e], 0)))  # carrefour le plus proche le long de la rue
        if fin[0] > dmax or deg[fin[1]] < 3: continue
        if k == 'f': feux.add(int(fin[1]))
        else: stops.add(2 * e + fin[2])
print('limitations', sum(v > 0 for v in vl), 'sur', sum(r['vF'] or r['vB'] for r in E), '| carrefours a feux', len(feux), '| stops', len(stops))
ecrire(os.path.join(SORTIE, 'graphe.bin'), dict(noms=noms, refs=refs, classes=KL, unite='dm'), dict(
    nx=np.array([n[0] for n in N], np.int32), ny=np.array([n[1] for n in N], np.int32), ea=a.astype(np.uint16), eb=b.astype(np.uint16), go=np.array(go, np.uint32),
    gx=gd[0::2].astype(np.int16), gy=gd[1::2].astype(np.int16), nom=np.array([ni.get(r['nom'], 0) for r in E], np.uint16), ref=np.array([ri.get(r['ref'], 0) for r in E], np.uint8),
    k=np.array([KL.index(r['k']) for r in E], np.uint8), fl=fl, v=np.array([min(130, r['v']) for r in E], np.uint8), larg=np.array([min(255, round(r['larg'] * 10)) for r in E], np.uint8),
    vl=np.array(vl, np.uint8), feux=np.array(sorted(feux), np.uint16), stops=np.array(sorted(stops), np.uint16), voies=np.array([min(8, r['voies']) for r in E], np.uint8), nta=np.array([x[0] for x in J['nt']], np.uint16), ntb=np.array([x[1] for x in J['nt']], np.uint16)))
