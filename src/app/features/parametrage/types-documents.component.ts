import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TypeDocumentRef, TypesDocumentService } from '../../core/services/types-document.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { DialogueService } from '../../shared/components/dialogue.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';

interface Edition { id: number | null; code: string; libelle: string; icone: string; description: string; ordre: number; actif: boolean; ajoutManuel: boolean; systeme: boolean; utilise: boolean; }

/** Types de documents scannés (table type_document) : ajout, libellé, icône, ordre, activation. */
@Component({
  selector: 'app-types-documents',
  standalone: true,
  imports: [FormsModule, PageEnteteComponent],
  template: `
    <app-page-entete titre="Types de documents" icone="files" sousTitre="Liste « Type du document à ajouter » utilisée pour les scans de l'indexation et de l'archive">
      <button class="btn primaire" (click)="nouveau()"><i class="bi bi-plus-lg"></i> Nouveau type</button>
    </app-page-entete>

    <div class="carte sans-pad">
      <table class="tableau">
        <thead><tr><th></th><th>Libellé</th><th>Code</th><th class="droite">Ordre</th><th class="droite">Documents</th><th>Proposé à l'ajout</th><th>État</th><th></th></tr></thead>
        <tbody>
          @for (t of service.types(); track t.code) {
            <tr [class.inactif]="!t.actif">
              <td class="ic"><i class="bi" [class]="'bi ' + t.icone"></i></td>
              <td><b>{{ t.libelle }}</b>@if (t.description) { <br><small class="doux">{{ t.description }}</small> }</td>
              <td class="mono">{{ t.code }} @if (t.systeme) { <span class="badge" title="Utilisé par les règles du logiciel : code figé, non supprimable">système</span> }</td>
              <td class="droite">{{ t.ordre }}</td>
              <td class="droite">{{ t.nombreDocuments }}</td>
              <td>@if (t.ajoutManuel) { <i class="bi bi-check-lg vert"></i> } @else { <span class="doux">non (automatique)</span> }</td>
              <td>@if (t.actif) { <span class="badge succes">Actif</span> } @else { <span class="badge">Désactivé</span> }</td>
              <td class="droite">
                <button class="btn icone lien petit" title="Modifier" (click)="modifier(t)"><i class="bi bi-pencil"></i></button>
                @if (!t.systeme && !t.nombreDocuments) { <button class="btn icone lien petit" title="Supprimer" (click)="supprimer(t)"><i class="bi bi-trash"></i></button> }
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    <p class="aide"><i class="bi bi-info-circle"></i> Un type déjà utilisé par des documents ne se supprime pas : désactivez-le, il ne sera plus proposé mais les anciens scans gardent leur libellé.</p>

    @if (edition(); as e) {
      <div class="voile">
        <div class="modale">
          <div class="modale-entete"><h2>{{ e.id ? 'Modifier le type de document' : 'Nouveau type de document' }}</h2>
            <button class="btn icone lien" (click)="edition.set(null)"><i class="bi bi-x-lg"></i></button></div>
          <div class="modale-corps">
            <div class="grille g2">
              <div class="champ span2"><label>Libellé <span class="requis">*</span></label>
                <input [(ngModel)]="e.libelle" (ngModelChange)="codeAuto(e)" placeholder="ex. Certificat d'enregistrement" /></div>
              <div class="champ"><label>Code <span class="requis">*</span></label>
                <input [(ngModel)]="e.code" class="mono" [disabled]="e.systeme || e.utilise" placeholder="CERTIFICAT_ENREGISTREMENT" />
                <small class="doux">{{ e.systeme ? 'Type système : code figé.' : (e.utilise ? 'Déjà utilisé : code figé.' : 'Rempli d\\'après le libellé.') }}</small></div>
              <div class="champ"><label>Ordre d'affichage</label><input type="number" min="0" [(ngModel)]="e.ordre" /></div>
              <div class="champ span2"><label>Description</label><input [(ngModel)]="e.description" placeholder="facultatif" /></div>
              <div class="champ span2"><label>Icône</label>
                <div class="icones">
                  @for (i of icones; track i) {
                    <button type="button" class="ico" [class.choisie]="e.icone === i" [title]="i" (click)="e.icone = i"><i class="bi" [class]="'bi ' + i"></i></button>
                  }
                </div></div>
              @if (!e.systeme) { <label class="case"><input type="checkbox" [(ngModel)]="e.actif" /> Actif</label> }
              @if (e.code !== 'DUPLICATA_TITRE') { <label class="case"><input type="checkbox" [(ngModel)]="e.ajoutManuel" /> Proposé dans « Type du document à ajouter »</label> }
            </div>
            <div class="apercu"><span class="doux">Aperçu :</span> <i class="bi" [class]="'bi ' + e.icone"></i> <b>{{ e.libelle || '…' }}</b></div>
          </div>
          <div class="modale-pied">
            <button class="btn" (click)="edition.set(null)">Annuler</button>
            <button class="btn primaire" [disabled]="!e.libelle.trim() || !e.code.trim() || occupe()" (click)="enregistrer(e)">Enregistrer</button>
          </div>
        </div>
      </div>
    }`,
  styles: [`
    .sans-pad { padding:0; overflow:auto; }
    .ic { width:40px; text-align:center; i { font-size:1.3rem; color:var(--primaire); } }
    tr.inactif { opacity:.55; }
    .vert { color:#16a34a; font-size:1.1rem; }
    .icones { display:grid; grid-template-columns: repeat(auto-fill, minmax(40px, 1fr)); gap:.3rem; }
    .ico { height:38px; border:1px solid var(--bord); background:#fff; border-radius:8px; cursor:pointer; font-size:1.15rem; color:#334155;
      &:hover { background:#f1f5f9; } &.choisie { border-color:var(--primaire); background:var(--primaire-clair); color:var(--primaire); } }
    .apercu { margin-top:.8rem; padding:.6rem .8rem; background:#f8fafc; border-radius:8px; display:flex; gap:.45rem; align-items:center; i { font-size:1.2rem; color:var(--primaire); } }
    .case { display:flex; gap:.4rem; align-items:center; }
  `]
})
export class TypesDocumentsComponent implements OnInit {
  service = inject(TypesDocumentService);
  private toast = inject(ToastService);
  private dialogue = inject(DialogueService);
  edition = signal<Edition | null>(null);
  occupe = signal(false);
  prochainOrdre = computed(() => Math.max(0, ...this.service.types().filter(t => t.code !== 'AUTRE').map(t => t.ordre)) + 10);

  icones = ['bi-file-earmark', 'bi-file-earmark-text', 'bi-file-earmark-pdf', 'bi-file-earmark-image', 'bi-file-earmark-lock', 'bi-file-earmark-check',
    'bi-journal-text', 'bi-journal-bookmark', 'bi-book', 'bi-patch-check', 'bi-award', 'bi-shield-check', 'bi-person-vcard', 'bi-person-lines-fill',
    'bi-people', 'bi-receipt', 'bi-receipt-cutoff', 'bi-cash-coin', 'bi-bank', 'bi-map', 'bi-geo-alt', 'bi-bounding-box-circles', 'bi-house',
    'bi-building', 'bi-exclamation-octagon', 'bi-envelope-paper', 'bi-pen', 'bi-bookmark-check', 'bi-clipboard-check', 'bi-folder2', 'bi-image', 'bi-camera'];

  ngOnInit(): void { this.service.charger(); }

  nouveau(): void {
    this.edition.set({ id: null, code: '', libelle: '', icone: 'bi-file-earmark', description: '', ordre: this.prochainOrdre(), actif: true, ajoutManuel: true, systeme: false, utilise: false });
  }

  modifier(t: TypeDocumentRef): void {
    this.edition.set({ id: t.id, code: t.code, libelle: t.libelle, icone: t.icone, description: t.description ?? '', ordre: t.ordre, actif: t.actif,
      ajoutManuel: t.ajoutManuel, systeme: t.systeme, utilise: t.nombreDocuments > 0 });
  }

  /** Nouveau type : le code suit le libellé (« Certificat d'enregistrement » → CERTIFICAT_D_ENREGISTREMENT). */
  codeAuto(e: Edition): void {
    if (e.id) return;
    e.code = e.libelle.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
  }

  enregistrer(e: Edition): void {
    this.occupe.set(true);
    this.service.enregistrer(e.id, { code: e.code, libelle: e.libelle, icone: e.icone, description: e.description, ordre: e.ordre, actif: e.actif, ajoutManuel: e.ajoutManuel })
      .subscribe({
        next: t => { this.occupe.set(false); this.edition.set(null); this.toast.succes(`Type « ${t.libelle} » enregistré`); },
        error: async x => { this.occupe.set(false); this.toast.erreur(await messageErreur(x)); }
      });
  }

  async supprimer(t: TypeDocumentRef): Promise<void> {
    if (!await this.dialogue.confirmer('Supprimer le type', `Supprimer le type « ${t.libelle} » ?`, 'Supprimer', true)) return;
    this.service.supprimer(t.id).subscribe({ next: r => this.toast.succes(r.message), error: async x => this.toast.erreur(await messageErreur(x)) });
  }
}
