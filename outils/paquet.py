"""Format de paquet binaire : 'PAVE' | u32 longueur | entete JSON | tableaux types alignes sur 8 octets, le tout gzippe."""
import json, struct, gzip, os
import numpy as np
T = {'int8': 'Int8', 'uint8': 'Uint8', 'int16': 'Int16', 'uint16': 'Uint16', 'int32': 'Int32', 'uint32': 'Uint32', 'float32': 'Float32'}
def ecrire(chemin, entete, tableaux):
    desc, corps, o = [], [], 0
    for n, a in tableaux.items():
        a = np.ascontiguousarray(a); b = a.tobytes(); desc.append([n, T[a.dtype.name], o, int(a.size)]); corps.append(b); o += len(b)
        p = -o % 8; corps.append(b'\0' * p); o += p
    h = json.dumps(dict(entete, tableaux=desc), ensure_ascii=False, separators=(',', ':')).encode(); h += b' ' * (-(8 + len(h)) % 8)
    raw = b'PAVE' + struct.pack('<I', len(h)) + h + b''.join(corps); z = gzip.compress(raw, 9, mtime=0)
    os.makedirs(os.path.dirname(chemin), exist_ok=True); open(chemin, 'wb').write(z)
    print(f'{os.path.basename(chemin)} : {len(raw)/1e6:.2f} Mo -> {len(z)/1e6:.2f} Mo'); return len(z)
def lire(chemin):
    b = gzip.decompress(open(chemin, 'rb').read()); n = struct.unpack('<I', b[4:8])[0]; h = json.loads(b[8:8 + n]); I = {v: k for k, v in T.items()}
    return h, {nom: np.frombuffer(b, I[t], taille, 8 + n + o).copy() for nom, t, o, taille in h['tableaux']}
