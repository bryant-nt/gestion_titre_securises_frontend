import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CroquisApercu, DemandeReimpression, DocumentScanne, Historique, MessageResponse, Page, TextesApercu, Titre,
  TitreListItem, TitreRequest, VolumeDetail, VolumeResume
} from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class TitreService {
  private http = inject(HttpClient);
  private api = environment.apiUrl;

  rechercher(f: { q?: string; statut?: string; communeId?: number | null; mesTitres?: boolean; nature?: string; page: number; size: number }): Observable<Page<TitreListItem>> {
    let params = new HttpParams().set('page', f.page).set('size', f.size);
    if (f.q) params = params.set('q', f.q);
    if (f.statut) params = params.set('statut', f.statut);
    if (f.communeId) params = params.set('communeId', f.communeId);
    if (f.mesTitres) params = params.set('mesTitres', true);
    if (f.nature) params = params.set('nature', f.nature);
    return this.http.get<Page<TitreListItem>>(`${this.api}/titres`, { params });
  }

  /** Volume et folio proposés pour une première délivrance (paramètres du livre foncier). */
  prochainFolio(): Observable<{ volume: string; folio: string; foliosParVolume: number; configure: boolean }> {
    return this.http.get<{ volume: string; folio: string; foliosParVolume: number; configure: boolean }>(`${this.api}/titres/livre/prochain`);
  }
  volumes(): Observable<VolumeResume[]> { return this.http.get<VolumeResume[]>(`${this.api}/titres/livre/volumes`); }
  volume(volume: string): Observable<VolumeDetail> { return this.http.get<VolumeDetail>(`${this.api}/titres/livre/volume`, { params: { volume } }); }
  obtenir(id: number): Observable<Titre> { return this.http.get<Titre>(`${this.api}/titres/${id}`); }
  creer(t: TitreRequest): Observable<Titre> { return this.http.post<Titre>(`${this.api}/titres`, t); }
  modifier(id: number, t: TitreRequest): Observable<Titre> { return this.http.put<Titre>(`${this.api}/titres/${id}`, t); }
  supprimer(id: number, motif: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.api}/titres/${id}`, { body: { motif } });
  }

  soumettre(id: number) { return this.http.post<Titre>(`${this.api}/titres/${id}/soumettre`, {}); }
  verifier(id: number) { return this.http.post<Titre>(`${this.api}/titres/${id}/verifier`, {}); }
  valider(id: number) { return this.http.post<Titre>(`${this.api}/titres/${id}/valider`, {}); }
  rejeter(id: number, motif: string) { return this.http.post<Titre>(`${this.api}/titres/${id}/rejeter`, { motif }); }

  croquis(id: number): Observable<CroquisApercu> { return this.http.get<CroquisApercu>(`${this.api}/titres/${id}/croquis`); }
  textes(id: number): Observable<TextesApercu> { return this.http.get<TextesApercu>(`${this.api}/titres/${id}/textes`); }
  historique(id: number): Observable<Historique> { return this.http.get<Historique>(`${this.api}/titres/${id}/historique`); }

  // ---- Image du croquis (choisie dans le répertoire de l'utilisateur)
  televerserCroquis(id: number, fichier: File): Observable<Titre> {
    const fd = new FormData();
    fd.append('fichier', fichier);
    return this.http.post<Titre>(`${this.api}/titres/${id}/croquis-image`, fd);
  }

  imageCroquis(id: number): Observable<Blob> {
    return this.http.get(`${this.api}/titres/${id}/croquis-image`, { responseType: 'blob' });
  }

  retirerCroquis(id: number): Observable<Titre> {
    return this.http.delete<Titre>(`${this.api}/titres/${id}/croquis-image`);
  }

  apercuCroquis(corps: unknown): Observable<CroquisApercu> {
    return this.http.post<CroquisApercu>(`${this.api}/outils/croquis/apercu`, corps);
  }

  apercuPdf(id: number, exemplaire: 'ORIGINAL' | 'DUPLICATA' = 'ORIGINAL'): Observable<Blob> {
    return this.http.get(`${this.api}/titres/${id}/apercu`, { responseType: 'blob', params: { exemplaire } });
  }

  /** Imprime UN exemplaire : ORIGINAL (papier sécurisé) ou DUPLICATA (papier simple). */
  imprimer(id: number, exemplaire: 'ORIGINAL' | 'DUPLICATA'): Observable<HttpResponse<Blob>> {
    return this.http.post(`${this.api}/titres/${id}/imprimer`, {}, { responseType: 'blob', observe: 'response', params: { exemplaire } });
  }

  demanderReimpression(id: number, motif: string, exemplaire: 'ORIGINAL' | 'DUPLICATA'): Observable<DemandeReimpression> {
    return this.http.post<DemandeReimpression>(`${this.api}/titres/${id}/demandes-reimpression`, { motif }, { params: { exemplaire } });
  }

  // ---- Documents scannés
  documents(id: number): Observable<DocumentScanne[]> { return this.http.get<DocumentScanne[]>(`${this.api}/titres/${id}/documents`); }

  televerser(id: number, type: string, fichier: File): Observable<DocumentScanne> {
    const fd = new FormData();
    fd.append('type', type);
    fd.append('fichier', fichier);
    return this.http.post<DocumentScanne>(`${this.api}/titres/${id}/documents`, fd);
  }

  pageDocument(docId: number, page: number): Observable<Blob> {
    return this.http.get(`${this.api}/documents/${docId}/pages/${page}`, { responseType: 'blob' });
  }

  telechargerDocument(docId: number): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.api}/documents/${docId}/fichier`, { responseType: 'blob', observe: 'response' });
  }

  supprimerDocument(docId: number, motif: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.api}/documents/${docId}`, { body: { motif } });
  }

  exporter(f: { q?: string; statut?: string; communeId?: number | null }): Observable<HttpResponse<Blob>> {
    let params = new HttpParams();
    if (f.q) params = params.set('q', f.q);
    if (f.statut) params = params.set('statut', f.statut);
    if (f.communeId) params = params.set('communeId', f.communeId);
    return this.http.get(`${this.api}/rapports/titres/export`, { params, responseType: 'blob', observe: 'response' });
  }
}
