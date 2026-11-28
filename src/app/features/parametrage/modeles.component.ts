import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModeleTexte } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { DialogueService } from '../../shared/components/dialogue.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';

const CATEGORIES: Record<string, string> = { RECTO: 'Recto du titre', ACTE_ORIGINE: 'Acte d\'origine (paragraphe 2)', VERSO: 'Verso du titre' };

/** Textes fixes : modifiables par l'administrateur, appliqués automatiquement à tous les titres. */
@Component({
  selector: 'app-modeles',
  standalone: true,
  imports: [FormsModule, DatePipe, PageEnteteComponent],
  template: `
    <app-page-entete titre="Textes fixes du titre" icone="file-earmark-richtext"
      sousTitre="Ces textes s'appliquent à tous les titres. Les variables entre accolades sont remplacées automatiquement.">
      @if (gestion) { <button class="btn primaire" (click)="nouveau()"><i class="bi bi-plus-lg"></i> Nouveau type d'acte</button> }
    </app-page-entete>
    <div class="disposition">
      <div class="carte liste">
        @for (g of groupes(); track g.categorie) {
          <div class="groupe">{{ g.libelle }}</div>
          @for (m of g.modeles; track m.id) {
            <div class="modele" [class.actif]="m.id === courant()?.id" (click)="choisir(m)">
              <div><strong>{{ m.libelle }}</strong><br><small class="mono">{{ m.code }}</small></div>
              <div>@if (!m.actif) { <span class="badge danger">Inactif</span> } <span class="badge">v{{ m.versionModele }}</span></div>
            </div>
          }
        }
      </div>
      <div class="pile">
        @if (courant() || creation()) {
          <div class="carte">
            <div class="grille g3">
              <div class="champ"><label>Code</label><input class="mono" [(ngModel)]="edit.code" [disabled]="!creation()" placeholder="ACTE_DONATION" /></div>
              <div class="champ"><label>Libellé</label><input [(ngModel)]="edit.libelle" [disabled]="!gestion" /></div>
              <div class="champ"><label>Catégorie</label>
                <select [(ngModel)]="edit.categorie" [disabled]="!creation()">
                  <option value="RECTO">Recto</option><option value="ACTE_ORIGINE">Acte d'origine</option><option value="VERSO">Verso</option></select></div>
              <div class="champ span3"><label>Texte</label>
                <textarea rows="7" class="mono" [(ngModel)]="edit.contenu" [disabled]="!gestion"></textarea></div>
              <div class="champ span2"><label>Description / aide</label><input [(ngModel)]="edit.description" [disabled]="!gestion" /></div>
              <label class="case"><input type="checkbox" [(ngModel)]="edit.actif" [disabled]="!gestion || !!courant()?.systeme" /> Actif</label>
            </div>
            @if (courant(); as c) { <small class="doux">Version {{ c.versionModele }} · modifié {{ c.modifieLe ? (c.modifieLe | date: 'dd/MM/yyyy HH:mm') + ' par ' + c.modifiePar : 'jamais' }}</small> }
            <div class="message info mt"><i class="bi bi-info-circle"></i>
              <span>La modification s'applique à tous les titres <b>générés ensuite</b> (aperçus et impressions). Les titres déjà imprimés ne changent pas.</span></div>
            @if (gestion) {
              <div class="ligne entre">
                @if (courant() && !courant()!.systeme) { <button class="btn danger" (click)="supprimer()"><i class="bi bi-trash"></i> Supprimer</button> }
                <span class="espace"></span>
                <button class="btn primaire" (click)="enregistrer()"><i class="bi bi-save"></i> Enregistrer</button>
              </div>
            }
          </div>
        }
        <div class="carte">
          <div class="carte-titre"><i class="bi bi-braces"></i> Variables disponibles (cliquez pour insérer)</div>
          <div class="variables">
            @for (v of variables(); track v[0]) {
              <button class="variable" (click)="inserer(v[0])" [disabled]="!gestion"><span class="mono">{{ '{' + v[0] + '}' }}</span><small>{{ v[1] }}</small></button>
            }
          </div>
        </div>
      </div>
    </div>`,
  styles: [`.disposition { display:grid; grid-template-columns:340px 1fr; gap:1rem; align-items:start; }
            @media (max-width:1000px) { .disposition { grid-template-columns:1fr; } }
            .liste { padding:.5rem; } .groupe { font-size:.72rem; text-transform:uppercase; color:var(--texte-doux); padding:.7rem .6rem .3rem; letter-spacing:.05em; }
            .modele { display:flex; justify-content:space-between; gap:.5rem; padding:.6rem; border-radius:8px; cursor:pointer;
              &:hover { background:#f8fafc; } &.actif { background:var(--primaire-clair); } }
            .variables { display:grid; grid-template-columns:repeat(auto-fill, minmax(230px, 1fr)); gap:.4rem; }
            .variable { text-align:left; border:1px solid var(--bord); background:#fff; border-radius:8px; padding:.4rem .55rem; cursor:pointer;
              display:flex; flex-direction:column; &:hover:not(:disabled) { border-color:var(--primaire); } span { color:var(--primaire); font-size:.82rem; } small { color:var(--texte-doux); font-size:.72rem; } }
            .espace { flex:1; } .mt { margin:.8rem 0; }`]
})
export class ModelesComponent implements OnInit {
  private admin = inject(AdminService);
  private toast = inject(ToastService);
  private dialogue = inject(DialogueService);
  gestion = inject(AuthService).aPermission('MODELE_MANAGE');
  modeles = signal<ModeleTexte[]>([]);
  variables = signal<[string, string][]>([]);
  courant = signal<ModeleTexte | null>(null);
  creation = signal(false);
  edit = { code: '', libelle: '', categorie: 'ACTE_ORIGINE', contenu: '', description: '', actif: true };

  groupes = computed(() => Object.entries(CATEGORIES).map(([categorie, libelle]) =>
    ({ categorie, libelle, modeles: this.modeles().filter(m => m.categorie === categorie) })));

  ngOnInit(): void {
    this.charger();
    this.admin.variablesModeles().subscribe(v => this.variables.set(Object.entries(v)));
  }

  charger(id?: number): void {
    this.admin.modeles().subscribe(l => {
      this.modeles.set(l);
      const m = l.find(x => x.id === (id ?? this.courant()?.id)) ?? l[0];
      if (m) this.choisir(m);
    });
  }

  choisir(m: ModeleTexte): void {
    this.creation.set(false);
    this.courant.set(m);
    this.edit = { code: m.code, libelle: m.libelle, categorie: m.categorie, contenu: m.contenu, description: m.description ?? '', actif: m.actif };
  }

  nouveau(): void {
    this.courant.set(null);
    this.creation.set(true);
    this.edit = { code: 'ACTE_', libelle: '', categorie: 'ACTE_ORIGINE', contenu: 'est enregistré comme étant en vertu de ', description: '', actif: true };
  }

  inserer(v: string): void {
    this.edit.contenu = (this.edit.contenu || '') + '{' + v + '}';
  }

  enregistrer(): void {
    const c = this.courant();
    (c ? this.admin.modifierModele(c.id, this.edit) : this.admin.creerModele(this.edit)).subscribe({
      next: m => { this.toast.succes('Texte enregistré : il s\'appliquera à tous les titres'); this.charger(m.id); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  async supprimer(): Promise<void> {
    const c = this.courant();
    if (!c) return;
    const motif = await this.dialogue.motif('Supprimer le modèle', `« ${c.libelle} » sera envoyé à la corbeille.`, 'Supprimer');
    if (!motif) return;
    this.admin.supprimerModele(c.id, motif).subscribe({
      next: () => { this.toast.succes('Modèle envoyé à la corbeille'); this.courant.set(null); this.charger(); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }
}
