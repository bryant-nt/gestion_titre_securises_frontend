import { EtatTitreRemplace, NatureTitre } from '../models/api.models';

/** Types de documents scannés, avec libellé et icône. */
export const TYPES_DOCUMENT = [
  { code: 'ANCIEN_TITRE', libelle: 'Ancien titre foncier', icone: 'bi-journal-text' },
  { code: 'DECLARATION_PERTE', libelle: 'Déclaration de perte', icone: 'bi-exclamation-octagon' },
  { code: 'PV_BORNAGE', libelle: 'PV d\'arpentage et de bornage', icone: 'bi-bounding-box-circles' },
  { code: 'ATTESTATION', libelle: 'Attestation d\'appartenance', icone: 'bi-patch-check' },
  { code: 'CONTRAT', libelle: 'Contrat / acte notarié', icone: 'bi-file-earmark-text' },
  { code: 'PIECE_IDENTITE', libelle: 'Pièce d\'identité', icone: 'bi-person-vcard' },
  { code: 'QUITTANCE', libelle: 'Quittance', icone: 'bi-receipt' },
  { code: 'DUPLICATA_TITRE', libelle: 'Duplicata du titre (imprimé)', icone: 'bi-file-earmark-lock' },
  { code: 'FICHE_PARCELLAIRE', libelle: 'Fiche parcellaire', icone: 'bi-map' },
  { code: 'FICHE_PROPRIETE', libelle: 'Fiche de propriété', icone: 'bi-person-lines-fill' },
  { code: 'FICHE_FACTURIER', libelle: 'Fiche facturier', icone: 'bi-receipt-cutoff' },
  { code: 'AUTRE', libelle: 'Autre document', icone: 'bi-file-earmark' }
] as const;

/** Types lus dans la table type_document (remplis par TypesDocumentService après la connexion). */
let REGISTRE: { code: string; libelle: string; icone: string }[] = [];
export function enregistrerTypesDocument(l: { code: string; libelle: string; icone: string }[]): void { REGISTRE = l; }

export function libelleTypeDocument(code: string): string {
  return REGISTRE.find(t => t.code === code)?.libelle ?? TYPES_DOCUMENT.find(t => t.code === code)?.libelle ?? code;
}

export function iconeTypeDocument(code: string): string {
  return REGISTRE.find(t => t.code === code)?.icone ?? TYPES_DOCUMENT.find(t => t.code === code)?.icone ?? 'bi-file-earmark';
}

export interface PieceAttendue { libelle: string; types: string[]; obligatoire: boolean; }

/**
 * Pièces à scanner selon la situation du requérant (même règle que le serveur : PiecesDossier.java).
 * - Il a déjà un titre : l'ancien titre (ou la déclaration de perte s'il l'a perdu).
 * - Première délivrance : le PV de bornage et l'acte d'origine (attestation ou contrat).
 */
export function piecesAttendues(nature: NatureTitre | null | undefined, etat: EtatTitreRemplace | null | undefined): PieceAttendue[] {
  const l: PieceAttendue[] = [];
  if (nature === 'REMPLACEMENT') {
    if (etat === 'PERDU') l.push({ libelle: 'Déclaration de perte de l\'ancien titre', types: ['DECLARATION_PERTE'], obligatoire: true });
    else l.push({ libelle: 'Ancien titre foncier (scan)', types: ['ANCIEN_TITRE'], obligatoire: true });
  } else {
    l.push({ libelle: 'PV d\'arpentage et de bornage', types: ['PV_BORNAGE'], obligatoire: true });
    l.push({ libelle: 'Acte d\'origine (attestation ou contrat)', types: ['ATTESTATION', 'CONTRAT'], obligatoire: true });
  }
  l.push({ libelle: 'Pièce d\'identité du titulaire', types: ['PIECE_IDENTITE'], obligatoire: false });
  return l;
}

/** Type proposé par défaut pour le prochain document : la première pièce obligatoire manquante. */
export function prochainType(pieces: PieceAttendue[], presents: Set<string>): string {
  const manquante = pieces.find(p => !p.types.some(t => presents.has(t)));
  return manquante ? manquante.types[0] : 'AUTRE';
}

export const NATURES: { code: NatureTitre; libelle: string; description: string; icone: string }[] = [
  { code: 'REMPLACEMENT', libelle: 'Il a déjà un titre foncier', icone: 'bi-arrow-repeat',
    description: 'Remplacement de son ancien titre (non sécurisé) par un titre sécurisé. L\'ancien titre est annulé.' },
  { code: 'PREMIERE_DELIVRANCE', libelle: 'Première délivrance', icone: 'bi-stars',
    description: 'Le requérant n\'a jamais eu de titre : il reçoit directement un titre sécurisé.' }
];

export const ETATS_ANCIEN_TITRE: { code: EtatTitreRemplace; libelle: string }[] = [
  { code: 'REMIS', libelle: 'Remis à la Conservation' },
  { code: 'DETERIORE', libelle: 'Remis détérioré' },
  { code: 'PERDU', libelle: 'Déclaré perdu' }
];
