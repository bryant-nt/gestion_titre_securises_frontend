import { Injectable, signal } from '@angular/core';

export interface Toast { id: number; type: 'succes' | 'erreur' | 'info' | 'alerte'; message: string; }

@Injectable({ providedIn: 'root' })
export class ToastService {
  private compteur = 0;
  readonly toasts = signal<Toast[]>([]);

  succes(message: string) { this.ajouter('succes', message); }
  erreur(message: string) { this.ajouter('erreur', message, 7000); }
  info(message: string) { this.ajouter('info', message); }
  alerte(message: string) { this.ajouter('alerte', message, 6000); }

  fermer(id: number) {
    this.toasts.update(l => l.filter(t => t.id !== id));
  }

  private ajouter(type: Toast['type'], message: string, duree = 4000) {
    const id = ++this.compteur;
    this.toasts.update(l => [...l, { id, type, message }]);
    setTimeout(() => this.fermer(id), duree);
  }
}
