import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BoiteNoeud, DepotNoeud, DossierArchive, EtagereNoeud } from '../../core/models/api.models';
import { ArchiveService } from '../../core/services/archive.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { DialogueService } from '../../shared/components/dialogue.service';
import { DossierIconeComponent } from '../../shared/components/dossier-icone.component';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';
import { PlanEtagereComponent } from '../../shared/components/plan-etagere.component';

type Edition =
  | { type: 'depot'; id: number | null; code: string; libelle: string; localisation: string; description: string; actif: boolean }
  | { type: 'etagere'; id: number | null; depotId: number; code: string; libelle: string; nombreNiveaux: number; description: string; actif: boolean }
  | { type: 'boite'; id: number | null; etagereId: number; code: string; niveau: number; rang: number; capacite: number; libelle: string; actif: boolean }
  | { type: 'generer'; etagereId: number; boitesParNiveau: number; capacite: number };

/** Configuration des emplacements physiques : dépôts › étagères (niveaux) › boîtes. */
@Component({
  selector: 'app-emplacements',
  standalone: true,
  imports: [FormsModule, RouterLink, PageEnteteComponent, PlanEtagereComponent, DossierIconeComponent],
  template: `
    <app-page-entete titre="Emplacements des archives" sousTitre="Dépôts (salles), étagères découpées en niveaux, et boîtes : le logiciel indique où se trouve chaque dossier" icone="bookshelf">
      <a class="btn" routerLink="/archives"><i class="bi bi-arrow-left"></i> Répertoire</a>
      @if (gestion) { <button class="btn primaire" (click)="nouveauDepot()"><i class="bi bi-plus-lg"></i> Nouveau dépôt</button> }
    </app-page-entete>

    <div class="guide carte">
      <div><span class="n">1</span><b>Dépôt</b> la salle d'archives (ex. A – Salle des archives foncières)</div>
      <i class="bi bi-chevron-right"></i>
      <div><span class="n">2</span><b>Étagère</b> le rayonnage, avec son nombre de niveaux (1 = en haut)</div>
      <i class="bi bi-chevron-right"></i>
      <div><span class="n">3</span><b>Boîtes</b> générées d'un clic sur chaque niveau, avec leur capacité</div>
      <i class="bi bi-chevron-right"></i>
      <div><span class="n">4</span><b>Dossiers</b> rangés dans les boîtes depuis leur fiche</div>
    </div>

    <div class="corps">
      <aside>
        @for (d of depots(); track d.id) {
          <div class="carte depot" [class.inactif]="!d.actif">
            <div class="depot-entete">
              <i class="bi bi-building"></i>
              <div><b>Dépôt {{ d.code }}</b><small>{{ d.libelle }}{{ d.localisation ? ' · ' + d.localisation : '' }}</small></div>
              @if (gestion) {
                <button class="btn icone lien petit" title="Modifier" (click)="modifierDepot(d)"><i class="bi bi-pencil"></i></button>
                <button class="btn icone lien petit" title="Supprimer" (click)="supprimerDepot(d)"><i class="bi bi-trash"></i></button>
              }
            </div>
            <div class="jauge"><span [style.width.%]="taux(d.nombreDossiers, d.capacite)"></span></div>
            <small class="doux">{{ d.nombreDossiers }} dossiers · capacité {{ d.capacite }}</small>
            @for (e of d.etageres; track e.id) {
              <button class="etagere" [class.actif]="etagereId() === e.id" (click)="choisirEtagere(e.id)">
                <i class="bi bi-bookshelf"></i> Étagère {{ e.code }} <small>{{ e.nombreNiveaux }} niv. · {{ e.boites.length }} boîtes</small>
                <span class="compte">{{ e.nombreDossiers }}/{{ e.capacite }}</span>
              </button>
            }
            @if (gestion) { <button class="btn petit lien ajout" (click)="nouvelleEtagere(d)"><i class="bi bi-plus-circle"></i> Ajouter une étagère</button> }
          </div>
        } @empty {
          <div class="carte vide"><i class="bi bi-building-add"></i> Aucun dépôt. Commencez par créer la salle d'archives.</div>
        }
      </aside>

      <section>
        @if (etagereCourante(); as e) {
          <div class="carte">
            <div class="ligne entre mb">
              <div><h3 class="sans-marge">Étagère {{ e.code }} {{ e.libelle ? '– ' + e.libelle : '' }}</h3>
                <small class="doux">{{ e.nombreNiveaux }} niveaux · {{ e.boites.length }} boîtes · {{ e.nombreDossiers }} dossiers sur {{ e.capacite }} places{{ e.description ? ' · ' + e.description : '' }}</small></div>
              @if (gestion) {
                <div class="ligne">
                  <button class="btn petit primaire" (click)="generer(e)"><i class="bi bi-grid-3x2-gap"></i> Générer les boîtes</button>
                  <button class="btn petit" (click)="nouvelleBoite(e)"><i class="bi bi-plus-lg"></i> Boîte</button>
                  <button class="btn petit" (click)="modifierEtagere(e)"><i class="bi bi-pencil"></i></button>
                  <button class="btn petit" (click)="supprimerEtagere(e)"><i class="bi bi-trash"></i></button>
                </div>
              }
            </div>
            <app-plan-etagere [etagere]="e" [selection]="true" [bloquerPleines]="false" [boiteActive]="boite()?.id ?? null" (boiteChoisie)="choisirBoite($event)" />
            <p class="aide mt-s"><i class="bi bi-hand-index"></i> Cliquez sur une boîte pour voir les dossiers qu'elle contient.</p>
          </div>

          @if (boite(); as b) {
            <div class="carte mt">
              <div class="ligne entre mb">
                <div><h3 class="sans-marge"><i class="bi bi-box-seam"></i> Boîte {{ b.code }}</h3>
                  <small class="doux">Niveau {{ b.niveau }}, {{ b.rang }}<sup>e</sup> en partant de la gauche · {{ b.nombreDossiers }} / {{ b.capacite }} dossiers{{ b.libelle ? ' · ' + b.libelle : '' }}</small></div>
                @if (gestion) {
                  <div class="ligne">
                    <button class="btn petit" (click)="modifierBoite(e, b)"><i class="bi bi-pencil"></i> Modifier</button>
                    <button class="btn petit" (click)="supprimerBoite(b)"><i class="bi bi-trash"></i></button>
                  </div>
                }
              </div>
              <div class="contenu">
                @for (x of contenu(); track x.id) {
                  <a class="ligne-dossier" [routerLink]="['/archives/dossiers', x.id]">
                    <span class="pos">#{{ position(x) }}</span>
                    <app-dossier-icone [taille]="26" [statut]="x.statut" />
                    <span><b>{{ x.proprietaire }}</b> / <span class="mono">{{ x.numeroCadastral || '—' }}</span></span>
                    <span class="doux mono">{{ x.cote }}</span>
                    @if (x.statut === 'SORTI') { <span class="badge alerte">Sorti</span> }
                  </a>
                } @empty { <div class="doux">Boîte vide.</div> }
              </div>
            </div>
          }
        } @else {
          <div class="carte vide grand"><i class="bi bi-bookshelf"></i> Choisissez une étagère à gauche pour voir son plan.</div>
        }
      </section>
    </div>

    @if (edition(); as ed) {
      <div class="voile">
        <div class="modale">
          <div class="modale-entete"><h2>{{ titreEdition() }}</h2>
            <button class="btn icone lien" (click)="edition.set(null)"><i class="bi bi-x-lg"></i></button></div>
          <div class="modale-corps">
            @switch (ed.type) {
              @case ('depot') {
                <div class="grille g2">
                  <div class="champ"><label>Code <span class="requis">*</span></label><input [(ngModel)]="$any(ed).code" class="mono" placeholder="A" /></div>
                  <div class="champ"><label>Libellé <span class="requis">*</span></label><input [(ngModel)]="$any(ed).libelle" placeholder="Salle des archives foncières" /></div>
                  <div class="champ span2"><label>Localisation</label><input [(ngModel)]="$any(ed).localisation" placeholder="Bâtiment principal, rez-de-chaussée, porte 3" /></div>
                  <div class="champ span2"><label>Description</label><input [(ngModel)]="$any(ed).description" /></div>
                  <label class="case"><input type="checkbox" [(ngModel)]="$any(ed).actif" /> Actif</label>
                </div>
              }
              @case ('etagere') {
                <div class="grille g2">
                  <div class="champ"><label>Dépôt</label><select [(ngModel)]="$any(ed).depotId">@for (d of depots(); track d.id) { <option [ngValue]="d.id">{{ d.code }} – {{ d.libelle }}</option> }</select></div>
                  <div class="champ"><label>Code <span class="requis">*</span></label><input [(ngModel)]="$any(ed).code" class="mono" placeholder="E01" /></div>
                  <div class="champ"><label>Nombre de niveaux <span class="requis">*</span></label><input type="number" min="1" max="20" [(ngModel)]="$any(ed).nombreNiveaux" /></div>
                  <div class="champ"><label>Libellé</label><input [(ngModel)]="$any(ed).libelle" placeholder="ex. Mukaza 2020-2026" /></div>
                  <div class="champ span2"><label>Description</label><input [(ngModel)]="$any(ed).description" /></div>
                  <label class="case"><input type="checkbox" [(ngModel)]="$any(ed).actif" /> Active</label>
                </div>
              }
              @case ('boite') {
                <div class="grille g2">
                  <div class="champ"><label>Code <span class="requis">*</span></label><input [(ngModel)]="$any(ed).code" class="mono" /></div>
                  <div class="champ"><label>Capacité (dossiers) <span class="requis">*</span></label><input type="number" min="1" [(ngModel)]="$any(ed).capacite" /></div>
                  <div class="champ"><label>Niveau <span class="requis">*</span></label><input type="number" min="1" [(ngModel)]="$any(ed).niveau" /></div>
                  <div class="champ"><label>Rang sur le niveau <span class="requis">*</span></label><input type="number" min="1" [(ngModel)]="$any(ed).rang" /></div>
                  <div class="champ span2"><label>Libellé</label><input [(ngModel)]="$any(ed).libelle" placeholder="ex. Rohero 4500 à 4600" /></div>
                  <label class="case"><input type="checkbox" [(ngModel)]="$any(ed).actif" /> Active</label>
                </div>
              }
              @case ('generer') {
                <p class="doux">Crée les boîtes manquantes sur <b>chaque niveau</b> de l'étagère. Codes : <span class="mono">DÉPÔT-ÉTAGÈRE-N(niveau)-B(rang)</span>, ex. <span class="mono">A-E01-N2-B04</span>. Les boîtes existantes ne sont pas modifiées.</p>
                <div class="grille g2">
                  <div class="champ"><label>Boîtes par niveau</label><input type="number" min="1" max="50" [(ngModel)]="$any(ed).boitesParNiveau" /></div>
                  <div class="champ"><label>Capacité de chaque boîte</label><input type="number" min="1" [(ngModel)]="$any(ed).capacite" /></div>
                </div>
              }
            }
          </div>
          <div class="modale-pied">
            <button class="btn" (click)="edition.set(null)">Annuler</button>
            <button class="btn primaire" (click)="enregistrer()">Enregistrer</button>
          </div>
        </div>
      </div>
    }`,
  styles: [`
    .guide { display:flex; align-items:center; gap:.6rem; flex-wrap:wrap; padding:.7rem 1rem; margin-bottom:1rem; font-size:.8rem; color:var(--texte-doux);
      > div { display:flex; gap:.4rem; align-items:center; } b { color:var(--texte); } > i { color:#cbd5e1; }
      .n { width:20px; height:20px; border-radius:50%; background:var(--primaire); color:#fff; display:inline-flex; align-items:center; justify-content:center; font-size:.7rem; } }
    .corps { display:grid; grid-template-columns: 330px 1fr; gap:1rem; align-items:start; }
    .depot { padding:.8rem; margin-bottom:.8rem; display:flex; flex-direction:column; gap:.35rem; &.inactif { opacity:.6; } }
    .depot-entete { display:flex; gap:.6rem; align-items:center; > i { font-size:1.4rem; color:var(--primaire); } > div { flex:1; display:flex; flex-direction:column; } small { color:var(--texte-doux); font-size:.75rem; } }
    .jauge { height:6px; background:#e2e8f0; border-radius:3px; overflow:hidden; span { display:block; height:100%; background:#84cc16; } }
    .etagere { display:flex; align-items:center; gap:.45rem; border:1px solid var(--bord); background:#fff; border-radius:8px; padding:.45rem .6rem; cursor:pointer;
      font-family:inherit; font-size:.84rem; text-align:left; small { color:var(--texte-doux); font-size:.7rem; }
      &:hover { background:#f8fafc; } &.actif { border-color:var(--primaire); background:var(--primaire-clair); } }
    .compte { margin-left:auto; font-size:.7rem; background:#e2e8f0; border-radius:10px; padding:0 .45rem; }
    .ajout { align-self:flex-start; }
    .vide { padding:1.5rem; color:var(--texte-doux); text-align:center; display:flex; flex-direction:column; gap:.5rem; align-items:center; i { font-size:2rem; color:#cbd5e1; } }
    .vide.grand { padding:4rem 1rem; }
    .mb { margin-bottom:.7rem; } .mt { margin-top:1rem; }
    .contenu { display:flex; flex-direction:column; gap:.2rem; max-height:360px; overflow:auto; }
    .ligne-dossier { display:grid; grid-template-columns: 38px 30px 1fr auto auto; gap:.5rem; align-items:center; padding:.3rem .4rem; border-radius:6px; color:var(--texte); font-size:.84rem;
      &:hover { background:#f1f5f9; } .pos { font-family:ui-monospace,monospace; color:var(--texte-doux); font-size:.75rem; } }
    .case { display:flex; gap:.4rem; align-items:center; }
    @media (max-width: 1000px) { .corps { grid-template-columns: 1fr; } }
  `]
})
export class EmplacementsComponent implements OnInit {
  private service = inject(ArchiveService);
  private toast = inject(ToastService);
  private dialogue = inject(DialogueService);
  gestion = inject(AuthService).aPermission('ARCHIVE_EMPLACEMENT_MANAGE');

  depots = signal<DepotNoeud[]>([]);
  etagereId = signal<number | null>(null);
  boite = signal<BoiteNoeud | null>(null);
  contenu = signal<DossierArchive[]>([]);
  edition = signal<Edition | null>(null);

  etagereCourante = computed(() => this.depots().flatMap(d => d.etageres).find(e => e.id === this.etagereId()) ?? null);

  ngOnInit(): void { this.charger(); }

  charger(): void {
    this.service.emplacements().subscribe(d => {
      this.depots.set(d);
      if (!this.etagereId()) { const e = d.flatMap(x => x.etageres)[0]; if (e) this.etagereId.set(e.id); }
      const b = this.boite();
      if (b) this.boite.set(d.flatMap(x => x.etageres).flatMap(e => e.boites).find(x => x.id === b.id) ?? null);
    });
  }

  choisirEtagere(id: number): void { this.etagereId.set(id); this.boite.set(null); }

  choisirBoite(b: BoiteNoeud): void {
    this.boite.set(b);
    this.service.dossiersBoite(b.id).subscribe(l => this.contenu.set(l));
  }

  position(x: DossierArchive): string { return (x.emplacement ?? '').split('#')[1] ?? ''; }

  taux(n: number, c: number): number { return c ? Math.min(100, Math.round(n / c * 100)) : 0; }

  titreEdition(): string {
    const e = this.edition();
    if (!e) return '';
    if (e.type === 'generer') return 'Générer les boîtes de l\'étagère';
    if (e.id) return { depot: 'Modifier le dépôt', etagere: 'Modifier l\'étagère', boite: 'Modifier la boîte' }[e.type];
    return { depot: 'Nouveau dépôt', etagere: 'Nouvelle étagère', boite: 'Nouvelle boîte' }[e.type];
  }

  nouveauDepot(): void { this.edition.set({ type: 'depot', id: null, code: '', libelle: '', localisation: '', description: '', actif: true }); }
  modifierDepot(d: DepotNoeud): void {
    this.edition.set({ type: 'depot', id: d.id, code: d.code, libelle: d.libelle, localisation: d.localisation ?? '', description: d.description ?? '', actif: d.actif });
  }
  nouvelleEtagere(d: DepotNoeud): void {
    const n = d.etageres.length + 1;
    this.edition.set({ type: 'etagere', id: null, depotId: d.id, code: 'E' + String(n).padStart(2, '0'), libelle: '', nombreNiveaux: 5, description: '', actif: true });
  }
  modifierEtagere(e: EtagereNoeud): void {
    const d = this.depots().find(x => x.etageres.some(y => y.id === e.id))!;
    this.edition.set({ type: 'etagere', id: e.id, depotId: d.id, code: e.code, libelle: e.libelle ?? '', nombreNiveaux: e.nombreNiveaux, description: e.description ?? '', actif: e.actif });
  }
  nouvelleBoite(e: EtagereNoeud): void {
    const d = this.depots().find(x => x.etageres.some(y => y.id === e.id))!;
    const rang = Math.max(0, ...e.boites.filter(b => b.niveau === 1).map(b => b.rang)) + 1;
    this.edition.set({ type: 'boite', id: null, etagereId: e.id, code: `${d.code}-${e.code}-N1-B${String(rang).padStart(2, '0')}`, niveau: 1, rang, capacite: 50, libelle: '', actif: true });
  }
  modifierBoite(e: EtagereNoeud, b: BoiteNoeud): void {
    this.edition.set({ type: 'boite', id: b.id, etagereId: e.id, code: b.code, niveau: b.niveau, rang: b.rang, capacite: b.capacite, libelle: b.libelle ?? '', actif: b.actif });
  }
  generer(e: EtagereNoeud): void { this.edition.set({ type: 'generer', etagereId: e.id, boitesParNiveau: 6, capacite: 50 }); }

  enregistrer(): void {
    const e = this.edition()!;
    const fin = { next: (r: { message: string }) => { this.toast.succes(r.message); this.edition.set(null); this.charger(); },
                  error: async (x: unknown) => this.toast.erreur(await messageErreur(x)) };
    switch (e.type) {
      case 'depot': this.service.enregistrerDepot(e.id, e).subscribe(fin); break;
      case 'etagere': this.service.enregistrerEtagere(e.id, e).subscribe(r => { fin.next(r); if (!e.id) this.etagereId.set(null); }, fin.error); break;
      case 'boite': this.service.enregistrerBoite(e.id, e).subscribe(fin); break;
      case 'generer': this.service.genererBoites(e.etagereId, e.boitesParNiveau, e.capacite).subscribe(fin); break;
    }
  }

  async supprimerDepot(d: DepotNoeud): Promise<void> {
    if (!await this.dialogue.confirmer('Supprimer le dépôt', `Supprimer le dépôt ${d.code} ? Il doit être vide.`, 'Supprimer', true)) return;
    this.service.supprimerDepot(d.id).subscribe({ next: r => { this.toast.succes(r.message); this.charger(); }, error: async x => this.toast.erreur(await messageErreur(x)) });
  }
  async supprimerEtagere(e: EtagereNoeud): Promise<void> {
    if (!await this.dialogue.confirmer('Supprimer l\'étagère', `Supprimer l'étagère ${e.code} ? Elle doit être sans boîte.`, 'Supprimer', true)) return;
    this.service.supprimerEtagere(e.id).subscribe({ next: r => { this.toast.succes(r.message); this.etagereId.set(null); this.charger(); }, error: async x => this.toast.erreur(await messageErreur(x)) });
  }
  async supprimerBoite(b: BoiteNoeud): Promise<void> {
    if (!await this.dialogue.confirmer('Supprimer la boîte', `Supprimer la boîte ${b.code} ? Elle doit être vide.`, 'Supprimer', true)) return;
    this.service.supprimerBoite(b.id).subscribe({ next: r => { this.toast.succes(r.message); this.boite.set(null); this.charger(); }, error: async x => this.toast.erreur(await messageErreur(x)) });
  }
}
