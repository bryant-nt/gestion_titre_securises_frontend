import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MessageResponse } from '../models/api.models';
import { TYPES_DOCUMENT, enregistrerTypesDocument } from '../utils/pieces';

export interface TypeDocumentRef {
  id: number; code: string; libelle: string; icone: string; description: string | null; ordre: number;
  actif: boolean; systeme: boolean; ajoutManuel: boolean; nombreDocuments: number;
}

/**
 * Types de documents scannés, lus dans la table type_document (Paramétrage › Types de documents).
 * Chargés une fois après la connexion ; les libellés et icônes de tout le logiciel en dépendent.
 */
@Injectable({ providedIn: 'root' })
export class TypesDocumentService {
  private http = inject(HttpClient);
  private api = `${environment.apiUrl}/parametrage/types-documents`;

  /** Valeurs par défaut tant que la liste n'est pas chargée. */
  types = signal<TypeDocumentRef[]>(TYPES_DOCUMENT.map((t, i) => ({
    id: -i - 1, code: t.code, libelle: t.libelle, icone: t.icone, description: null, ordre: i, actif: true,
    systeme: true, ajoutManuel: t.code !== 'DUPLICATA_TITRE', nombreDocuments: 0
  })));

  /** Proposés dans « Type du document à ajouter ». */
  pourAjout = computed(() => this.types().filter(t => t.actif && t.ajoutManuel));

  charger(): void {
    this.lister().subscribe({ error: () => { /* on garde les valeurs par défaut */ } });
  }

  lister(): Observable<TypeDocumentRef[]> {
    return this.http.get<TypeDocumentRef[]>(this.api).pipe(tap(l => { this.types.set(l); enregistrerTypesDocument(l); }));
  }

  enregistrer(id: number | null, r: unknown): Observable<TypeDocumentRef> {
    return (id ? this.http.put<TypeDocumentRef>(`${this.api}/${id}`, r) : this.http.post<TypeDocumentRef>(this.api, r)).pipe(tap(() => this.charger()));
  }

  supprimer(id: number): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.api}/${id}`).pipe(tap(() => this.charger()));
  }
}
