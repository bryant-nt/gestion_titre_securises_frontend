export interface EntreeMenu { libelle: string; icone: string; lien: string; permissions: string[]; }
export interface GroupeMenu { titre: string; entrees: EntreeMenu[]; }

export const MENU: GroupeMenu[] = [
  {
    titre: 'Principal',
    entrees: [
      { libelle: 'Tableau de bord', icone: 'speedometer2', lien: '/tableau-de-bord', permissions: ['DASHBOARD_VIEW'] },
      { libelle: 'Nouvelle indexation', icone: 'plus-square', lien: '/titres/nouveau', permissions: ['TITRE_CREATE'] },
      { libelle: 'Titres fonciers', icone: 'journal-text', lien: '/titres', permissions: ['TITRE_VIEW'] },
      { libelle: 'Livre foncier (volumes)', icone: 'book', lien: '/titres/livre', permissions: ['TITRE_VIEW'] }
    ]
  },
  {
    titre: 'Archives',
    entrees: [
      { libelle: 'Répertoire des archives', icone: 'archive', lien: '/archives', permissions: ['ARCHIVE_VIEW'] },
      { libelle: 'Emplacements', icone: 'bookshelf', lien: '/archives/emplacements', permissions: ['ARCHIVE_EMPLACEMENT_MANAGE'] }
    ]
  },
  {
    titre: 'Impression sécurisée',
    entrees: [
      { libelle: 'Demandes de réimpression', icone: 'arrow-repeat', lien: '/impressions/demandes', permissions: ['REIMPRESSION_APPROVE', 'REIMPRESSION_REQUEST'] },
      { libelle: 'Registre des impressions', icone: 'printer', lien: '/impressions/registre', permissions: ['IMPRESSION_VIEW'] }
    ]
  },
  {
    titre: 'Rapports',
    entrees: [
      { libelle: 'Journal d\'audit', icone: 'clipboard-data', lien: '/rapports/audit', permissions: ['AUDIT_VIEW'] },
      { libelle: 'Activité des agents', icone: 'people', lien: '/rapports/activite', permissions: ['RAPPORT_VIEW', 'AUDIT_VIEW'] },
      { libelle: 'Journal des connexions', icone: 'box-arrow-in-right', lien: '/securite/connexions', permissions: ['LOG_CONNEXION_VIEW'] }
    ]
  },
  {
    titre: 'Administration',
    entrees: [
      { libelle: 'Utilisateurs', icone: 'person-badge', lien: '/admin/utilisateurs', permissions: ['USER_VIEW'] },
      { libelle: 'Rôles et permissions', icone: 'shield-lock', lien: '/admin/roles', permissions: ['ROLE_MANAGE'] },
      { libelle: 'Sessions actives', icone: 'pc-display', lien: '/securite/sessions', permissions: ['SESSION_MANAGE'] },
      { libelle: 'Corbeille', icone: 'trash3', lien: '/corbeille', permissions: ['CORBEILLE_VIEW'] }
    ]
  },
  {
    titre: 'Paramétrage',
    entrees: [
      { libelle: 'Textes fixes du titre', icone: 'file-earmark-richtext', lien: '/parametrage/modeles', permissions: ['MODELE_VIEW'] },
      { libelle: 'Paramètres et impression', icone: 'sliders', lien: '/parametrage/parametres', permissions: ['PARAMETRE_MANAGE'] },
      { libelle: 'Provinces, communes et zones', icone: 'geo-alt', lien: '/parametrage/referentiels', permissions: ['REFERENTIEL_MANAGE'] },
      { libelle: 'Types de documents', icone: 'files', lien: '/parametrage/types-documents', permissions: ['REFERENTIEL_MANAGE'] }
    ]
  }
];
