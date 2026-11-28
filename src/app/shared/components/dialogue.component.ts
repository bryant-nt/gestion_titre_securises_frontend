import { Component, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogueService } from './dialogue.service';

@Component({
  selector: 'app-dialogue',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (service.courant(); as d) {
      <div class="voile" (keydown.escape)="service.fermer(null)">
        <div class="modale">
          <div class="modale-entete">
            <h2><i class="bi" [class]="d.danger ? 'bi-exclamation-triangle text-danger' : 'bi-question-circle'"></i> {{ d.titre }}</h2>
            <button class="btn icone lien" (click)="service.fermer(null)"><i class="bi bi-x-lg"></i></button>
          </div>
          <div class="modale-corps">
            <p>{{ d.message }}</p>
            @if (d.type !== 'confirmer') {
              <div class="champ">
                <label>{{ d.etiquette }} @if (d.type === 'motif') { <span class="requis">*</span> }</label>
                <textarea rows="4" [(ngModel)]="texte" [placeholder]="d.type === 'motif' ? 'Expliquez la raison (obligatoire)' : ''" autofocus></textarea>
                @if (d.type === 'motif' && texte.trim().length > 0 && texte.trim().length < (d.minimum ?? 5)) {
                  <span class="erreur">Au moins {{ d.minimum }} caractères.</span>
                }
              </div>
            }
          </div>
          <div class="modale-pied">
            <button class="btn" (click)="service.fermer(null)">Annuler</button>
            <button class="btn" [class.danger]="d.danger" [class.primaire]="!d.danger"
                    [disabled]="d.type === 'motif' && texte.trim().length < (d.minimum ?? 5)" (click)="valider()">{{ d.bouton }}</button>
          </div>
        </div>
      </div>
    }`,
  styles: [`.text-danger { color: var(--danger); }`]
})
export class DialogueComponent {
  service = inject(DialogueService);
  texte = '';

  constructor() {
    // Réinitialise la zone de texte à chaque nouvelle boîte de dialogue
    effect(() => { this.texte = this.service.courant()?.valeur ?? ''; });
  }

  valider() {
    const d = this.service.courant();
    if (!d) return;
    this.service.fermer(d.type === 'confirmer' ? true : this.texte.trim());
  }
}
