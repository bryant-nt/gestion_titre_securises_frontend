import { Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { BoiteNoeud, EtagereNoeud } from '../../core/models/api.models';

/**
 * Plan d'une étagère vue de face : niveaux de haut en bas, boîtes de gauche à droite.
 * La boîte où se trouve le dossier clignote ; en mode sélection, on clique sur une boîte pour la choisir.
 */
@Component({
  selector: 'app-plan-etagere',
  standalone: true,
  template: `
    @if (etagereSig(); as e) {
      <div class="etagere">
        <div class="fronton"><i class="bi bi-bookshelf"></i> Étagère <b>{{ e.code }}</b>@if (e.libelle) { · {{ e.libelle }} }
          <span class="doux">{{ e.nombreDossiers }} / {{ e.capacite }} dossiers</span></div>
        @for (n of niveaux(); track n.niveau) {
          <div class="niveau">
            <div class="num" [class.ici]="n.niveau === niveauActif()">N{{ n.niveau }}</div>
            <div class="tablette">
              @for (b of n.boites; track b.id) {
                <button type="button" class="boite" [class.active]="b.id === boiteActive" [class.pleine]="b.nombreDossiers >= b.capacite"
                        [class.inactive]="!b.actif" [class.selectionnable]="selection" [disabled]="selection && bloquerPleines && (!b.actif || (b.nombreDossiers >= b.capacite && b.id !== boiteActive))"
                        [title]="b.code + ' – ' + b.nombreDossiers + '/' + b.capacite + ' dossiers'" (click)="choisir(b)">
                  <span class="code">{{ court(b.code) }}</span>
                  <span class="jauge"><span [style.width.%]="taux(b)"></span></span>
                  <span class="compte">{{ b.nombreDossiers }}/{{ b.capacite }}</span>
                  @if (b.id === boiteActive) { <span class="repere"><i class="bi bi-geo-alt-fill"></i></span> }
                </button>
              } @empty { <span class="vide">aucune boîte</span> }
            </div>
          </div>
        }
        <div class="pieds"><span></span><span></span></div>
      </div>
    }`,
  styles: [`
    .etagere { background:linear-gradient(#6b4f35,#5a4129); padding:.5rem .55rem .2rem; border-radius:8px; box-shadow: inset 0 0 0 2px rgba(0,0,0,.15); }
    .fronton { color:#f5ead9; font-size:.8rem; display:flex; gap:.4rem; align-items:center; margin-bottom:.4rem;
      .doux { margin-left:auto; color:#e2d3bb; font-size:.72rem; } }
    .niveau { display:flex; align-items:stretch; gap:.35rem; margin-bottom:.35rem; }
    .num { width:30px; display:flex; align-items:center; justify-content:center; color:#f5ead9; font-size:.72rem; font-weight:700; border-radius:4px; }
    .num.ici { background:#f59e0b; color:#1f2937; }
    .tablette { flex:1; display:flex; gap:.3rem; flex-wrap:wrap; background:#efe6d6; border-bottom:6px solid #8a6a49; padding:.35rem; border-radius:3px 3px 0 0; min-height:58px; align-items:flex-end; }
    .boite { position:relative; width:64px; height:50px; border:1px solid #b9a27e; border-radius:3px; background:linear-gradient(#e9d7b4,#d8c095);
      display:flex; flex-direction:column; justify-content:space-between; padding:3px 4px; cursor:default; font-family:inherit; }
    .boite.selectionnable { cursor:pointer; } .boite.selectionnable:hover:not(:disabled) { outline:2px solid var(--primaire); }
    .boite:disabled { opacity:.55; }
    .boite.pleine { background:linear-gradient(#e7c9b7,#d3a891); }
    .boite.inactive { background:repeating-linear-gradient(45deg,#ddd,#ddd 4px,#ccc 4px,#ccc 8px); }
    .boite.active { background:linear-gradient(#fde68a,#f59e0b); border-color:#b45309; animation: clignote 1.4s ease-in-out infinite; z-index:1; }
    .code { font-size:.62rem; font-weight:700; color:#4a3826; text-align:left; white-space:nowrap; overflow:hidden; }
    .jauge { height:4px; background:rgba(0,0,0,.12); border-radius:2px; overflow:hidden; span { display:block; height:100%; background:#4d7c0f; } }
    .pleine .jauge span { background:#b91c1c; }
    .compte { font-size:.58rem; color:#5b4630; text-align:right; }
    .repere { position:absolute; top:-15px; left:50%; transform:translateX(-50%); color:#dc2626; font-size:1rem; }
    .vide { font-size:.72rem; color:#8a7558; font-style:italic; }
    .pieds { display:flex; justify-content:space-between; padding:0 .4rem; span { width:12px; height:8px; background:#4a3622; } }
    @keyframes clignote { 0%,100% { box-shadow:0 0 0 0 rgba(245,158,11,.7); } 50% { box-shadow:0 0 0 6px rgba(245,158,11,0); } }
  `]
})
export class PlanEtagereComponent {
  etagereSig = signal<EtagereNoeud | null>(null);
  @Input() set etagere(e: EtagereNoeud | null) { this.etagereSig.set(e); }
  boiteActiveSig = signal<number | null>(null);
  @Input() set boiteActive(v: number | null) { this.boiteActiveSig.set(v); }
  get boiteActive(): number | null { return this.boiteActiveSig(); }
  @Input() selection = false;
  /** En classement, une boîte pleine ou désactivée ne peut pas être choisie. */
  @Input() bloquerPleines = true;
  @Output() boiteChoisie = new EventEmitter<BoiteNoeud>();

  niveaux = computed(() => {
    const e = this.etagereSig();
    if (!e) return [];
    return Array.from({ length: e.nombreNiveaux }, (_, i) => ({
      niveau: i + 1,
      boites: e.boites.filter(b => b.niveau === i + 1).sort((a, b) => a.rang - b.rang)
    }));
  });

  niveauActif = computed(() => this.etagereSig()?.boites.find(b => b.id === this.boiteActiveSig())?.niveau ?? null);

  choisir(b: BoiteNoeud): void { if (this.selection) this.boiteChoisie.emit(b); }
  taux(b: BoiteNoeud): number { return Math.min(100, Math.round((b.nombreDossiers / Math.max(1, b.capacite)) * 100)); }
  /** « A-E03-N2-B04 » → « B04 » */
  court(code: string): string { const m = code.match(/B\d+$/i); return m ? m[0] : code; }
}
