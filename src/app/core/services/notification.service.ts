import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Subscription, interval, startWith, switchMap, catchError, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MessageResponse, Notification, Page } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private http = inject(HttpClient);
  private api = environment.apiUrl + '/notifications';
  private abonnement?: Subscription;
  readonly nonLues = signal(0);

  demarrer(): void {
    this.arreter();
    this.abonnement = interval(environment.notificationsPolling).pipe(
      startWith(0),
      switchMap(() => this.http.get<{ nombre: number }>(`${this.api}/non-lues`).pipe(catchError(() => of({ nombre: 0 }))))
    ).subscribe(r => this.nonLues.set(r.nombre));
  }

  arreter(): void {
    this.abonnement?.unsubscribe();
  }

  liste(page = 0, size = 15) {
    return this.http.get<Page<Notification>>(this.api, { params: { page, size } });
  }

  marquerLue(id: number) {
    return this.http.post<MessageResponse>(`${this.api}/${id}/lue`, {});
  }

  toutLu() {
    return this.http.post<MessageResponse>(`${this.api}/tout-lu`, {});
  }

  rafraichir(): void {
    this.http.get<{ nombre: number }>(`${this.api}/non-lues`).subscribe(r => this.nonLues.set(r.nombre));
  }
}
