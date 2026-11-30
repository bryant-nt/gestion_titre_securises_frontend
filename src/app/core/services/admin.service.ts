import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ActiviteUtilisateur, Commune, DemandeReimpression, ElementCorbeille, Impression, JournalAudit, JournalConnexion,
  MessageResponse, ModeleTexte, Page, Parametre, Permission, Province, Role, Session, TableauDeBord, Utilisateur, Zone
} from '../models/api.models';

function params(obj: Record<string, unknown>): HttpParams {
  let p = new HttpParams();
  Object.entries(obj).forEach(([k, v]) => {
    if (v !== null && v !== undefined && v !== '') p = p.set(k, String(v));
  });
  return p;
}

/** Administration, paramétrage, rapports, corbeille, impressions. */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private http = inject(HttpClient);
  private api = environment.apiUrl;

  // ---- Utilisateurs
  utilisateurs(f: { q?: string; roleId?: number | null; page: number; size: number }): Observable<Page<Utilisateur>> {
    return this.http.get<Page<Utilisateur>>(`${this.api}/utilisateurs`, { params: params(f) });
  }
  creerUtilisateur(u: unknown) { return this.http.post<Utilisateur>(`${this.api}/utilisateurs`, u); }
  modifierUtilisateur(id: number, u: unknown) { return this.http.put<Utilisateur>(`${this.api}/utilisateurs/${id}`, u); }
  activer(id: number, actif: boolean) {
    return this.http.post<Utilisateur>(`${this.api}/utilisateurs/${id}/${actif ? 'activer' : 'desactiver'}`, {});
  }
  reinitialiserMdp(id: number, nouveauMotDePasse: string) {
    return this.http.post<MessageResponse>(`${this.api}/utilisateurs/${id}/reinitialiser-mot-de-passe`, { nouveauMotDePasse });
  }
  supprimerUtilisateur(id: number, motif: string) {
    return this.http.delete<MessageResponse>(`${this.api}/utilisateurs/${id}`, { body: { motif } });
  }

  // ---- Rôles
  roles(): Observable<Role[]> { return this.http.get<Role[]>(`${this.api}/roles`); }
  permissions(): Observable<Permission[]> { return this.http.get<Permission[]>(`${this.api}/roles/permissions`); }
  creerRole(r: unknown) { return this.http.post<Role>(`${this.api}/roles`, r); }
  modifierRole(id: number, r: unknown) { return this.http.put<Role>(`${this.api}/roles/${id}`, r); }
  supprimerRole(id: number) { return this.http.delete<MessageResponse>(`${this.api}/roles/${id}`); }

  // ---- Sécurité
  sessions(): Observable<Session[]> { return this.http.get<Session[]>(`${this.api}/securite/sessions`); }
  revoquerSession(id: string) { return this.http.delete<MessageResponse>(`${this.api}/securite/sessions/${id}`); }
  connexions(f: Record<string, unknown>): Observable<Page<JournalConnexion>> {
    return this.http.get<Page<JournalConnexion>>(`${this.api}/securite/connexions`, { params: params(f) });
  }

  // ---- Paramétrage
  modeles(): Observable<ModeleTexte[]> { return this.http.get<ModeleTexte[]>(`${this.api}/parametrage/modeles`); }
  actesOrigine(): Observable<ModeleTexte[]> { return this.http.get<ModeleTexte[]>(`${this.api}/parametrage/actes-origine`); }
  creerModele(m: unknown) { return this.http.post<ModeleTexte>(`${this.api}/parametrage/modeles`, m); }
  modifierModele(id: number, m: unknown) { return this.http.put<ModeleTexte>(`${this.api}/parametrage/modeles/${id}`, m); }
  supprimerModele(id: number, motif: string) {
    return this.http.delete<MessageResponse>(`${this.api}/parametrage/modeles/${id}`, { body: { motif } });
  }
  variablesModeles(): Observable<Record<string, string>> { return this.http.get<Record<string, string>>(`${this.api}/outils/variables-modeles`); }
  parametres(): Observable<Parametre[]> { return this.http.get<Parametre[]>(`${this.api}/parametrage/parametres`); }
  majParametres(l: { cle: string; valeur: string }[]) { return this.http.put<Parametre[]>(`${this.api}/parametrage/parametres`, l); }
  valeursDefaut(): Observable<{ conservateurNom: string; lieuDelivrance: string }> {
    return this.http.get<{ conservateurNom: string; lieuDelivrance: string }>(`${this.api}/parametrage/valeurs-defaut`);
  }
  provinces(): Observable<Province[]> { return this.http.get<Province[]>(`${this.api}/parametrage/provinces`); }
  creerProvince(p: unknown) { return this.http.post<Province>(`${this.api}/parametrage/provinces`, p); }
  modifierProvince(id: number, p: unknown) { return this.http.put<Province>(`${this.api}/parametrage/provinces/${id}`, p); }
  communes(actives = true): Observable<Commune[]> {
    return this.http.get<Commune[]>(`${this.api}/parametrage/communes`, { params: params({ actives }) });
  }
  creerCommune(c: unknown) { return this.http.post<Commune>(`${this.api}/parametrage/communes`, c); }
  modifierCommune(id: number, c: unknown) { return this.http.put<Commune>(`${this.api}/parametrage/communes/${id}`, c); }
  /** Zones : sans communeId = toutes ; actives = false pour inclure les zones désactivées. */
  zones(communeId: number | null = null, actives = true): Observable<Zone[]> {
    return this.http.get<Zone[]>(`${this.api}/parametrage/zones`, { params: params({ communeId, actives }) });
  }
  creerZone(z: unknown) { return this.http.post<Zone>(`${this.api}/parametrage/zones`, z); }
  modifierZone(id: number, z: unknown) { return this.http.put<Zone>(`${this.api}/parametrage/zones/${id}`, z); }
  supprimerZone(id: number) { return this.http.delete<MessageResponse>(`${this.api}/parametrage/zones/${id}`); }

  // ---- Statistiques et rapports
  tableauDeBord(): Observable<TableauDeBord> { return this.http.get<TableauDeBord>(`${this.api}/statistiques/tableau-de-bord`); }
  audit(f: Record<string, unknown>): Observable<Page<JournalAudit>> {
    return this.http.get<Page<JournalAudit>>(`${this.api}/rapports/audit`, { params: params(f) });
  }
  exportAudit(f: Record<string, unknown>): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.api}/rapports/audit/export`, { params: params(f), responseType: 'blob', observe: 'response' });
  }
  activite(f: Record<string, unknown>): Observable<ActiviteUtilisateur[]> {
    return this.http.get<ActiviteUtilisateur[]>(`${this.api}/rapports/activite-utilisateurs`, { params: params(f) });
  }

  // ---- Impressions
  impressions(f: Record<string, unknown>): Observable<Page<Impression>> {
    return this.http.get<Page<Impression>>(`${this.api}/impressions`, { params: params(f) });
  }
  exportImpressions(f: Record<string, unknown>): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.api}/rapports/impressions/export`, { params: params(f), responseType: 'blob', observe: 'response' });
  }
  demandes(f: Record<string, unknown>): Observable<Page<DemandeReimpression>> {
    return this.http.get<Page<DemandeReimpression>>(`${this.api}/impressions/demandes`, { params: params(f) });
  }
  approuverDemande(id: number, commentaire: string) {
    return this.http.post<DemandeReimpression>(`${this.api}/impressions/demandes/${id}/approuver`, { commentaire });
  }
  rejeterDemande(id: number, motif: string) {
    return this.http.post<DemandeReimpression>(`${this.api}/impressions/demandes/${id}/rejeter`, { motif });
  }

  // ---- Corbeille
  corbeille(f: Record<string, unknown>): Observable<Page<ElementCorbeille>> {
    return this.http.get<Page<ElementCorbeille>>(`${this.api}/corbeille`, { params: params(f) });
  }
  restaurer(id: number) { return this.http.post<MessageResponse>(`${this.api}/corbeille/${id}/restaurer`, {}); }
  purger(id: number) { return this.http.delete<MessageResponse>(`${this.api}/corbeille/${id}`); }
}
