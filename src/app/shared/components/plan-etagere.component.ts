import { Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { ClasseurNoeud, EtagereNoeud } from '../../core/models/api.models';
import { codeCourt } from '../../core/utils/archives';

/**
 * Plan d'une étagère vue de face : niveaux de haut en bas, classeurs debout de gauche à droite.
 * Le classeur où se trouve le dossier (ou la fiche) clignote ; en mode sélection, on clique sur un classeur pour le choisir.
 */
@Component({
  selector: 'app-plan-etagere',
  standalone: true,
  template: `
    @if (etagereSig(); as e) {
      <div class="etagere">
        <div class="fronton"><i class="bi bi-bookshelf"></i> Étagère <b>{{ e.code }}</b>@if (e.libelle) { · {{ e.libelle }} }
          @if (chemin) { <span class="chemin">{{ chemin }}</span> }
          <span class="doux">{{ e.nombreDossiers }} / {{ e.capacite }} places</span></div>
        @for (n of niveaux(); track n.niveau) {
          <div class="niveau">
            <div class="num" [class.ici]="n.niveau === niveauActif()">N{{ n.niveau }}</div>
            <div class="tablette">
              @for (c of n.classeurs; track c.id) {
                <button type="button" class="classeur" [class.active]="c.id === classeurActif" [class.plein]="c.nombreDossiers >= c.capacite"
                        [class.inactif]="!c.actif" [class.selectionnable]="selection"
                        [disabled]="selection && bloquerPleins && (!c.actif || (c.nombreDossiers >= c.capacite && c.id !== classeurActif))"
                        [title]="c.code + (c.libelle ? ' – ' + c.libelle : '') + (c.divisionCode ? ' – Division ' + c.divisionCode : '') + ' – ' + c.nombreDossiers + '/' + c.capacite"
                        (click)="choisir(c)">
                  <span class="anneau"></span>
                  <span class="etiquette">
                    <b>{{ court(c.code) }}</b>
                    @if (c.divisionCode) { <span class="div">Div. {{ c.divisionCode }}</span> }
                    @else if (c.libelle) { <span class="div">{{ c.libelle }}</span> }
                  </span>
                  <span class="jauge"><span [style.height.%]="taux(c)"></span></span>
                  <span class="compte">{{ c.nombreDossiers }}/{{ c.capacite }}</span>
                  @if (c.id === classeurActif) { <span class="repere"><i class="bi bi-geo-alt-fill"></i></span> }
                </button>
              } @empty { <span class="vide">aucun classeur</span> }
            </div>
          </div>
        }
        <div class="pieds"><span></span><span></span></div>
      </div>
    }`,
  styles: [`
    .etagere { background:linear-gradient(#6b4f35,#5a4129); padding:.5rem .55rem .2rem; border-radius:8px; box-shadow: inset 0 0 0 2px rgba(0,0,0,.15); }
    .fronton { color:#f5ead9; font-size:.8rem; display:flex; gap:.4rem; align-items:center; margin-bottom:.4rem; flex-wrap:wrap;
      .chemin { background:rgba(255,255,255,.12); border-radius:10px; padding:0 .5rem; font-size:.7rem; }
      .doux { margin-left:auto; color:#e2d3bb; font-size:.72rem; } }
    .niveau { display:flex; align-items:stretch; gap:.35rem; margin-bottom:.35rem; }
    .num { width:30px; display:flex; align-items:center; justify-content:center; color:#f5ead9; font-size:.72rem; font-weight:700; border-radius:4px; }
    .num.ici { background:#f59e0b; color:#1f2937; }
    .tablette { flex:1; display:flex; gap:.25rem; flex-wrap:wrap; background:#efe6d6; border-bottom:6px solid #8a6a49; padding:.35rem .35rem 0; border-radius:3px 3px 0 0; min-height:94px; align-items:flex-end; }
    .classeur { position:relative; width:58px; height:88px; border:1px solid #1e3a5f; border-radius:3px 3px 0 0; background:linear-gradient(90deg,#24507f,#2f6aa6 45%,#24507f);
      display:flex; flex-direction:column; align-items:center; padding:5px 3px 3px; gap:3px; cursor:default; font-family:inherit; color:#fff; }
    .anneau { width:12px; height:12px; border-radius:50%; background:#cbd5e1; border:2px solid #1e3a5f; flex-shrink:0; }
    .etiquette { background:#fffef7; color:#1f2937; border-radius:2px; width:100%; padding:2px 1px; display:flex; flex-direction:column; align-items:center; line-height:1.05;
      b { font-size:.62rem; } .div { font-size:.52rem; color:#475569; max-width:100%; overflow:hidden; line-height:1.1;
        display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; word-break:break-word; } }
    .jauge { flex:1; width:6px; background:rgba(0,0,0,.25); border-radius:3px; overflow:hidden; display:flex; align-items:flex-end;
      span { display:block; width:100%; background:#a3e635; } }
    .compte { font-size:.55rem; color:#e2e8f0; }
    .classeur.plein { background:linear-gradient(90deg,#7f1d1d,#b91c1c 45%,#7f1d1d); border-color:#7f1d1d; .jauge span { background:#fecaca; } }
    .classeur.inactif { background:repeating-linear-gradient(45deg,#94a3b8,#94a3b8 4px,#a8b3c2 4px,#a8b3c2 8px); }
    .classeur.selectionnable { cursor:pointer; } .classeur.selectionnable:hover:not(:disabled) { outline:2px solid #f59e0b; outline-offset:1px; }
    .classeur:disabled { opacity:.5; }
    .classeur.active { background:linear-gradient(90deg,#b45309,#f59e0b 45%,#b45309); border-color:#92400e; animation: clignote 1.4s ease-in-out infinite; z-index:1; }
    .repere { position:absolute; top:-17px; left:50%; transform:translateX(-50%); color:#dc2626; font-size:1rem; }
    .vide { font-size:.72rem; color:#8a7558; font-style:italic; align-self:center; }
    .pieds { display:flex; justify-content:space-between; padding:0 .4rem; span { width:12px; height:8px; background:#4a3622; } }
    @keyframes clignote { 0%,100% { box-shadow:0 0 0 0 rgba(245,158,11,.7); } 50% { box-shadow:0 0 0 6px rgba(245,158,11,0); } }
  `]
})
export class PlanEtagereComponent {
  etagereSig = signal<EtagereNoeud | null>(null);
  @Input() set etagere(e: EtagereNoeud | null) { this.etagereSig.set(e); }
  classeurActifSig = signal<number | null>(null);
  @Input() set classeurActif(v: number | null) { this.classeurActifSig.set(v); }
  get classeurActif(): number | null { return this.classeurActifSig(); }
  /** « Bloc 1 › Magasin 2 », affiché sur le fronton. */
  @Input() chemin: string | null = null;
  @Input() selection = false;
  /** En classement, un classeur plein ou désactivé ne peut pas être choisi. */
  @Input() bloquerPleins = true;
  @Output() classeurChoisi = new EventEmitter<ClasseurNoeud>();

  niveaux = computed(() => {
    const e = this.etagereSig();
    if (!e) return [];
    return Array.from({ length: e.nombreNiveaux }, (_, i) => ({
      niveau: i + 1,
      classeurs: e.classeurs.filter(c => c.niveau === i + 1).sort((a, b) => a.rang - b.rang)
    }));
  });

  niveauActif = computed(() => this.etagereSig()?.classeurs.find(c => c.id === this.classeurActifSig())?.niveau ?? null);

  choisir(c: ClasseurNoeud): void { if (this.selection) this.classeurChoisi.emit(c); }
  taux(c: ClasseurNoeud): number { return Math.min(100, Math.round((c.nombreDossiers / Math.max(1, c.capacite)) * 100)); }
  court(code: string): string { return codeCourt(code); }
}
