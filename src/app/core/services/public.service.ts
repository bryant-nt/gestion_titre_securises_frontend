import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Verification } from '../models/api.models';

export interface InfosApplication { application: string; institution: string; equipeProjet: string; version: string; }

@Injectable({ providedIn: 'root' })
export class PublicService {
  private http = inject(HttpClient);
  private api = environment.apiUrl + '/public';
  readonly infos$: Observable<InfosApplication> = this.http.get<InfosApplication>(`${this.api}/infos`).pipe(shareReplay(1));

  verifier(code: string): Observable<Verification> {
    return this.http.get<Verification>(`${this.api}/verification/${encodeURIComponent(code)}`);
  }
}
