import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DepotNoeud, DossierArchive, DossierArchiveDetail, MessageResponse, Page, StatistiquesArchive } from '../models/api.models';

function params(obj: Record<string, unknown>): HttpParams {
  let p = new HttpParams();
  Object.entries(obj).forEach(([k, v]) => { if (v !== null && v !== undefined && v !== '') p = p.set(k, String(v)); });
  return p;
}

/** Module Archives : répertoire, dossiers, pièces, emplacements, sorties et retours. */
@Injectable({ providedIn: 'root' })
export class ArchiveService {
  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/archives`;

  // ---- Répertoire et recherche
  rechercher(f: { q?: string; statut?: string; depotId?: number | null; etagereId?: number | null; boiteId?: number | null; page: number; size: number }): Observable<Page<DossierArchive>> {
    return this.http.get<Page<DossierArchive>>(`${this.api}/dossiers`, { params: params(f) });
  }
  statistiques(): Observable<StatistiquesArchive> { return this.http.get<StatistiquesArchive>(`${this.api}/statistiques`); }
  detail(id: number): Observable<DossierArchiveDetail> { return this.http.get<DossierArchiveDetail>(`${this.api}/dossiers/${id}`); }
  parTitre(titreId: number): Observable<DossierArchive | null> { return this.http.get<DossierArchive | null>(`${this.api}/titres/${titreId}`); }

  // ---- Versement et pièces
  verser(titreId: number, documentIds: number[]): Observable<DossierArchiveDetail> {
    return this.http.post<DossierArchiveDetail>(`${this.api}/verser`, { titreId, documentIds });
  }
  ajouterPieces(id: number, documentIds: number[]): Observable<DossierArchiveDetail> {
    return this.http.post<DossierArchiveDetail>(`${this.api}/dossiers/${id}/pieces`, { documentIds });
  }
  televerser(id: number, type: string, fichier: File): Observable<DossierArchiveDetail> {
    const fd = new FormData();
    fd.append('fichier', fichier);
    return this.http.post<DossierArchiveDetail>(`${this.api}/dossiers/${id}/pieces/televerser`, fd, { params: { type } });
  }
  retirerPiece(pieceId: number, motif: string): Observable<DossierArchiveDetail> {
    return this.http.delete<DossierArchiveDetail>(`${this.api}/pieces/${pieceId}`, { body: { motif } });
  }
  croquis(id: number): Observable<Blob> { return this.http.get(`${this.api}/dossiers/${id}/croquis`, { responseType: 'blob' }); }
  page(pieceId: number, n: number): Observable<Blob> { return this.http.get(`${this.api}/pieces/${pieceId}/pages/${n}`, { responseType: 'blob' }); }
  fichier(pieceId: number) { return this.http.get(`${this.api}/pieces/${pieceId}/fichier`, { responseType: 'blob', observe: 'response' }); }

  // ---- Emplacement physique
  classer(id: number, boiteId: number, position: number | null, motif: string | null): Observable<DossierArchiveDetail> {
    return this.http.put<DossierArchiveDetail>(`${this.api}/dossiers/${id}/classement`, { boiteId, position, motif });
  }
  classerAuto(id: number): Observable<DossierArchiveDetail> { return this.http.post<DossierArchiveDetail>(`${this.api}/dossiers/${id}/classement-automatique`, {}); }
  sortie(id: number, r: { emprunteur: string; service: string; motif: string; retourPrevu: string | null }): Observable<DossierArchiveDetail> {
    return this.http.post<DossierArchiveDetail>(`${this.api}/dossiers/${id}/sortie`, r);
  }
  retour(id: number, observations: string): Observable<DossierArchiveDetail> { return this.http.post<DossierArchiveDetail>(`${this.api}/dossiers/${id}/retour`, { observations }); }
  observations(id: number, observations: string): Observable<DossierArchiveDetail> { return this.http.put<DossierArchiveDetail>(`${this.api}/dossiers/${id}/observations`, { observations }); }
  supprimer(id: number, motif: string) { return this.http.delete<MessageResponse>(`${this.api}/dossiers/${id}`, { body: { motif } }); }

  // ---- Configuration des emplacements
  emplacements(): Observable<DepotNoeud[]> { return this.http.get<DepotNoeud[]>(`${this.api}/emplacements`); }
  dossiersBoite(boiteId: number): Observable<DossierArchive[]> { return this.http.get<DossierArchive[]>(`${this.api}/boites/${boiteId}/dossiers`); }
  enregistrerDepot(id: number | null, r: unknown) { return id ? this.http.put<MessageResponse>(`${this.api}/depots/${id}`, r) : this.http.post<MessageResponse>(`${this.api}/depots`, r); }
  supprimerDepot(id: number) { return this.http.delete<MessageResponse>(`${this.api}/depots/${id}`); }
  enregistrerEtagere(id: number | null, r: unknown) { return id ? this.http.put<MessageResponse>(`${this.api}/etageres/${id}`, r) : this.http.post<MessageResponse>(`${this.api}/etageres`, r); }
  supprimerEtagere(id: number) { return this.http.delete<MessageResponse>(`${this.api}/etageres/${id}`); }
  genererBoites(etagereId: number, boitesParNiveau: number, capacite: number) {
    return this.http.post<MessageResponse>(`${this.api}/etageres/${etagereId}/generer-boites`, { boitesParNiveau, capacite });
  }
  enregistrerBoite(id: number | null, r: unknown) { return id ? this.http.put<MessageResponse>(`${this.api}/boites/${id}`, r) : this.http.post<MessageResponse>(`${this.api}/boites`, r); }
  supprimerBoite(id: number) { return this.http.delete<MessageResponse>(`${this.api}/boites/${id}`); }
}
