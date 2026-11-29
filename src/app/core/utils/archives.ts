import { TypeElementArchive, VocationMagasin } from '../models/api.models';

/** Duplicata et fiches que l'archiviste range à part, avec leur règle de rangement. */
export const ELEMENTS_A_PART: { code: TypeElementArchive; libelle: string; pluriel: string; icone: string; vocation: VocationMagasin; tri: string }[] = [
  { code: 'DUPLICATA', libelle: 'Duplicata du titre', pluriel: 'Duplicatas', icone: 'bi-file-earmark-lock', vocation: 'DUPLICATAS', tri: 'par ordre alphabétique des noms' },
  { code: 'FICHE_PARCELLAIRE', libelle: 'Fiche parcellaire', pluriel: 'Fiches parcellaires', icone: 'bi-map', vocation: 'FICHES_PARCELLAIRES', tri: 'par division' },
  { code: 'FICHE_PROPRIETE', libelle: 'Fiche de propriété', pluriel: 'Fiches de propriété', icone: 'bi-person-lines-fill', vocation: 'FICHES_PROPRIETE', tri: 'par ordre alphabétique des noms' },
  { code: 'FICHE_FACTURIER', libelle: 'Fiche facturier', pluriel: 'Fiches facturier', icone: 'bi-receipt-cutoff', vocation: 'FICHES_FACTURIER', tri: 'par ordre alphabétique des noms' }
];

export const VOCATIONS: { code: VocationMagasin; libelle: string; icone: string }[] = [
  { code: 'DOSSIERS', libelle: 'Dossiers des titres', icone: 'bi-folder2' },
  { code: 'DUPLICATAS', libelle: 'Duplicatas', icone: 'bi-file-earmark-lock' },
  { code: 'FICHES_PARCELLAIRES', libelle: 'Fiches parcellaires', icone: 'bi-map' },
  { code: 'FICHES_PROPRIETE', libelle: 'Fiches de propriété', icone: 'bi-person-lines-fill' },
  { code: 'FICHES_FACTURIER', libelle: 'Fiches facturier', icone: 'bi-receipt-cutoff' },
  { code: 'MIXTE', libelle: 'Mixte', icone: 'bi-collection' }
];

export function element(code: string) { return ELEMENTS_A_PART.find(e => e.code === code); }
export function vocation(code: string) { return VOCATIONS.find(v => v.code === code); }

/** « 1-2-E03-N2-C04 » → « C04 » (anciens codes « A-E01-N1-B01 » → « B01 »). */
export function codeCourt(code: string): string { const m = code.match(/[CB]\d+$/i); return m ? m[0] : code; }
