"""Une seule ecriture par nom de rue : accents, majuscules apres les traits d'union, abreviations, fautes connues."""
import re, unicodedata, collections
sys_mots = {'de', 'du', 'des', 'la', 'le', 'les', 'et', 'à', 'au', 'aux', 'sur', 'sous', 'en', 'lès', 'ou', 'dit'}
FAUTES = {'jacques': 'Jacques', 'Jacuqes': 'Jacques', 'eugéne': 'Eugène', 'Eugéne': 'Eugène', 'Cial': 'commercial', '42é': '42e', 'Soeurs': 'Sœurs', 'Soeur': 'Sœur', 'Sacre-Coeur': 'Sacré-Cœur', 'Coeur': 'Cœur'}
ABREGES = {'Mal': 'Maréchal', 'Pdt': 'Président', 'Gal': 'Général', 'Dr': 'Docteur', 'Cdt': 'Commandant', 'Cne': 'Capitaine', 'Col': 'Colonel', 'Lt': 'Lieutenant', 'Sgt': 'Sergent', 'Pr': 'Professeur', 'Av': 'Avenue', 'Bd': 'Boulevard'}
DEBUT = {'Av': 'Avenue', 'R': 'Rue', 'Bd': 'Boulevard', 'Pl': 'Place', 'All': 'Allée', 'Imp': 'Impasse', 'Ch': 'Chemin', 'Sq': 'Square', 'Pass': 'Passage'}
ACCENTS = dict(l.split(':') for l in '''Creteil:Créteil Chennevieres:Chennevières Glaisieres:Glaisières Grevin:Grévin Regional:Régional Etang:Étang Etangs:Étangs Etoile:Étoile Ecluse:Écluse Eglise:Église Egalite:Égalité Ecole:École Ecoles:Écoles Emile:Émile Edouard:Édouard Edmee:Edmée Eugene:Eugène Eugenie:Eugénie Leon:Léon Leonard:Léonard Andre:André Rene:René Helene:Hélène Theodore:Théodore Francois:François Francoise:Françoise Liberte:Liberté Republique:République Liberation:Libération Resistance:Résistance General:Général Marechal:Maréchal President:Président Elysees:Élysées Etats:États Epinette:Épinette Epinettes:Épinettes Epine:Épine Erables:Érables Erable:Érable Evasion:Évasion Prefecture:Préfecture Universite:Université Therese:Thérèse Genevieve:Geneviève Jerome:Jérôme Felix:Félix Cedres:Cèdres Cedre:Cèdre Chenes:Chênes Chene:Chêne Frenes:Frênes Hetres:Hêtres Peri:Péri Moliere:Molière Riviere:Rivière Lumiere:Lumière Freres:Frères Pere:Père Mere:Mère Theatre:Théâtre Chateau:Château Hopital:Hôpital Hotel:Hôtel Cote:Côte Residence:Résidence Allee:Allée Belvedere:Belvédère Meteore:Météore Pepiniere:Pépinière Clemenceau:Clemenceau Gaite:Gaité Verite:Vérité Fraternite:Fraternité Unite:Unité Societe:Société Amitie:Amitié Jose:José Noel:Noël Raphael:Raphaël Michel:Michel Joel:Joël Cesar:César Cezanne:Cézanne Mediathèque:Médiathèque Medicis:Médicis Prevert:Prévert Peguy:Péguy Berenger:Bérenger Beranger:Béranger Geranium:Géranium Seraphine:Séraphine Severine:Séverine Valery:Valéry Remy:Rémy Desire:Désiré Honore:Honoré Barnabe:Barnabé Barthelemy:Barthélemy Clement:Clément Gerard:Gérard Aime:Aimé Defense:Défense Pecheurs:Pêcheurs Pecheur:Pêcheur Tilleuls:Tilleuls Bles:Blés Ete:Été Foret:Forêt Marechaux:Maréchaux Ile:Île Iles:Îles Etienne:Étienne Etex:Étex Elisee:Élisée Elisée:Élisée Eloi:Éloi Exupery:Exupéry Erard:Érard Egalité:Égalité Etape:Étape Eglantiers:Églantiers Emouleuses:Émouleuses Emilie:Émilie Elisa:Élisa Elisabeth:Élisabeth Eboue:Éboué Eluard:Éluard Bruyere:Bruyère Bruyeres:Bruyères Guyere:Guyère Levriere:Lévrière Barbiere:Barbière Barrieres:Barrières Falguiere:Falguière Irene:Irène Poete:Poète Poetes:Poètes Goupiliere:Goupilière Lacharriere:Lacharrière Pinede:Pinède Fermee:Fermée'''.split())
AMBIGUS = {'marche', 'coteau', 'coteaux', 'cure', 'pre', 'pres', 'cote', 'peche', 'mure', 'mures', 'sale', 'interieur'}
nu = lambda s: unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode()
cle = lambda s: re.sub(r'[^a-z0-9]+', ' ', nu(s.replace('œ', 'oe').replace('Œ', 'Oe')).lower()).strip()
class Noms:
    def __init__(s, corpus):
        s.mots = {}; c = collections.defaultdict(collections.Counter)
        for n in corpus:
            for m in re.findall(r"[^\W\d_]+", n or ''): c[nu(m).lower()][m.lower()] += 1
        for k, v in c.items(): # le mot accentue l'emporte s'il existe et n'a pas de sens different
            a = [m for m in v if nu(m) != m]
            if a and len(k) > 4 and k not in AMBIGUS: b = max(a, key=lambda m: v[m]); s.mots[k] = b
        s.un = {}
    def propre(s, n):
        n = re.sub(r'\s+', ' ', (n or '').replace('’', "'").replace('`', "'")).strip()
        if not n: return n
        for a, b in FAUTES.items(): n = re.sub(r'(?<!\w)' + re.escape(a) + r'(?!\w)', b, n)
        out = []
        for i, m in enumerate(re.split(r"(\s+|-|')", n)):
            if not m or re.fullmatch(r"\s+|-|'", m): out.append(m); continue
            m = ABREGES.get(m, m) if i else DEBUT.get(m, m); m = ACCENTS.get(m, m); k = nu(m).lower()
            if nu(m) == m and k in s.mots: a = s.mots[k]; m = a[0].upper() + a[1:] if m[0].isupper() else a
            av = out[-1] if out else ''
            if av == '-' and m.islower() and m not in sys_mots and not re.fullmatch(r'\d.*', m) and not re.fullmatch('t|là', m): m = m[0].upper() + m[1:]
            out.append(m)
        n = ''.join(out); n = n[0].upper() + n[1:]; n = re.sub(r'\bJ Fitzgerald Kennedy', 'John Fitzgerald Kennedy', n); n = re.sub(r'^(Avenue|Rue|Square|Villa|Résidence|Place|Allée|Impasse|Boulevard) (la|le|les) (?=[A-ZÉÈÀÂÎ])', lambda q: q[1] + ' ' + q[2].capitalize() + ' ', n); return re.sub(r'^Rond-Point\b', 'Rond-point', n)
    def unique(s, noms): # pour une meme rue, une seule ecriture : la plus accentuee, puis la plus frequente
        c = collections.defaultdict(collections.Counter)
        for n in noms:
            if n: c[cle(n)][s.propre(n)] += 1
        s.un = {k: max(v, key=lambda n: (sum(ord(x) > 127 for x in n), v[n], -sum(x.isupper() for x in n))) for k, v in c.items()}; return s
    def __call__(s, n): p = s.propre(n); return s.un.get(cle(p), p) if p else p

# ---- Noms de lieux : sigles gardes, capitales criardes adoucies, accents et petits mots remis en ordre
SIGLES = set('EHPAD IFSI SEGPA GRETA CROUS URSSAF CPAM BRED MAAF MACIF MATMUT RATP SNCF CFAC AESM HSBC LTDF SAMI CICAS CCAS PAEJ IDFM ALFI SDBP BCBG MGEN UCPA ESTP UPEC HLM UGC APMR'.split())
TOUJOURS = {k.capitalize(): k for k in 'UGC APMR UPEC CPAM RATP SNCF HSBC EHPAD URSSAF UCPA HLM'.split()} # ecrits « Ugc » dans les sources
LIEUX = dict(l.split(':') for l in 'Privee:Privée Prive:Privé Cafe:Café Cafes:Cafés Delices:Délices Fenetres:Fenêtres Cine:Ciné Cite:Cité Video:Vidéo Louviere:Louvière Elementaire:Élémentaire Beaute:Beauté Creperie:Crêperie Epicerie:Épicerie Patisserie:Pâtisserie Cremerie:Crèmerie Electricite:Électricité Ecuries:Écuries Eveil:Éveil Marches:Marchés Medico:Médico'.split())
def lieu(n):
    n = max((n or '').split(';'), key=len) # plusieurs noms dans la source : le plus complet
    n = re.sub(r'\s+', ' ', (n or '').replace('’', "'").replace('`', "'")).strip()
    if not n: return n
    out = []
    for m in re.split(r"([^\w]+)", n):
        if len(m) > 3 and m.isupper() and m.isalpha() and m not in SIGLES: m = m.capitalize()
        out.append(TOUJOURS.get(m) or LIEUX.get(m, ACCENTS.get(m, m)))
    n = ''.join(out); n = re.sub(r'(?<=\w) (De|Du|Des|Et|Au|Aux|En|Sur|Pour|Hors|Par)(?= \w)', lambda q: q[0].lower(), n); n = re.sub(r'-(Sur|Des|Le|Les|De|Du)-', lambda q: q[0].lower(), n)
    n = re.sub(r'\b(Saint|Sainte)[- ]([a-zà-ÿ])', lambda q: q[1] + '-' + q[2].upper(), n); n = re.sub(r'\bSaint Maur\b', 'Saint-Maur', n); n = re.sub(r'\bdes[- ]Foss[eé]s\b', 'des-Fossés', n); n = re.sub(r'\b(Champigny|Chennevières|Bonneuil|Ormesson|Nogent) sur Marne\b', r'\1-sur-Marne', n); n = re.sub(r'\b(de|à) la Varenne\b', r'\1 La Varenne', n); return n[0].upper() + n[1:]
