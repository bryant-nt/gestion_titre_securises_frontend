import { Injectable, signal } from '@angular/core';

export interface Dialogue {
  type: 'confirmer' | 'motif' | 'saisie';
  titre: string;
  message: string;
  bouton: string;
  danger: boolean;
  etiquette?: string;
  valeur?: string;
  minimum?: number;
  resoudre: (v: string | boolean | null) => void;
}

/** Boîtes de dialogue globales : confirmation et saisie d'un motif obligatoire. */
@Injectable({ providedIn: 'root' })
export class DialogueService {
  readonly courant = signal<Dialogue | null>(null);

  confirmer(titre: string, message: string, bouton = 'Confirmer', danger = false): Promise<boolean> {
    return new Promise(res => this.courant.set({ type: 'confirmer', titre, message, bouton, danger,
      resoudre: v => res(v === true) }));
  }

  /** Demande un motif (obligatoire, 5 caractères minimum). Renvoie null si annulé. */
  motif(titre: string, message: string, bouton = 'Valider', danger = true, etiquette = 'Motif'): Promise<string | null> {
    return new Promise(res => this.courant.set({ type: 'motif', titre, message, bouton, danger, etiquette, minimum: 5,
      resoudre: v => res(typeof v === 'string' ? v : null) }));
  }

  saisie(titre: string, message: string, etiquette: string, bouton = 'Valider', valeur = ''): Promise<string | null> {
    return new Promise(res => this.courant.set({ type: 'saisie', titre, message, bouton, danger: false, etiquette, valeur, minimum: 0,
      resoudre: v => res(typeof v === 'string' ? v : null) }));
  }

  fermer(v: string | boolean | null) {
    const d = this.courant();
    this.courant.set(null);
    d?.resoudre(v);
  }
}
