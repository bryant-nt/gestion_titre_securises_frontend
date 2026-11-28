import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { MENU } from '../../layout/menu';

/** Utilisateur connecté (et ayant changé son mot de passe initial). */
export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.connecte()) return router.createUrlTree(['/login']);
  if (auth.profil()?.doitChangerMdp) return router.createUrlTree(['/changer-mot-de-passe']);
  return true;
};

export const connecteGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.connecte() ? true : inject(Router).createUrlTree(['/login']);
};

/** Accès conditionné par permission : data: { permissions: ['TITRE_VIEW'] } (une suffit). */
export const permissionGuard: CanActivateFn = route => {
  const auth = inject(AuthService);
  const perms: string[] = route.data?.['permissions'] ?? [];
  if (perms.length === 0 || auth.aPermission(...perms)) return true;
  return inject(Router).createUrlTree(['/acces-refuse']);
};

/**
 * Page d'accueil selon le service de l'utilisateur : le tableau de bord pour l'indexation,
 * le répertoire des archives pour le service des archives, sinon la première page autorisée du menu.
 */
export const accueilGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.aPermission('DASHBOARD_VIEW')) return router.createUrlTree(['/tableau-de-bord']);
  const premiere = MENU.flatMap(g => g.entrees).find(e => auth.aPermission(...e.permissions));
  return router.createUrlTree([premiere ? premiere.lien : '/profil']);
};
