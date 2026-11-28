import { Component, EventEmitter, Input, OnChanges, Output, computed, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { DocumentScanne } from '../../core/models/api.models';
import { iconeTypeDocument, libelleTypeDocument } from '../../core/utils/pieces';
import { tailleLisible } from '../../core/utils/fichiers';

/**
 * Fenêtre de versement à l'archive : l'agent coche les documents à archiver,
 * ou prend tout le dossier d'un clic. Il pourra corriger ensuite (ajouter / retirer).
 */
@Component({
  selector: 'app-selection-documents',
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="voile">
      <div class="modale large">
        <div class="modale-entete">
          <h2><i class="bi bi-archive"></i> {{ titre }}</h2>
          <button type="button" class="btn icone lien" (click)="annuler.emit()"><i class="bi bi-x-lg"></i></button>
        </div>
        <div class="modale-corps">
          @if (explication) { <p class="doux">{{ explication }}</p> }
          @if (documents.length === 0) {
            <div class="vide"><i class="bi bi-inbox"></i> Aucun document à verser{{ dejaTout ? ' : tous les documents sont déjà dans l\\'archive.' : '.' }}</div>
          } @else {
            <div class="barre">
              <label class="case"><input type="checkbox" [checked]="tout()" [indeterminate]="choix().size > 0 && !tout()" (change)="basculerTout()" />
                <b>Tout sélectionner</b></label>
              <span class="doux">{{ choix().size }} / {{ documents.length }} sélectionné(s)</span>
            </div>
            <ul class="liste">
              @for (d of documents; track d.id) {
                <li [class.coche]="choix().has(d.id)" (click)="basculer(d.id)">
                  <input type="checkbox" [checked]="choix().has(d.id)" (click)="$event.stopPropagation(); basculer(d.id)" />
                  <i class="bi" [class]="'bi ' + icone(d.typeDocument)"></i>
                  <span class="texte"><b>{{ libelle(d.typeDocument) }}</b><small>{{ d.nomOriginal }} · {{ d.pages }} p. · {{ taille(d.taille) }} · {{ d.creeLe | date: 'dd/MM/yyyy' }}</small></span>
                </li>
              }
            </ul>
          }
        </div>
        <div class="modale-pied">
          <button type="button" class="btn" (click)="annuler.emit()">Annuler</button>
          @if (documents.length) {
            <button type="button" class="btn" [disabled]="occupe" (click)="valider.emit(tousIds())"><i class="bi bi-folder-check"></i> Verser tout le dossier</button>
            <button type="button" class="btn primaire" [disabled]="occupe || choix().size === 0" (click)="valider.emit(selection())">
              <i class="bi bi-box-arrow-in-down"></i> Verser la sélection ({{ choix().size }})</button>
          }
        </div>
      </div>
    </div>`,
  styles: [`
    .barre { display:flex; justify-content:space-between; align-items:center; padding:.4rem .2rem .6rem; border-bottom:1px solid var(--bord); }
    .case { display:flex; gap:.5rem; align-items:center; cursor:pointer; }
    .liste { list-style:none; margin:.5rem 0 0; padding:0; max-height:50vh; overflow:auto; display:flex; flex-direction:column; gap:.3rem; }
    .liste li { display:grid; grid-template-columns:auto auto 1fr; gap:.6rem; align-items:center; padding:.5rem .6rem; border:1px solid var(--bord);
      border-radius:8px; cursor:pointer; > i { font-size:1.2rem; color:var(--primaire); } }
    .liste li.coche { background:#f0f7e6; border-color:#a8cf4a; }
    .texte { display:flex; flex-direction:column; small { color:var(--texte-doux); font-size:.75rem; } }
    .vide { padding:1.5rem; text-align:center; color:var(--texte-doux); }
  `]
})
export class SelectionDocumentsComponent implements OnChanges {
  @Input() documents: DocumentScanne[] = [];
  @Input() titre = 'Verser à l\'archive';
  @Input() explication = '';
  @Input() occupe = false;
  @Input() dejaTout = false;
  @Output() valider = new EventEmitter<number[]>();
  @Output() annuler = new EventEmitter<void>();

  choix = signal<Set<number>>(new Set());
  tout = computed(() => this.documents.length > 0 && this.choix().size === this.documents.length);

  ngOnChanges(): void {
    this.choix.set(new Set(this.documents.map(d => d.id)));   // par défaut : tout le dossier
  }

  basculer(id: number): void {
    const s = new Set(this.choix());
    if (s.has(id)) s.delete(id); else s.add(id);
    this.choix.set(s);
  }

  basculerTout(): void {
    this.choix.set(this.tout() ? new Set() : new Set(this.documents.map(d => d.id)));
  }

  selection(): number[] { return [...this.choix()]; }
  tousIds(): number[] { return this.documents.map(d => d.id); }
  libelle(t: string): string { return libelleTypeDocument(t); }
  icone(t: string): string { return iconeTypeDocument(t); }
  taille(o: number): string { return tailleLisible(o); }
}
