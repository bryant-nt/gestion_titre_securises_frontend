import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Parametre } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';

@Component({
  selector: 'app-parametres',
  standalone: true,
  imports: [FormsModule, DatePipe, PageEnteteComponent],
  template: `
    <app-page-entete titre="Paramètres et impression" icone="sliders" sousTitre="Conservateur, annotation du verso, format du papier sécurisé, calage, sécurité">
      <button class="btn primaire" (click)="enregistrer()"><i class="bi bi-save"></i> Enregistrer</button>
    </app-page-entete>
    <div class="message info"><i class="bi bi-printer"></i><span>
      <b>Calage du papier sécurisé :</b> imprimez un aperçu sur une feuille blanche, superposez-la au papier sécurisé contre une vitre,
      puis ajustez le décalage horizontal / vertical (en mm) jusqu'à ce que le texte tombe exactement dans les zones prévues.</span></div>
    <div class="grille g2">
      @for (g of groupes(); track g.nom) {
        <div class="carte">
          <div class="carte-titre"><i class="bi bi-gear"></i> {{ g.nom }}</div>
          <div class="pile">
            @for (p of g.parametres; track p.cle) {
              <div class="champ">
                <label>{{ p.libelle }}</label>
                @if (p.type === 'BOOLEEN') {
                  <select [(ngModel)]="valeurs[p.cle]"><option value="true">Oui</option><option value="false">Non</option></select>
                } @else if ((valeurs[p.cle] || '').length > 80) {
                  <textarea rows="3" [(ngModel)]="valeurs[p.cle]"></textarea>
                } @else {
                  <input [(ngModel)]="valeurs[p.cle]" [attr.inputmode]="p.type === 'NOMBRE' ? 'decimal' : null" />
                }
                <span class="aide mono">{{ p.cle }}@if (p.modifiePar) { · modifié par {{ p.modifiePar }} le {{ p.modifieLe | date: 'dd/MM/yyyy HH:mm' }} }</span>
              </div>
            }
          </div>
        </div>
      }
    </div>`
})
export class ParametresComponent implements OnInit {
  private admin = inject(AdminService);
  private toast = inject(ToastService);
  parametres = signal<Parametre[]>([]);
  valeurs: Record<string, string> = {};
  groupes = computed(() => {
    const m = new Map<string, Parametre[]>();
    this.parametres().forEach(p => m.set(p.groupe, [...(m.get(p.groupe) ?? []), p]));
    return [...m.entries()].map(([nom, parametres]) => ({ nom, parametres }));
  });

  ngOnInit(): void { this.charger(); }

  charger(): void {
    this.admin.parametres().subscribe(l => {
      this.parametres.set(l);
      this.valeurs = Object.fromEntries(l.map(p => [p.cle, p.valeur ?? '']));
    });
  }

  enregistrer(): void {
    const modifies = this.parametres().filter(p => (p.valeur ?? '') !== this.valeurs[p.cle]).map(p => ({ cle: p.cle, valeur: this.valeurs[p.cle] }));
    if (!modifies.length) { this.toast.info('Aucune modification'); return; }
    this.admin.majParametres(modifies).subscribe({
      next: l => { this.parametres.set(l); this.toast.succes(`${modifies.length} paramètre(s) enregistré(s)`); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }
}
