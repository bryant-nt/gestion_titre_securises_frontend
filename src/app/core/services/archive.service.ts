import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BlocNoeud, ContenuClasseur, DivisionArchive, DossierArchive, DossierArchiveDetail, ElementItem, MessageResponse, Page, StatistiquesArchive, TypeElementArchive } from '../models/api.models';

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
  rechercher(f: { q?: string; statut?: string; blocId?: number | null; magasinId?: number | null; etagereId?: number | null; classeurId?: number | null; page: number; size: number }): Observable<Page<DossierArchive>> {
    return this.http.get<Page<DossierArchive>>(`${this.api}/dossiers`, { params: params(f) });
  }
  /** Duplicatas ou fiches d'un type, dans l'ordre de rangement. */
  elements(f: { type: TypeElementArchive; q?: string; statut?: string; divisionId?: number | null; page: number; size: number }): Observable<Page<ElementItem>> {
    return this.http.get<Page<ElementItem>>(`${this.api}/elements`, { params: params(f) });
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
  classer(id: number, classeurId: number, motif: string | null): Observable<DossierArchiveDetail> {
    return this.http.put<DossierArchiveDetail>(`${this.api}/dossiers/${id}/classement`, { classeurId, motif });
  }
  classerElement(elementId: number, classeurId: number, divisionId: number | null, motif: string | null): Observable<DossierArchiveDetail> {
    return this.http.put<DossierArchiveDetail>(`${this.api}/elements/${elementId}/classement`, { classeurId, divisionId, motif });
  }
  ajouterElement(dossierId: number, type: TypeElementArchive): Observable<DossierArchiveDetail> {
    return this.http.post<DossierArchiveDetail>(`${this.api}/dossiers/${dossierId}/elements`, { type });
  }
  retirerElement(elementId: number, motif: string): Observable<DossierArchiveDetail> {
    return this.http.delete<DossierArchiveDetail>(`${this.api}/elements/${elementId}`, { body: { motif } });
  }
  classerAuto(id: number): Observable<DossierArchiveDetail> { return this.http.post<DossierArchiveDetail>(`${this.api}/dossiers/${id}/classement-automatique`, {}); }
  sortie(id: number, r: { emprunteur: string; service: string; motif: string; retourPrevu: string | null }): Observable<DossierArchiveDetail> {
    return this.http.post<DossierArchiveDetail>(`${this.api}/dossiers/${id}/sortie`, r);
  }
  retour(id: number, observations: string): Observable<DossierArchiveDetail> { return this.http.post<DossierArchiveDetail>(`${this.api}/dossiers/${id}/retour`, { observations }); }
  observations(id: number, observations: string): Observable<DossierArchiveDetail> { return this.http.put<DossierArchiveDetail>(`${this.api}/dossiers/${id}/observations`, { observations }); }
  supprimer(id: number, motif: string) { return this.http.delete<MessageResponse>(`${this.api}/dossiers/${id}`, { body: { motif } }); }

  // ---- Configuration des emplacements : bloc › magasin › étagère › classeur
  emplacements(): Observable<BlocNoeud[]> { return this.http.get<BlocNoeud[]>(`${this.api}/emplacements`); }
  contenuClasseur(classeurId: number): Observable<ContenuClasseur[]> { return this.http.get<ContenuClasseur[]>(`${this.api}/classeurs/${classeurId}/contenu`); }
  private enregistrer(chemin: string, id: number | null, r: unknown) {
    return id ? this.http.put<MessageResponse>(`${this.api}/${chemin}/${id}`, r) : this.http.post<MessageResponse>(`${this.api}/${chemin}`, r);
  }
  enregistrerBloc(id: number | null, r: unknown) { return this.enregistrer('blocs', id, r); }
  supprimerBloc(id: number) { return this.http.delete<MessageResponse>(`${this.api}/blocs/${id}`); }
  enregistrerMagasin(id: number | null, r: unknown) { return this.enregistrer('magasins', id, r); }
  supprimerMagasin(id: number) { return this.http.delete<MessageResponse>(`${this.api}/magasins/${id}`); }
  enregistrerEtagere(id: number | null, r: unknown) { return this.enregistrer('etageres', id, r); }
  supprimerEtagere(id: number) { return this.http.delete<MessageResponse>(`${this.api}/etageres/${id}`); }
  genererClasseurs(etagereId: number, classeursParNiveau: number, capacite: number) {
    return this.http.post<MessageResponse>(`${this.api}/etageres/${etagereId}/generer-classeurs`, { classeursParNiveau, capacite });
  }
  enregistrerClasseur(id: number | null, r: unknown) { return this.enregistrer('classeurs', id, r); }
  supprimerClasseur(id: number) { return this.http.delete<MessageResponse>(`${this.api}/classeurs/${id}`); }

  // ---- Divisions des fiches parcellaires
  divisions(): Observable<DivisionArchive[]> { return this.http.get<DivisionArchive[]>(`${this.api}/divisions`); }
  enregistrerDivision(id: number | null, r: unknown) { return this.enregistrer('divisions', id, r); }
  supprimerDivision(id: number) { return this.http.delete<MessageResponse>(`${this.api}/divisions/${id}`); }
}
