/**
 * Écriture automatique en toutes lettres (même algorithme que le serveur) :
 * l'utilisateur choisit une date, le texte en lettres s'affiche sans saisie.
 */
const UNITES = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze',
  'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'];
const DIZAINES = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre',
  'novembre', 'décembre'];

function moinsDeCent(n: number, finale: boolean): string {
  if (n < 20) return UNITES[n];
  const d = Math.floor(n / 10), u = n % 10;
  if (d === 7 || d === 9) {
    if (d === 7 && u === 1) return 'soixante et onze';
    return (d === 7 ? 'soixante' : 'quatre-vingt') + '-' + UNITES[10 + u];
  }
  if (d === 8) return u === 0 ? (finale ? 'quatre-vingts' : 'quatre-vingt') : 'quatre-vingt-' + UNITES[u];
  if (u === 0) return DIZAINES[d];
  if (u === 1) return DIZAINES[d] + ' et un';
  return DIZAINES[d] + '-' + UNITES[u];
}

function convertir(n: number, finale: boolean): string {
  if (n >= 1_000_000) {
    const q = Math.floor(n / 1_000_000), r = n % 1_000_000;
    const s = convertir(q, false) + (q > 1 ? ' millions' : ' million');
    return r === 0 ? s : s + ' ' + convertir(r, finale);
  }
  if (n >= 1000) {
    const q = Math.floor(n / 1000), r = n % 1000;
    const s = q === 1 ? 'mille' : convertir(q, false) + ' mille';
    return r === 0 ? s : s + ' ' + convertir(r, finale);
  }
  if (n >= 100) {
    const q = Math.floor(n / 100), r = n % 100;
    const s = q === 1 ? 'cent' : UNITES[q] + ' cent';
    if (r === 0) return q > 1 && finale ? s + 's' : s;
    return s + ' ' + convertir(r, finale);
  }
  return moinsDeCent(n, finale);
}

export function nombreEnLettres(n: number): string {
  if (n === 0) return 'zéro';
  if (n < 0) return 'moins ' + nombreEnLettres(-n);
  return convertir(Math.floor(n), true);
}

function parse(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}

export function jourMoisEnLettres(iso: string | null | undefined): string {
  const d = parse(iso);
  if (!d) return '';
  return (d.getDate() === 1 ? 'premier' : nombreEnLettres(d.getDate())) + ' ' + MOIS[d.getMonth()];
}

export function dateEnLettres(iso: string | null | undefined): string {
  const d = parse(iso);
  return d ? jourMoisEnLettres(iso) + ' ' + nombreEnLettres(d.getFullYear()) : '';
}

export function anneeApresDeuxMille(iso: string | null | undefined): string {
  const d = parse(iso);
  if (!d) return '';
  const y = d.getFullYear();
  return y > 2000 && y < 3000 ? nombreEnLettres(y - 2000) : nombreEnLettres(y);
}

export function superficieEnLettres(m2: number | null | undefined): string {
  const t = Math.round(m2 ?? 0);
  const ha = Math.floor(t / 10000), a = Math.floor((t % 10000) / 100), ca = t % 100;
  const parts: string[] = [];
  if (ha > 0) parts.push(nombreEnLettres(ha) + (ha > 1 ? ' hectares' : ' hectare'));
  if (a > 0) parts.push(nombreEnLettres(a) + (a > 1 ? ' ares' : ' are'));
  if (ca > 0) parts.push(nombreEnLettres(ca) + (ca > 1 ? ' centiares' : ' centiare'));
  return parts.length ? parts.join(', ') : 'zéro centiare';
}

export function superficieEnChiffres(m2: number | null | undefined): string {
  const t = Math.round(m2 ?? 0);
  const ha = Math.floor(t / 10000), a = Math.floor((t % 10000) / 100), ca = t % 100;
  const parts: string[] = [];
  if (ha > 0) parts.push(ha + 'ha');
  if (a > 0 || ha > 0) parts.push(String(a).padStart(2, '0') + 'a');
  if (ca > 0) parts.push(String(ca).padStart(2, '0') + 'ca');
  return parts.length ? parts.join(' ') : '00ca';
}
