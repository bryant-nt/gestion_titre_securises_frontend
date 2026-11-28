import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActiviteUtilisateur } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';

const COLONNES: [string, string][] = [
  ['CREATION', 'Créations'], ['MODIFICATION', 'Modifications'], ['SUPPRESSION', 'Suppressions'], ['SOUMISSION', 'Soumissions'],
  ['VERIFICATION', 'Vérifications'], ['VALIDATION', 'Validations'], ['REJET', 'Rejets'], ['IMPRESSION', 'Impressions'],
  ['REIMPRESSION', 'Réimpressions'], ['TELEVERSEMENT', 'Documents'], ['RESTAURATION', 'Restaurations']
];

@Component({
  selector: 'app-activite',
  standalone: true,
  imports: [FormsModule, PageEnteteComponent],
  template: `
    <app-page-entete titre="Activité des agents" icone="people" sousTitre="Nombre d'actions par utilisateur sur la période" />
    <div class="carte">
      <div class="filtres">
        <div class="champ"><label>Du</label><input type="date" [(ngModel)]="du" (change)="charger()" /></div>
        <div class="champ"><label>Au</label><input type="date" [(ngModel)]="au" (change)="charger()" /></div>
        <button class="btn" (click)="du = ''; au = ''; charger()">Toute la période</button>
      </div>
      <div class="tableau-conteneur">
        <table class="tableau">
          <thead><tr><th>Utilisateur</th>@for (c of colonnes; track c[0]) { <th class="droite">{{ c[1] }}</th> }<th class="droite">Total</th></tr></thead>
          <tbody>
            @for (a of lignes(); track a.username) {
              <tr><td class="mono gras">{{ a.username }}</td>
                @for (c of colonnes; track c[0]) { <td class="droite" [class.doux]="!a.actions[c[0]]">{{ a.actions[c[0]] || 0 }}</td> }
                <td class="droite gras">{{ a.total }}</td></tr>
            } @empty { <tr><td [attr.colspan]="colonnes.length + 2"><div class="vide">Aucune activité</div></td></tr> }
          </tbody>
          @if (lignes().length) {
            <tfoot><tr><td class="gras">Total</td>@for (c of colonnes; track c[0]) { <td class="droite gras">{{ total(c[0]) }}</td> }
              <td class="droite gras">{{ totalGeneral() }}</td></tr></tfoot>
          }
        </table>
      </div>
    </div>`,
  styles: [`tfoot td { background:#f8fafc; padding:.6rem .75rem; border-top:2px solid var(--bord); }`]
})
export class ActiviteComponent implements OnInit {
  private admin = inject(AdminService);
  colonnes = COLONNES;
  lignes = signal<ActiviteUtilisateur[]>([]);
  totalGeneral = computed(() => this.lignes().reduce((s, l) => s + l.total, 0));
  du = ''; au = '';

  ngOnInit(): void { this.charger(); }

  charger(): void {
    this.admin.activite({ debut: this.du ? this.du + 'T00:00:00' : '', fin: this.au ? this.au + 'T23:59:59' : '' })
      .subscribe(l => this.lignes.set(l));
  }

  total(action: string): number {
    return this.lignes().reduce((s, l) => s + (l.actions[action] || 0), 0);
  }
}
