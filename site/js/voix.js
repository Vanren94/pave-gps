// Annonces vocales, avec la synthese de l'appareil (aucun envoi sur Internet).
export class Voix {
  constructor() { this.active = true; this.s = globalThis.speechSynthesis; this.v = null; if (this.s) { const choisir = () => { const l = this.s.getVoices().filter((v) => /^fr/i.test(v.lang)); this.v = l.find((v) => /natural|online|premium|enhanced/i.test(v.name)) || l.find((v) => /fr[-_]FR/i.test(v.lang)) || l[0] || null; }; choisir(); this.s.addEventListener?.('voiceschanged', choisir); } this.dernier = ''; }
  get disponible() { return !!this.s; }
  dire(t) { this.dernier = t; if (!this.active || !this.s) return; try { this.s.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/\bD ?(\d)/g, 'départementale $1')); u.lang = 'fr-FR'; if (this.v) u.voice = this.v; u.rate = 1.04; this.s.speak(u); } catch { /* synthese indisponible */ } }
  taire() { try { this.s?.cancel(); } catch { /* rien */ } }
}
