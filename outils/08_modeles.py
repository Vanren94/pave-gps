"""Modeles en blocs (1 bloc = 1 m) : monuments, reperes, vehicules, drapeau d'arrivee.
Facade principale vers -y. Exportes en faces fusionnees, avec occlusion ambiante sur 4 niveaux."""
import sys
sys.path.insert(0, __file__.rsplit('/', 1)[0])
from paquet import ecrire
from commun import SORTIE
import os, numpy as np
hx = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
COUL = dict(NOIR='#5B554D', ANTH='#847D72', GRIS='#A19A8E', MOY='#AEA698', PIER='#C9C1B2', CLAI='#DFD8C9', CREM='#F2ECDE', BLAN='#FEFBF4', SABL='#D9C49C', SABF='#C4AE86', SABC='#EEE0C1', BOIS='#A38F72',
            FEUI='#C3C6AB', FEUF='#ABAF94', EAU='#D9E3E3', VITR='#77756E', ZINC='#B9BBB7', ARDO='#949695', EMAI='#1F55D6', EMAF='#173F9E', EMAC='#5C86EE', PNEU='#33312E', FEUX='#FFE9A8', ROUG='#D9705A', PEAU='#E7C9A4', VERT='#9DA886')
NOMS = list(COUL); PAL = [(0, 0, 0)] + [hx(COUL[n]) for n in NOMS]
globals().update({n: i + 1 for i, n in enumerate(NOMS)})
class M:
    def __init__(s, w, d, h): s.g = np.zeros((w, d, h), np.uint8)
    def b(s, x0, x1, y0, y1, z0, z1, c): s.g[max(x0, 0):max(x1, 0), max(y0, 0):max(y1, 0), max(z0, 0):max(z1, 0)] = c; return s
    def socle(s, c=CREM, bord=CLAI): w, d, _ = s.g.shape; return s.b(0, w, 0, d, 0, 1, bord).b(1, w - 1, 1, d - 1, 0, 1, c)
    def fen(s, x0, x1, y0, y1, zs, pas=3, dec=1, c=VITR, h=2, cotes='nsew'):
        for z in zs:
            for x in range(x0 + dec, x1 - 1, pas):
                if 's' in cotes: s.g[x, y0, z:z + h] = c
                if 'n' in cotes: s.g[x, y1 - 1, z:z + h] = c
            for y in range(y0 + dec, y1 - 1, pas):
                if 'w' in cotes: s.g[x0, y, z:z + h] = c
                if 'e' in cotes: s.g[x1 - 1, y, z:z + h] = c
    def pignon(s, x0, x1, y0, y1, z, c, mur, axe='x', dep=1):
        n = 0
        while True:
            a, b = (y0 - dep + n, y1 + dep - n) if axe == 'x' else (x0 - dep + n, x1 + dep - n)
            if b - a <= 0: break
            if axe == 'x': s.b(x0, x1, a + 1, b - 1, z + n, z + n + 1, mur); [s.b(x0 - dep, x1 + dep, e, e + 1, z + n, z + n + 1, c) for e in (a, b - 1)]
            else: s.b(a + 1, b - 1, y0, y1, z + n, z + n + 1, mur); [s.b(e, e + 1, y0 - dep, y1 + dep, z + n, z + n + 1, c) for e in (a, b - 1)]
            n += 1
        return z + n
    def croupe(s, x0, x1, y0, y1, z, c, n=99, haut=None):
        k = 0
        while x1 - x0 - 2 * k > 0 and y1 - y0 - 2 * k > 0 and k < n: s.b(x0 + k, x1 - k, y0 + k, y1 - k, z + k, z + k + 1, c); k += 1
        if haut and x1 - x0 - 2 * k > 0 and y1 - y0 - 2 * k > 0: s.b(x0 + k, x1 - k, y0 + k, y1 - k, z + k - 1, z + k, haut)
        return z + k
    def arbre(s, x, y, z=1, h=3, r=2, c=FEUI):
        s.b(x, x + 1, y, y + 1, z, z + h, BOIS); s.b(x - r, x + r + 1, y - r, y + r + 1, z + h, z + h + 2, c).b(x - r + 1, x + r, y - r + 1, y + r, z + h + 2, z + h + 4, c)
        for a in (x - r, x + r):
            for b in (y - r, y + r): s.g[a, b, z + h:z + h + 2] = 0
        return s
def mairie():
    m = M(46, 42, 44).socle(CREM, PIER)
    for x in range(3, 44, 4): m.b(x, x + 1, 1, 41, 0, 1, CLAI)
    ailes = [(3, 43, 6, 17), (3, 43, 30, 40), (3, 14, 6, 40), (32, 43, 6, 40)]
    for a in ailes: m.b(*a, 1, 2, PIER).b(*a, 2, 14, CREM)
    for a in ailes: m.fen(*a, (3, 7, 11), 3, 1, VITR, 2)
    for a in ailes: m.b(*a, 5, 6, CLAI).b(*a, 9, 10, CLAI)
    m.b(14, 32, 17, 30, 1, 44, 0).b(15, 31, 18, 29, 0, 1, CLAI).arbre(23, 23, 1, 3, 2)
    for a in ailes: x0, x1, y0, y1 = a; m.b(x0 - 1, x1 + 1, y0 - 1, y1 + 1, 14, 15, SABC)
    m.b(14, 32, 17, 30, 14, 15, 0)
    for a in ailes: x0, x1, y0, y1 = a; m.croupe(x0, x1, y0, y1, 15, ARDO, 4, ZINC)
    for x in (4, 34):
        for y in (6, 31): m.b(x, x + 8, y, y + 8, 15, 17, CREM).croupe(x - 1, x + 9, y - 1, y + 9, 17, NOIR, 4, ANTH)
    for x in range(14, 32, 5): m.b(x, x + 2, 5, 9, 15, 18, SABC).b(x, x + 2, 5, 6, 16, 17, VITR)
    m.b(16, 30, 3, 14, 1, 3, PIER).b(17, 29, 5, 14, 2, 18, BLAN); [m.b(17 - k, 29 + k, 3 - k, 4 - k, 1, 3 - k, CLAI) for k in range(2)]
    for x in (17, 20, 25, 28): m.b(x, x + 1, 3, 4, 3, 13, BLAN)
    m.b(20, 26, 5, 6, 3, 8, NOIR).b(16, 30, 2, 6, 13, 15, SABC); m.pignon(16, 30, 2, 6, 15, NOIR, BLAN, 'y', 0)
    m.b(18, 28, 7, 15, 18, 27, CREM).b(17, 29, 6, 16, 26, 27, SABC).b(17, 29, 6, 16, 18, 19, SABC)
    m.b(20, 26, 6, 7, 20, 25, BLAN).b(22, 24, 6, 7, 21, 24, NOIR).b(17, 18, 9, 13, 20, 25, BLAN).b(28, 29, 9, 13, 20, 25, BLAN)
    m.croupe(17, 29, 6, 16, 27, NOIR, 3); m.b(20, 26, 8, 14, 30, 34, CREM).b(21, 25, 7, 15, 31, 33, VITR).croupe(19, 27, 7, 15, 34, NOIR); m.b(22, 23, 10, 11, 37, 44, GRIS).b(23, 28, 10, 11, 40, 43, BLAN)
    for x in (7, 39): m.arbre(x, 2, 1, 2, 1)
    return m
def hotel():
    m = M(38, 26, 40).socle(CREM, PIER); m.b(3, 35, 8, 23, 1, 3, PIER).b(4, 34, 9, 22, 3, 14, CREM).b(4, 34, 9, 22, 8, 9, SABC).b(3, 35, 8, 23, 14, 15, SABC); m.fen(4, 34, 9, 22, (4, 10), 3)
    m.croupe(4, 34, 9, 22, 15, NOIR, 5, ANTH); [m.b(x, x + 2, 9, 12, 15, 18, SABC).b(x, x + 2, 9, 10, 16, 17, VITR) for x in range(7, 33, 6) if not 13 < x < 24]
    m.b(13, 25, 5, 12, 1, 3, PIER).b(14, 24, 7, 12, 3, 17, BLAN); [m.b(14 - k, 24 + k, 4 - k, 5 - k, 1, 3 - k, CLAI) for k in range(3)]; [m.b(x, x + 1, 5, 6, 3, 13, BLAN) for x in (13, 16, 21, 24)]
    m.b(12, 26, 4, 9, 13, 15, SABC); m.pignon(12, 26, 4, 9, 15, NOIR, BLAN, 'y', 0); m.b(17, 21, 7, 8, 3, 9, NOIR).b(15, 23, 10, 18, 17, 27, CREM).b(14, 24, 9, 19, 26, 28, SABC)
    for y in (10, 17): m.b(17, 21, y, y + 1, 20, 24, BLAN).b(18, 20, y, y + 1, 21, 23, NOIR)
    m.croupe(14, 24, 9, 19, 28, NOIR); m.b(18, 19, 13, 14, 33, 40, GRIS).b(19, 24, 13, 14, 36, 39, BLAN).arbre(4, 3, 1, 3, 2).arbre(33, 3, 1, 3, 2); return m
def gare():
    m = M(40, 15, 18).socle(CLAI, PIER); m.b(4, 36, 3, 11, 1, 9, CREM)
    for x in range(6, 35, 3): m.b(x, x + 2, 3, 4, 1, 7, VITR).b(x, x + 2, 10, 11, 1, 7, VITR)
    m.b(3, 37, 2, 12, 9, 11, SABL).b(15, 25, 2, 12, 11, 15, CREM).b(14, 26, 1, 13, 15, 16, SABL).b(18, 22, 2, 3, 12, 15, BLAN).b(19, 21, 1, 2, 12, 14, NOIR).b(4, 36, 3, 11, 10, 11, SABC)
    for x in range(2, 40, 7): m.b(x, x + 1, 13, 14, 1, 7, ANTH)
    m.b(0, 40, 11, 15, 7, 8, GRIS).b(1, 2, 1, 2, 1, 11, NOIR).b(0, 4, 1, 2, 11, 15, NOIR).b(1, 3, 1, 2, 12, 14, BLAN); return m
def eglise():
    m = M(22, 34, 44).socle(CREM, CLAI); m.b(6, 16, 9, 28, 1, 13, CREM).pignon(6, 16, 9, 28, 13, ARDO, CREM, 'y')
    for y in range(11, 27, 4): m.b(5, 17, y, y + 1, 1, 10, PIER)
    for y in range(13, 27, 4):
        for x in (6, 15): m.b(x, x + 1, y - 1, y + 1, 5, 10, VITR)
    m.b(3, 19, 19, 24, 1, 10, CREM).pignon(3, 19, 19, 24, 10, ARDO, CREM, 'x'); m.b(8, 14, 28, 31, 1, 10, CREM).croupe(8, 14, 28, 31, 10, ARDO)
    m.b(7, 15, 3, 11, 1, 25, BLAN).b(6, 16, 2, 12, 1, 3, PIER).b(6, 16, 2, 12, 13, 14, CLAI).b(6, 16, 2, 12, 24, 25, CLAI).b(9, 13, 3, 4, 1, 7, BOIS).b(10, 12, 3, 4, 7, 8, BOIS).b(9, 13, 3, 4, 9, 12, VITR)
    for x in (9, 12): m.b(x, x + 1, 3, 4, 17, 22, NOIR).b(x, x + 1, 10, 11, 17, 22, NOIR)
    for y in (5, 8):
        for x in (7, 14): m.b(x, x + 1, y, y + 1, 17, 22, NOIR)
    for k in range(4): m.b(7 + k, 15 - k, 3 + k, 11 - k, 25 + k * 3, 28 + k * 3, ANTH)
    m.b(10, 12, 6, 8, 36, 39, ANTH).b(11, 12, 7, 8, 39, 44, NOIR).b(10, 13, 7, 8, 41, 42, NOIR); return m
def lycee():
    m = M(36, 28, 22).socle(CREM, PIER); m.b(8, 28, 3, 17, 0, 1, CLAI).b(17, 19, 1, 17, 0, 1, BLAN); A = ((3, 33, 17, 25), (3, 11, 5, 18), (25, 33, 5, 18))
    for a in A: m.b(*a, 1, 13, SABC); m.fen(*a, (3, 7), 3); m.b(*a, 5, 6, CREM); m.b(*a, 11, 13, SABF)
    for a in A: m.croupe(a[0] - 1, a[1] + 1, a[2] - 1, a[3] + 1, 13, MOY, 4, PIER)
    m.b(15, 21, 15, 19, 1, 16, BLAN).b(16, 20, 15, 16, 1, 5, NOIR).b(17, 19, 15, 16, 8, 11, VITR).croupe(14, 22, 14, 20, 16, NOIR); [m.b(x, x + 1, 2, 3, 1, 3 if x % 2 else 2, ANTH) for x in range(11, 25) if not 15 < x < 20]; return m.arbre(13, 8, 1, 2, 1).arbre(23, 8, 1, 2, 1)
def ecole():
    m = M(20, 18, 17).socle(CREM, PIER); m.b(4, 17, 7, 15, 1, 7, SABC).pignon(4, 17, 7, 15, 7, SABF, SABC, 'x'); [m.b(x, x + 2, 7, 8, 3, 5, VITR) for x in (6, 9, 14)]
    m.b(11, 13, 7, 8, 1, 5, BOIS).b(4, 5, 10, 12, 3, 5, VITR).b(16, 17, 10, 12, 3, 5, VITR).b(10, 13, 9, 12, 11, 14, BLAN).b(11, 12, 9, 12, 12, 13, NOIR).b(9, 14, 8, 13, 14, 15, ANTH)
    [m.b(x, x + 1, 1, 2, 1, 3 if x % 2 else 2, BOIS) for x in range(1, 19) if not 10 < x < 13]; return m.b(5, 9, 3, 5, 0, 1, BLAN).arbre(16, 4, 1, 2, 1)
def culture():
    m = M(26, 22, 22).socle(CREM, PIER); m.b(3, 23, 3, 20, 1, 3, PIER).b(4, 22, 8, 19, 3, 15, MOY); m.fen(4, 22, 8, 19, (6,), 4, 2, SABC, 5); m.b(3, 23, 3, 20, 13, 15, SABC).b(4, 22, 4, 8, 3, 13, 0)
    [m.b(x, x + 2, 4, 6, 3, 13, BLAN) for x in range(4, 22, 3)]; m.b(10, 15, 8, 9, 3, 9, NOIR).pignon(3, 23, 3, 20, 15, ANTH, SABC, 'y', 0); [m.b(5, 21, 2 - k, 3 - k, 1, 3 - k, CLAI) for k in range(2)]; return m
def sport():
    m = M(32, 22, 16).socle(FEUF, PIER); m.b(2, 24, 2, 20, 0, 1, SABL).b(4, 22, 4, 18, 0, 1, FEUI); [m.b(*a, 0, 1, BLAN) for a in ((4, 22, 4, 5), (4, 22, 17, 18), (4, 5, 4, 18), (21, 22, 4, 18), (13, 14, 4, 18), (4, 7, 8, 14), (19, 22, 8, 14))]
    m.b(5, 7, 9, 13, 0, 1, FEUI).b(19, 21, 9, 13, 0, 1, FEUI); [m.b(25 + k, 30, 3, 19, 1 + k, 2 + k, PIER if k % 2 else MOY) for k in range(4)]; m.b(29, 30, 3, 19, 1, 10, ANTH).b(25, 31, 2, 20, 10, 11, GRIS)
    [m.b(x, x + 1, y, y + 1, 1, 14, ANTH).b(x - 1, x + 2, y, y + 1, 13, 15, BLAN) for x, y in ((1, 1), (1, 20))]; return m
def marche():
    m = M(26, 18, 16).socle(CREM, PIER); [m.b(x, x + 1, y, y + 1, 1, 8, ANTH) for x in range(3, 24, 5) for y in (5, 15)]; [m.b(x, x + 4, 8, 13, 1, 3, BOIS).b(x, x + 4, 8, 13, 3, 4, SABC) for x in range(4, 22, 6)]
    m.pignon(3, 24, 5, 16, 8, GRIS, CLAI, 'x'); [m.b(x, x + 1, 1, 5, 5, 6, BLAN if (x // 2) % 2 else ANTH) for x in range(3, 23)]; [m.b(x, x + 1, 1, 2, 1, 5, BOIS) for x in (3, 12, 22)]; return m.b(4, 22, 2, 4, 1, 3, SABL)
def hopital():
    m = M(30, 24, 26).socle(CREM, PIER); m.b(3, 27, 9, 21, 1, 14, BLAN); m.fen(3, 27, 9, 21, (3, 7, 11), 3); m.b(2, 28, 8, 22, 14, 15, CLAI).b(3, 27, 9, 21, 15, 16, PIER).b(4, 26, 10, 20, 15, 16, CLAI)
    m.b(10, 20, 5, 12, 1, 20, BLAN); m.fen(10, 20, 5, 12, (3, 7), 3); m.b(9, 21, 4, 13, 20, 21, CLAI); m.b(12, 14, 4, 5, 12, 19, ANTH).b(16, 18, 4, 5, 12, 19, ANTH).b(14, 16, 4, 5, 15, 17, ANTH).b(9, 21, 1, 5, 5, 6, MOY); [m.b(x, x + 1, 1, 2, 1, 5, GRIS) for x in (9, 20)]; return m
# --- petits modeles (1 bloc = 0,25 m)
def voiture():
    m = M(8, 17, 7); m.b(0, 8, 1, 16, 1, 4, BLAN).b(1, 7, 0, 17, 1, 3, BLAN).b(0, 8, 1, 16, 1, 2, CLAI).b(1, 7, 4, 13, 4, 6, NOIR).b(1, 7, 5, 12, 6, 7, BLAN).b(3, 5, 5, 12, 6, 7, EMAI).b(0, 8, 8, 9, 3, 4, CLAI)
    for y in (4, 8, 12): m.b(1, 2, y, y + 1, 4, 6, BLAN).b(6, 7, y, y + 1, 4, 6, BLAN)
    [m.b(x, x + 1, y, y + 3, 0, 2, PNEU) for x in (0, 7) for y in (2, 12)]; m.b(1, 3, 16, 17, 2, 3, FEUX).b(5, 7, 16, 17, 2, 3, FEUX).b(0, 2, 0, 2, 2, 4, ROUG).b(6, 8, 0, 2, 2, 4, ROUG).b(3, 5, 0, 1, 2, 3, EMAF).b(3, 5, 13, 16, 3, 4, EMAI); return m
def velo(): # cycliste vu de dos : maillot blanc, casque et cuissard noirs, roues noires ; il se detache du trajet bleu
    m = M(9, 13, 14); m.b(4, 5, 0, 5, 0, 5, PNEU).b(4, 5, 8, 13, 0, 5, PNEU).b(4, 5, 1, 4, 1, 4, CLAI).b(4, 5, 9, 12, 1, 4, CLAI).b(4, 5, 4, 9, 3, 5, PNEU).b(4, 5, 3, 4, 5, 7, PNEU).b(3, 6, 2, 5, 6, 7, PNEU).b(4, 5, 9, 10, 5, 8, PNEU).b(2, 7, 9, 10, 7, 8, PNEU)
    m.b(2, 4, 3, 6, 4, 7, PNEU).b(5, 7, 3, 6, 4, 7, PNEU).b(2, 4, 5, 6, 2, 4, PEAU).b(5, 7, 4, 5, 2, 4, PEAU).b(2, 7, 3, 6, 7, 11, BLAN).b(1, 2, 4, 9, 8, 10, BLAN).b(7, 8, 4, 9, 8, 10, BLAN).b(1, 2, 9, 10, 8, 9, PEAU).b(7, 8, 9, 10, 8, 9, PEAU).b(3, 6, 4, 7, 11, 13, PEAU).b(3, 6, 3, 7, 12, 14, PNEU); return m
def pieton(): # marcheur vu de dos : pull blanc, sac gris, pantalon noir, jambes ecartees
    m = M(8, 6, 15); m.b(1, 4, 2, 5, 0, 1, BOIS).b(4, 7, 1, 4, 0, 1, BOIS).b(1, 3, 2, 4, 1, 6, PNEU).b(5, 7, 2, 4, 1, 6, PNEU).b(1, 7, 2, 4, 5, 6, PNEU).b(1, 7, 1, 4, 6, 11, BLAN).b(0, 1, 2, 4, 6, 11, CLAI).b(7, 8, 2, 4, 6, 11, CLAI).b(0, 1, 2, 4, 5, 6, PEAU).b(7, 8, 2, 4, 5, 6, PEAU)
    m.b(2, 6, 0, 1, 7, 10, ANTH).b(2, 6, 1, 4, 11, 15, PEAU).b(2, 6, 1, 2, 11, 15, PNEU).b(2, 6, 1, 4, 14, 15, PNEU); return m
def drapeau():
    m = M(8, 3, 16); m.b(0, 3, 0, 3, 0, 1, EMAF).b(1, 2, 1, 2, 0, 16, EMAF); [m.b(2 + i, 3 + i, 1, 2, 10 + j, 11 + j, EMAI if (i // 1 + j) % 2 else BLAN) for i in range(6) for j in range(5)]; return m
MOD = dict(mairie=mairie(), hotel=hotel(), eglise=eglise(), gare=gare(), lycee=lycee(), ecole=ecole(), culture=culture(), sport=sport(), marche=marche(), hopital=hopital(), voiture=voiture(), velo=velo(), pieton=pieton(), drapeau=drapeau())
# --- maillage glouton par direction, couleur et niveau d'occlusion
def mailler(m):
    g = m.g; p = np.pad(g, 1); occ = p > 0; out = []
    for ax in range(3):
        for sg in (1, -1):
            if ax == 2 and sg < 0: continue
            n = [0, 0, 0]; n[ax] = sg; nb = np.roll(occ, tuple(-v for v in n), (0, 1, 2)); ao = np.zeros(p.shape, int); t = [i for i in range(3) if i != ax]
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    if a or b: s = [-v for v in n]; s[t[0]] -= a; s[t[1]] -= b; ao += np.roll(occ, tuple(s), (0, 1, 2))
            vis = (occ & ~nb)[1:-1, 1:-1, 1:-1]; niv = np.minimum(ao[1:-1, 1:-1, 1:-1] // 2, 3); cle = np.where(vis, g.astype(int) * 4 + niv, 0)
            for k in range(g.shape[ax]):
                F = np.take(cle, k, axis=ax).copy(); U, V = F.shape
                for u in range(U):
                    for v in range(V):
                        c = F[u, v]
                        if not c: continue
                        w = 1
                        while v + w < V and F[u, v + w] == c: w += 1
                        h = 1
                        while u + h < U and (F[u + h, v:v + w] == c).all(): h += 1
                        F[u:u + h, v:v + w] = 0; q = []
                        for du, dv in ((0, 0), (h, 0), (h, w), (0, w)): P = [0, 0, 0]; P[ax] = k + (1 if sg > 0 else 0); P[t[0]] = u + du; P[t[1]] = v + dv; q.append(P)
                        if (sg > 0) == (ax == 1): q = q[::-1]
                        out.append((q, ax * 2 + (0 if sg > 0 else 1), c // 4, c % 4))
    return out
pos, nor, col, ind, deb = [], [], [], [], [0]
for n, m in MOD.items():
    b = len(pos)
    for q, d, c, a in mailler(m):
        i = len(pos) - b; pos += q; nor += [d] * 4; col += [(*PAL[c], a)] * 4; ind += [i, i + 1, i + 2, i, i + 2, i + 3]
    deb.append(len(ind)); print(n, m.g.shape, (deb[-1] - deb[-2]) // 6, 'faces')
sommets = [0]; k = 0
for i, (n, m) in enumerate(MOD.items()): k += max(ind[deb[i]:deb[i + 1]]) + 1; sommets.append(k)
ecrire(os.path.join(SORTIE, 'modeles.bin'), dict(noms=list(MOD), dims=[list(m.g.shape) for m in MOD.values()], hauts=[int(m.g.any((0, 1)).nonzero()[0].max()) + 1 for m in MOD.values()], debut=deb, sommets=sommets), dict(pos=np.array(pos, np.uint8).reshape(-1), nor=np.array(nor, np.uint8), col=np.array(col, np.uint8).reshape(-1), ind=np.array(ind, np.uint16)))
