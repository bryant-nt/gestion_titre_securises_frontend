import { Component, Input } from '@angular/core';

/** Icône de dossier d'archive : verte = rangée, rouge = pas encore archivée (à classer), orange = sortie. */
@Component({
  selector: 'app-dossier-icone',
  standalone: true,
  template: `
    <svg [attr.width]="taille" [attr.height]="taille * 0.86" viewBox="0 0 120 103" aria-hidden="true">
      <defs>
        <linearGradient [attr.id]="'dos-' + uid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" [attr.stop-color]="c.dos1" /><stop offset="1" [attr.stop-color]="c.dos2" />
        </linearGradient>
        <linearGradient [attr.id]="'face-' + uid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" [attr.stop-color]="c.face1" /><stop offset="1" [attr.stop-color]="c.face2" />
        </linearGradient>
      </defs>
      <!-- dos de la chemise -->
      <path d="M6 14 Q6 6 14 6 H44 Q49 6 52 10 L57 16 H106 Q114 16 114 24 V92 Q114 99 107 99 H13 Q6 99 6 92 Z" [attr.fill]="'url(#dos-' + uid + ')'" />
      <!-- feuilles -->
      <rect x="15" y="20" width="86" height="60" rx="2" fill="#f4f4f2" />
      <rect x="18" y="16" width="84" height="60" rx="2" fill="#ffffff" />
      <line x1="26" y1="28" x2="88" y2="28" stroke="#dfe3e8" stroke-width="2" />
      <line x1="26" y1="35" x2="80" y2="35" stroke="#dfe3e8" stroke-width="2" />
      @if (pieces > 1) { <rect x="21" y="12" width="80" height="60" rx="2" fill="#fbfbfa" /> }
      <!-- face avant -->
      <path d="M4 40 Q4 33 11 33 H45 Q50 33 53 29 L56 25 Q58 22 63 22 H109 Q116 22 116 29 V92 Q116 99 109 99 H11 Q4 99 4 92 Z" [attr.fill]="'url(#face-' + uid + ')'" />
      <path d="M8 41 Q8 37 12 37 H46 Q51 37 54 33 L57 29 Q59 26 64 26 H108" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="2" />
    </svg>`,
  styles: [`:host { display:inline-flex; filter: drop-shadow(0 3px 4px rgba(15, 23, 42, .18)); }`]
})
export class DossierIconeComponent {
  private static compteur = 0;
  uid = ++DossierIconeComponent.compteur;
  @Input() taille = 72;
  @Input() pieces = 2;
  @Input() set statut(s: string | null | undefined) {
    this.c = s === 'SORTI' ? COULEURS.sorti : s === 'NON_CLASSE' ? COULEURS.nonClasse : COULEURS.enPlace;
  }
  c = COULEURS.enPlace;
}

const COULEURS = {
  enPlace: { dos1: '#a8cf4a', dos2: '#86b22f', face1: '#c2e266', face2: '#97c43a' },
  nonClasse: { dos1: '#d9381e', dos2: '#a8230f', face1: '#ef5a3a', face2: '#c92f17' },
  sorti: { dos1: '#f2b552', dos2: '#d98f1f', face1: '#ffcf72', face2: '#eaa433' }
};
