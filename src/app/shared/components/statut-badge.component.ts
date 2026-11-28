import { Component, Input } from '@angular/core';

const ICONES: Record<string, string> = {
  BROUILLON: 'pencil', SOUMIS: 'send', VERIFIE: 'check2', VALIDE: 'patch-check', IMPRIME: 'printer', REJETE: 'x-octagon'
};

@Component({
  selector: 'app-statut-badge',
  standalone: true,
  template: `<span class="badge" [class]="statut"><i class="bi" [class]="'bi-' + (icones[statut] || 'circle')"></i>{{ libelle }}</span>`
})
export class StatutBadgeComponent {
  @Input() statut = '';
  @Input() libelle = '';
  icones = ICONES;
}
