// Lecture des paquets binaires de donnees (voir outils/paquet.py).
const TYPES = { Int8: Int8Array, Uint8: Uint8Array, Int16: Int16Array, Uint16: Uint16Array, Int32: Int32Array, Uint32: Uint32Array, Float32: Float32Array };

export async function degzipper(octets) {
  if (octets[0] !== 0x1f || octets[1] !== 0x8b) return octets; // deja decompresse par le serveur
  const flux = new Blob([octets]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(flux).arrayBuffer());
}

export function lirePaquet(octets) {
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  if (vue.getUint32(0, false) !== 0x50415645) throw new Error('Paquet de donnees illisible');
  const n = vue.getUint32(4, true);
  const entete = JSON.parse(new TextDecoder().decode(octets.subarray(8, 8 + n)));
  const base = octets.byteOffset + 8 + n;
  const p = { ...entete };
  for (const [nom, type, debut, taille] of entete.tableaux) {
    const T = TYPES[type];
    p[nom] = (base + debut) % T.BYTES_PER_ELEMENT === 0
      ? new T(octets.buffer, base + debut, taille)
      : new T(octets.buffer.slice(base + debut, base + debut + taille * T.BYTES_PER_ELEMENT));
  }
  return p;
}
