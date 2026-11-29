import { Routes } from '@angular/router';
import { accueilGuard, authGuard, connecteGuard, permissionGuard } from './core/guards/auth.guard';
import { MainLayoutComponent } from './layout/main-layout.component';

const p = (...permissions: string[]) => ({ canActivate: [permissionGuard], data: { permissions } });

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./features/auth/login.component').then(m => m.LoginComponent) },
  { path: 'verification', loadComponent: () => import('./features/public/verification.component').then(m => m.VerificationComponent) },
  { path: 'verification/:code', loadComponent: () => import('./features/public/verification.component').then(m => m.VerificationComponent) },
  { path: 'changer-mot-de-passe', canActivate: [connecteGuard], loadComponent: () => import('./features/auth/changer-mdp.component').then(m => m.ChangerMdpComponent) },
  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', canActivate: [accueilGuard], children: [] },
      { path: 'tableau-de-bord', ...p('DASHBOARD_VIEW'), loadComponent: () => import('./features/tableau-de-bord/tableau-de-bord.component').then(m => m.TableauDeBordComponent) },
      { path: 'titres', ...p('TITRE_VIEW'), loadComponent: () => import('./features/titres/titre-liste.component').then(m => m.TitreListeComponent) },
      { path: 'titres/livre', ...p('TITRE_VIEW'), loadComponent: () => import('./features/titres/livre-foncier.component').then(m => m.LivreFoncierComponent) },
      { path: 'titres/nouveau', ...p('TITRE_CREATE'), loadComponent: () => import('./features/titres/titre-form.component').then(m => m.TitreFormComponent) },
      { path: 'titres/:id', ...p('TITRE_VIEW'), loadComponent: () => import('./features/titres/titre-detail.component').then(m => m.TitreDetailComponent) },
      { path: 'titres/:id/modifier', ...p('TITRE_VIEW'), loadComponent: () => import('./features/titres/titre-form.component').then(m => m.TitreFormComponent) },
      { path: 'impressions/demandes', ...p('REIMPRESSION_APPROVE', 'REIMPRESSION_REQUEST'), loadComponent: () => import('./features/impressions/demandes.component').then(m => m.DemandesComponent) },
      { path: 'impressions/registre', ...p('IMPRESSION_VIEW'), loadComponent: () => import('./features/impressions/registre.component').then(m => m.RegistreComponent) },
      { path: 'rapports/audit', ...p('AUDIT_VIEW'), loadComponent: () => import('./features/rapports/audit.component').then(m => m.AuditComponent) },
      { path: 'rapports/activite', ...p('RAPPORT_VIEW', 'AUDIT_VIEW'), loadComponent: () => import('./features/rapports/activite.component').then(m => m.ActiviteComponent) },
      { path: 'securite/connexions', ...p('LOG_CONNEXION_VIEW'), loadComponent: () => import('./features/admin/connexions.component').then(m => m.ConnexionsComponent) },
      { path: 'securite/sessions', ...p('SESSION_MANAGE'), loadComponent: () => import('./features/admin/sessions.component').then(m => m.SessionsComponent) },
      { path: 'admin/utilisateurs', ...p('USER_VIEW'), loadComponent: () => import('./features/admin/utilisateurs.component').then(m => m.UtilisateursComponent) },
      { path: 'admin/roles', ...p('ROLE_MANAGE'), loadComponent: () => import('./features/admin/roles.component').then(m => m.RolesComponent) },
      { path: 'archives', ...p('ARCHIVE_VIEW'), loadComponent: () => import('./features/archives/archives.component').then(m => m.ArchivesComponent) },
      { path: 'archives/emplacements', ...p('ARCHIVE_VIEW'), loadComponent: () => import('./features/archives/emplacements.component').then(m => m.EmplacementsComponent) },
      { path: 'archives/dossiers/:id', ...p('ARCHIVE_VIEW'), loadComponent: () => import('./features/archives/archive-dossier.component').then(m => m.ArchiveDossierComponent) },
      { path: 'corbeille', ...p('CORBEILLE_VIEW'), loadComponent: () => import('./features/corbeille/corbeille.component').then(m => m.CorbeilleComponent) },
      { path: 'parametrage/modeles', ...p('MODELE_VIEW'), loadComponent: () => import('./features/parametrage/modeles.component').then(m => m.ModelesComponent) },
      { path: 'parametrage/parametres', ...p('PARAMETRE_MANAGE'), loadComponent: () => import('./features/parametrage/parametres.component').then(m => m.ParametresComponent) },
      { path: 'parametrage/types-documents', ...p('REFERENTIEL_MANAGE'), loadComponent: () => import('./features/parametrage/types-documents.component').then(m => m.TypesDocumentsComponent) },
      { path: 'parametrage/referentiels', ...p('REFERENTIEL_MANAGE'), loadComponent: () => import('./features/parametrage/referentiels.component').then(m => m.ReferentielsComponent) },
      { path: 'notifications', loadComponent: () => import('./features/notifications/notifications.component').then(m => m.NotificationsComponent) },
      { path: 'profil', loadComponent: () => import('./features/profil/profil.component').then(m => m.ProfilComponent) },
      { path: 'acces-refuse', loadComponent: () => import('./features/public/acces-refuse.component').then(m => m.AccesRefuseComponent) }
    ]
  },
  { path: '**', redirectTo: '' }
];
