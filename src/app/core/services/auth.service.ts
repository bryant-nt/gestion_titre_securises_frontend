import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, finalize, of, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse, MessageResponse, Profil } from '../models/api.models';

const CLE_ACCES = 'sitfs.access';
const CLE_REFRESH = 'sitfs.refresh';
const CLE_PROFIL = 'sitfs.profil';

/**
 * Authentification JWT. Les jetons sont gardés en sessionStorage :
 * fermer le navigateur ferme la session.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private api = environment.apiUrl + '/auth';

  private profilSignal = signal<Profil | null>(this.lireProfil());
  readonly profil = this.profilSignal.asReadonly();
  readonly connecte = computed(() => this.profilSignal() !== null);
  private refreshEnCours$: Observable<AuthResponse> | null = null;

  login(username: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.api}/login`, { username, password }).pipe(tap(r => this.enregistrer(r)));
  }

  /** Un seul renouvellement à la fois, partagé par les requêtes en attente. */
  rafraichir(): Observable<AuthResponse> {
    if (!this.refreshEnCours$) {
      this.refreshEnCours$ = this.http
        .post<AuthResponse>(`${this.api}/refresh`, { refreshToken: sessionStorage.getItem(CLE_REFRESH) })
        .pipe(
          tap(r => this.enregistrer(r)),
          finalize(() => (this.refreshEnCours$ = null)),
          shareReplay(1)
        );
    }
    return this.refreshEnCours$;
  }

  logout(motif?: string): void {
    const token = this.accessToken();
    const fin = () => {
      this.effacer();
      this.router.navigate(['/login'], { queryParams: motif ? { motif } : {} });
    };
    if (token) {
      this.http.post<MessageResponse>(`${this.api}/logout`, {}).subscribe({ next: fin, error: fin });
    } else {
      fin();
    }
  }

  /** Fin de session imposée par le serveur (expiration, révocation). */
  sessionTerminee(motif: string): void {
    this.effacer();
    this.router.navigate(['/login'], { queryParams: { motif } });
  }

  changerMotDePasse(ancienMotDePasse: string, nouveauMotDePasse: string, confirmation: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.api}/changer-mot-de-passe`, { ancienMotDePasse, nouveauMotDePasse, confirmation })
      .pipe(tap(() => {
        const p = this.profilSignal();
        if (p) this.majProfil({ ...p, doitChangerMdp: false });
      }));
  }

  rechargerProfil(): Observable<Profil | null> {
    if (!this.accessToken()) return of(null);
    return this.http.get<Profil>(`${this.api}/moi`).pipe(tap(p => this.majProfil(p)));
  }

  accessToken(): string | null {
    return sessionStorage.getItem(CLE_ACCES);
  }

  aPermission(...codes: string[]): boolean {
    const p = this.profilSignal();
    return !!p && codes.some(c => p.permissions.includes(c));
  }

  private enregistrer(r: AuthResponse): void {
    sessionStorage.setItem(CLE_ACCES, r.accessToken);
    sessionStorage.setItem(CLE_REFRESH, r.refreshToken);
    this.majProfil(r.utilisateur);
  }

  private majProfil(p: Profil): void {
    sessionStorage.setItem(CLE_PROFIL, JSON.stringify(p));
    this.profilSignal.set(p);
  }

  private effacer(): void {
    sessionStorage.removeItem(CLE_ACCES);
    sessionStorage.removeItem(CLE_REFRESH);
    sessionStorage.removeItem(CLE_PROFIL);
    this.profilSignal.set(null);
  }

  private lireProfil(): Profil | null {
    try {
      const brut = sessionStorage.getItem(CLE_PROFIL);
      return brut && sessionStorage.getItem(CLE_ACCES) ? JSON.parse(brut) : null;
    } catch {
      return null;
    }
  }
}
