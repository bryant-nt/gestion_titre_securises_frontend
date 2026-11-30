// =====================================================================
//  Modèles échangés avec l'API SITFS
// =====================================================================

export interface Page<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface MessageResponse { message: string; }

export interface ApiError {
  status: number;
  message: string;
  champs?: Record<string, string>;
}

// ---- Authentification
export interface Profil {
  id: number;
  username: string;
  nom: string;
  prenom: string;
  nomComplet: string;
  email: string;
  fonction: string;
  role: string;
  roleLibelle: string;
  permissions: string[];
  doitChangerMdp: boolean;
  derniereConnexion: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  utilisateur: Profil;
}

// ---- Titres
export type StatutTitre = 'BROUILLON' | 'SOUMIS' | 'VERIFIE' | 'VALIDE' | 'IMPRIME' | 'REJETE';
export type Civilite = 'MONSIEUR' | 'MADAME' | 'MADEMOISELLE' | 'PERSONNE_MORALE';
export type Remplissage = 'HACHURE' | 'POINTILLE' | 'CROIX' | 'VIDE';

export interface Proprietaire {
  id?: number;
  civilite: Civilite;
  nom: string;
  prenom?: string;
  nomPere?: string;
  nomMere?: string;
  typePiece?: string;
  numeroPiece?: string;
  lieuDelivrancePiece?: string;
}

export interface Borne {
  id?: number;
  numero: string;
  x: number | null;
  y: number | null;
  typeBorne?: string;
  longueurDeclaree?: number | null;
  angleDeclareGrades?: number | null;
  voisin?: string;
}

export interface Construction {
  id?: number;
  libelle?: string;
  remplissage: Remplissage;
  points: number[][];
}

export interface TitreActions {
  modifier: boolean;
  supprimer: boolean;
  soumettre: boolean;
  verifier: boolean;
  valider: boolean;
  rejeter: boolean;
  imprimer: boolean;
  demanderReimpression: boolean;
  reimpressionAutorisee: boolean;
  demandeEnAttente: boolean;
  raisonImpressionBloquee: string | null;
  // DUPLICATA (papier simple, archives) : imprimé séparément
  imprimerDuplicata: boolean;
  duplicataImprime: boolean;
  demanderReimpressionDuplicata: boolean;
  reimpressionDuplicataAutorisee: boolean;
  demandeDuplicataEnAttente: boolean;
  raisonDuplicataBloque: string | null;
}

export type Exemplaire = 'ORIGINAL' | 'DUPLICATA';

export type NatureTitre = 'REMPLACEMENT' | 'PREMIERE_DELIVRANCE';
export type EtatTitreRemplace = 'REMIS' | 'DETERIORE' | 'PERDU';

export interface TitreRequest {
  typeTitre: 'ORIGINAL' | 'DUPLICATA';
  /** REMPLACEMENT : le requérant a déjà un titre (non sécurisé) ; PREMIERE_DELIVRANCE : premier titre */
  nature: NatureTitre;
  remplaceNumero?: string | null;
  remplaceVolume?: string | null;
  remplaceFolio?: string | null;
  remplaceDate?: string | null;
  remplaceEtat?: EtatTitreRemplace | null;
  communeId: number | null;
  zone?: string;
  localite: string;
  volume: string;
  folio: string;
  numeroCadastral?: string;
  typeActe: string;
  acteDate?: string | null;
  acteAutorite?: string;
  ancienTitreVolume?: string;
  ancienTitreFolio?: string;
  notaireLieu?: string;
  dateReception?: string | null;
  ordreGeneral?: string;
  ordreSpecial?: string;
  texteActeLibre?: string;
  usageParcelle: string;
  contiguNord?: string;
  contiguEst?: string;
  contiguSud?: string;
  contiguOuest?: string;
  texteContiguite?: string;
  descriptionConstructions?: string;
  numeroPv: string;
  datePv: string | null;
  geometre?: string;
  superficieOfficielleM2?: number | null;
  echelleCroquis?: number | null;
  afficherLongueurs: boolean;
  afficherNumerosBornes: boolean;
  croquisImage: boolean;
  croquisImageNom: string | null;
  lieuDelivrance: string;
  dateDelivrance: string | null;
  conservateurNom?: string;
  inclureAnnotation: boolean;
  quittanceNumero?: string;
  quittanceDate?: string | null;
  annotationsSupplementaires?: string;
  observations?: string;
  proprietaires: Proprietaire[];
  bornes: Borne[];
  constructions: Construction[];
  version?: number | null;
}

export interface Titre extends TitreRequest {
  id: number;
  numeroDossier: string;
  natureLibelle: string;
  remplaceEtatLibelle: string | null;
  modele: string;
  statut: StatutTitre;
  statutLibelle: string;
  communeNom: string;
  provinceNom: string;
  superficieCalculeeM2: number;
  superficieRetenueM2: number;
  superficieLettres: string;
  superficieChiffres: string;
  dateDelivranceLettres: string;
  motifRejet: string;
  soumisPar: string; soumisLe: string;
  verifiePar: string; verifieLe: string;
  validePar: string; valideLe: string;
  imprime: boolean;
  nombreImpressions: number;
  derniereImpressionLe: string;
  creeLe: string; creePar: string;
  modifieLe: string; modifiePar: string;
  actions: TitreActions;
}

export interface TitreListItem {
  id: number;
  numeroDossier: string;
  proprietaire: string;
  communeNom: string;
  localite: string;
  volume: string;
  folio: string;
  numeroCadastral: string;
  numeroPv: string;
  statut: StatutTitre;
  statutLibelle: string;
  superficieM2: number;
  creePar: string;
  creeLe: string;
  imprime: boolean;
  nombreImpressions: number;
  nature: NatureTitre;
  natureLibelle: string;
  ordreGeneral: string | null;
  ordreSpecial: string | null;
}

export interface Cote {
  de: string; a: string; longueur: number; longueurDeclaree: number | null; ecart: number | null;
  alerte: boolean; gisementGrades: number; voisin: string;
}

export interface SommetCalcule { numero: string; x: number; y: number; angleGrades: number; angleDeclare: number | null; }

export interface CroquisApercu {
  svg: string;
  superficieM2: number;
  superficieLettres: string;
  superficieChiffres: string;
  perimetreM: number;
  echelle: number;
  cotes: Cote[];
  sommets: SommetCalcule[];
  erreurs: string[];
  alertes: string[];
  contiguitesSuggerees: Record<string, string>;
  valide: boolean;
}

export interface TextesApercu {
  paragraphes: string[];
  mentionCroquis: string;
  annotation: string | null;
  delivrance: string;
  anneeLettres: string;
}

export interface DocumentScanne {
  id: number; titreId: number; typeDocument: string; nomOriginal: string; contentType: string;
  taille: number; checksumSha256: string; pages: number; creeLe: string; creePar: string;
  /** Lien du fichier sur le serveur (documents-scannes/<dossier>/...) */
  lien: string;
}

export interface Impression {
  id: number; titreId: number; numeroDossier: string; numeroSerie: string; codeVerification: string;
  typeImpression: 'ORIGINALE' | 'REIMPRESSION'; numeroOrdre: number; valide: boolean; imprimePar: string;
  imprimeLe: string; adresseIp: string; demandeId: number | null;
  exemplaire: 'ORIGINAL' | 'DUPLICATA';
}

export interface DemandeReimpression {
  id: number; titreId: number; numeroDossier: string; proprietaire: string; demandeur: string; motif: string;
  statut: 'EN_ATTENTE' | 'APPROUVEE' | 'REJETEE' | 'UTILISEE'; dateDemande: string; traitePar: string;
  dateTraitement: string; commentaire: string; exemplaire: 'ORIGINAL' | 'DUPLICATA';
}

export interface JournalAudit {
  id: number; username: string; action: string; entite: string; entiteId: number; reference: string;
  description: string; anciennesValeurs: string; nouvellesValeurs: string; adresseIp: string; dateAction: string;
}

export interface Historique { audit: JournalAudit[]; impressions: Impression[]; demandes: DemandeReimpression[]; }

export interface Verification {
  authentique: boolean; message: string; numeroSerie: string; numeroDossier: string; volume: string; folio: string;
  numeroCadastral: string; commune: string; localite: string; titulaire: string; superficie: string;
  imprimeLe: string; typeImpression: string; exemplaire: 'ORIGINAL' | 'DUPLICATA' | null;
}

// ---- Administration
export interface Utilisateur {
  id: number; matricule: string; nom: string; prenom: string; nomComplet: string; username: string; email: string;
  telephone: string; fonction: string; roleId: number; roleCode: string; roleLibelle: string; actif: boolean;
  verrouille: boolean; doitChangerMdp: boolean; derniereConnexion: string; creeLe: string; creePar: string;
}

export interface Permission { id: number; code: string; libelle: string; module: string; }

export interface Role {
  id: number; code: string; libelle: string; description: string; systeme: boolean;
  nombreUtilisateurs: number; permissions: Permission[];
}

export interface Session {
  id: string; utilisateurId: number; username: string; nomComplet: string; adresseIp: string; userAgent: string;
  creeLe: string; derniereActivite: string; expireLe: string; sessionCourante: boolean;
}

export interface JournalConnexion {
  id: number; username: string; typeEvenement: string; succes: boolean; motif: string; adresseIp: string;
  userAgent: string; dateEvenement: string;
}

export interface Notification {
  id: number; titre: string; message: string; type: 'INFO' | 'SUCCES' | 'ALERTE' | 'ACTION'; lien: string;
  lu: boolean; creeLe: string;
}

export interface ElementCorbeille {
  id: number; entite: string; entiteId: number; reference: string; libelle: string; donnees: string; motif: string;
  supprimePar: string; supprimeLe: string; statut: 'EN_CORBEILLE' | 'RESTAURE' | 'PURGE'; traitePar: string; traiteLe: string;
}

export interface Parametre {
  id: number; cle: string; valeur: string; libelle: string; groupe: string; type: 'TEXTE' | 'NOMBRE' | 'BOOLEEN';
  modifieLe: string; modifiePar: string;
}

export interface ModeleTexte {
  id: number; code: string; libelle: string; categorie: 'RECTO' | 'VERSO' | 'ACTE_ORIGINE'; contenu: string;
  description: string; actif: boolean; versionModele: number; modifieLe: string; modifiePar: string; systeme: boolean;
}

export interface Province { id: number; code: string; nom: string; }
export interface Commune { id: number; code: string; nom: string; actif: boolean; provinceId: number; provinceNom: string; }
export interface Zone { id: number; code: string | null; nom: string; actif: boolean; communeId: number; communeNom: string; provinceNom: string; }

// ---- Statistiques
export interface Libelle { libelle: string; valeur: number; }
export interface TableauDeBord {
  totalTitres: number;
  parStatut: Record<StatutTitre, number>;
  imprimes: number;
  reimpressions: number;
  demandesEnAttente: number;
  documents: number;
  utilisateursActifs: number;
  connexionsAujourdhui: number;
  echecsConnexionAujourdhui: number;
  elementsCorbeille: number;
  parCommune: Libelle[];
  parIndexeur: Libelle[];
  evolution: { mois: string; indexes: number; imprimes: number }[];
  activiteRecente: JournalAudit[];
}

export interface ActiviteUtilisateur { username: string; total: number; actions: Record<string, number>; }

export const STATUTS: { code: StatutTitre; libelle: string }[] = [
  { code: 'BROUILLON', libelle: 'Brouillon' },
  { code: 'SOUMIS', libelle: 'Soumis à vérification' },
  { code: 'VERIFIE', libelle: 'Vérifié' },
  { code: 'VALIDE', libelle: 'Validé – prêt à imprimer' },
  { code: 'IMPRIME', libelle: 'Imprimé' },
  { code: 'REJETE', libelle: 'Rejeté' }
];

export const LIBELLES_ACTIONS: Record<string, string> = {
  CREATION: 'Création', MODIFICATION: 'Modification', SUPPRESSION: 'Suppression', RESTAURATION: 'Restauration',
  SUPPRESSION_DEFINITIVE: 'Suppression définitive', SOUMISSION: 'Soumission', VERIFICATION: 'Vérification',
  VALIDATION: 'Validation', REJET: 'Rejet', APERCU: 'Aperçu', IMPRESSION: 'Impression', REIMPRESSION: 'Réimpression',
  DEMANDE_REIMPRESSION: 'Demande de réimpression', APPROBATION_REIMPRESSION: 'Approbation réimpression',
  REJET_REIMPRESSION: 'Refus réimpression', TELEVERSEMENT: 'Téléversement', CHANGEMENT_MOT_DE_PASSE: 'Changement mot de passe',
  REINITIALISATION_MOT_DE_PASSE: 'Réinitialisation mot de passe', ACTIVATION: 'Activation', DESACTIVATION: 'Désactivation',
  REVOCATION_SESSION: 'Révocation de session'
};

// =====================================================================
//  Archives
// =====================================================================
export type StatutArchive = 'NON_CLASSE' | 'EN_PLACE' | 'SORTI';

export type VocationMagasin = 'MIXTE' | 'DOSSIERS' | 'DUPLICATAS' | 'FICHES_PARCELLAIRES' | 'FICHES_PROPRIETE' | 'FICHES_FACTURIER';
export type TypeElementArchive = 'DUPLICATA' | 'FICHE_PARCELLAIRE' | 'FICHE_PROPRIETE' | 'FICHE_FACTURIER';

export interface ClasseurNoeud { id: number; code: string; niveau: number; rang: number; capacite: number; libelle: string | null; divisionId: number | null; divisionCode: string | null; actif: boolean; nombreDossiers: number; }
export interface EtagereNoeud { id: number; code: string; libelle: string | null; nombreNiveaux: number; description: string | null; actif: boolean; nombreDossiers: number; capacite: number; classeurs: ClasseurNoeud[]; }
export interface MagasinNoeud { id: number; code: string; libelle: string | null; vocation: VocationMagasin; vocationLibelle: string; description: string | null; actif: boolean; nombreDossiers: number; capacite: number; etageres: EtagereNoeud[]; }
export interface BlocNoeud { id: number; code: string; libelle: string; localisation: string | null; description: string | null; actif: boolean; nombreDossiers: number; capacite: number; magasins: MagasinNoeud[]; }
export interface DivisionArchive { id: number; code: string; libelle: string; description: string | null; actif: boolean; nombreFiches: number; }

export interface EmplacementArchive {
  blocId: number; blocCode: string; blocLibelle: string; blocLocalisation: string | null;
  magasinId: number; magasinCode: string; magasinLibelle: string | null;
  etagereId: number; etagereCode: string; etagereLibelle: string | null; nombreNiveaux: number;
  niveau: number; classeurId: number; classeurCode: string; classeurLibelle: string | null; rang: number; texte: string;
}

export interface ContenuClasseur {
  ordre: number; nature: 'DOSSIER' | TypeElementArchive; natureLibelle: string; dossierId: number; elementId: number | null; cote: string;
  proprietaire: string; numeroCadastral: string | null; volume: string | null; folio: string | null; division: string | null; statut: string;
}

export interface ElementResume { id: number; type: TypeElementArchive; typeLibelle: string; statut: StatutArchive; emplacement: string | null; classeurId: number | null; division: string | null; }

export interface ElementArchive {
  id: number; type: TypeElementArchive; typeLibelle: string; vocation: VocationMagasin; regleTri: string; statut: StatutArchive; statutLibelle: string;
  divisionId: number | null; divisionCode: string | null; divisionLibelle: string | null; emplacement: EmplacementArchive | null;
  emplacementCourt: string | null; classeLe: string | null; classePar: string | null; observations: string | null; pieceId: number | null;
}

export interface ElementItem {
  id: number; type: TypeElementArchive; typeLibelle: string; statut: StatutArchive; statutLibelle: string; dossierId: number; cote: string;
  proprietaire: string; numeroCadastral: string | null; volume: string | null; folio: string | null; numeroDossierTitre: string;
  division: string | null; emplacement: string | null; classeurId: number | null;
}

export interface DossierArchive {
  id: number; cote: string; intitule: string; proprietaire: string; numeroCadastral: string | null;
  communeNom: string | null; localite: string | null; volume: string | null; folio: string | null; numeroDossierTitre: string;
  titreId: number; statut: StatutArchive; statutLibelle: string; emplacement: string | null; classeurId: number | null;
  nombrePieces: number; creeLe: string; emprunteur: string | null; retourPrevu: string | null; enRetard: boolean;
  elements: ElementResume[];
}

export interface PieceArchive {
  id: number; documentId: number; typeDocument: string; nomOriginal: string; contentType: string; taille: number; pages: number;
  lien: string; checksumSha256: string; scanneLe: string; scannePar: string; verseLe: string; versePar: string;
}

export interface MouvementArchive {
  id: number; type: string; typeLibelle: string; description: string; emplacementAvant: string | null;
  emplacementApres: string | null; effectuePar: string; effectueLe: string;
}

export interface DossierArchiveDetail {
  dossier: DossierArchive; emplacement: EmplacementArchive | null; serviceEmprunteur: string | null; motifSortie: string | null;
  dateSortie: string | null; observations: string | null; creePar: string;
  pieces: PieceArchive[]; mouvements: MouvementArchive[]; titre: Titre; documentsNonArchives: DocumentScanne[];
  elements: ElementArchive[];
}

export interface StatistiquesArchive {
  dossiers: number; enPlace: number; nonClasses: number; sortis: number; enRetard: number; pieces: number;
  blocs: number; magasins: number; etageres: number; classeurs: number; capacite: number;
  elementsNonClasses: Record<TypeElementArchive, number>;
}

// ---- Livre foncier : volumes et folios
export interface VolumeResume { volume: string; nombreTitres: number; foliosParVolume: number; courant: boolean; }
export interface VolumeDetail { volume: string; foliosParVolume: number; courant: boolean; prochainFolio: string | null; titres: TitreListItem[]; }
