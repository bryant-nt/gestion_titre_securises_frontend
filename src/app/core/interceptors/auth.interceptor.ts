import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

const avecJeton = (req: HttpRequest<unknown>, token: string | null) =>
  token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

/**
 * Ajoute le jeton JWT, le renouvelle automatiquement s'il a expiré,
 * et gère les fins de session imposées par le serveur.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const publique = req.url.includes('/auth/login') || req.url.includes('/auth/refresh') || req.url.includes('/public/');

  return next(publique ? req : avecJeton(req, auth.accessToken())).pipe(
    catchError((err: HttpErrorResponse) => {
      if (publique) return throwError(() => err);
      const message = lireMessage(err);
      if (err.status === 401 && message === 'JETON_EXPIRE') {
        return auth.rafraichir().pipe(
          switchMap(r => next(avecJeton(req, r.accessToken))),
          catchError(e => {
            auth.sessionTerminee('expiree');
            return throwError(() => e);
          })
        );
      }
      if (err.status === 401) {
        auth.sessionTerminee(message === 'SESSION_REVOQUEE' ? 'revoquee' : 'expiree');
      }
      if (err.status === 403 && message === 'MOT_DE_PASSE_A_CHANGER') {
        router.navigate(['/changer-mot-de-passe']);
      }
      return throwError(() => err);
    })
  );
};

function lireMessage(err: HttpErrorResponse): string {
  return (err.error && typeof err.error === 'object' && 'message' in err.error) ? String(err.error.message) : '';
}
