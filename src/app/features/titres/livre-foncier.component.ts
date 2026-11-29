import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TitreListItem, VolumeDetail, VolumeResume } from '../../core/models/api.models';
import { TitreService } from '../../core/services/titre.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';
import { StatutBadgeComponent } from '../../shared/components/statut-badge.component';

interface Case { folio: number; titres: TitreListItem[]; }

/**
 * Livre foncier : liste des volumes ; pour le volume choisi, la grille des folios (attribués / libres)
 * et tous les dossiers qui y sont inscrits, avec leurs numéros d'ordre général et spécial.
 */
@Component({
  selector: 'app-livre-foncier',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, DecimalPipe, PageEnteteComponent, StatutBadgeComponent],
  template: `
    <app-page-entete titre="Livre foncier" icone="book" sousTitre="Volumes et folios attribués : choisissez un volume pour voir tous les dossiers qui y sont inscrits">
      <a class="btn" routerLink="/titres"><i class="bi bi-arrow-left"></i> Titres fonciers</a>
    </app-page-entete>

    <div class="corps">
      <aside class="carte volumes">
        <div class="recherche"><i class="bi bi-search"></i><input [(ngModel)]="filtre" placeholder="Chercher un volume (ex. DXLVI)" /></div>
        @for (v of volumesFiltres(); track v.volume) {
          <button class="volume" [class.actif]="v.volume === choisi()" (click)="choisir(v.volume)">
            <i class="bi bi-book"></i>
            <div class="nom"><b>Vol. {{ v.volume }}</b>
              <small>{{ v.nombreTitres }} folio{{ v.nombreTitres > 1 ? 's' : '' }} attribué{{ v.nombreTitres > 1 ? 's' : '' }} sur {{ v.foliosParVolume }}</small>
              <span class="jauge"><span [style.width.%]="taux(v)"></span></span></div>
            @if (v.courant) { <span class="badge succes" title="Volume utilisé pour les premières délivrances">en cours</span> }
          </button>
        } @empty { <div class="vide">Aucun volume.</div> }
      </aside>

      <section>
        @if (detail(); as d) {
          <div class="carte">
            <div class="entete-volume">
              <div>
                <h2>Volume <span class="mono">{{ d.volume }}</span> @if (d.courant) { <span class="badge succes">volume en cours</span> }</h2>
                <div class="chiffres">
                  <span><b>{{ attribues() }}</b> folio(s) attribué(s)</span>
                  <span><b>{{ libres() }}</b> libre(s) sur {{ d.foliosParVolume }}</span>
                  <span><b>{{ d.titres.length }}</b> dossier(s)</span>
                  @if (d.prochainFolio) { <span>prochain folio proposé : <b class="mono">{{ d.prochainFolio }}</b></span> }
                  @if (doublons()) { <span class="alerte-txt"><i class="bi bi-exclamation-triangle"></i> {{ doublons() }} folio(s) avec plusieurs dossiers</span> }
                </div>
              </div>
              <div class="legende">
                <span><i class="carre attribue"></i> attribué</span><span><i class="carre imprime"></i> imprimé</span>
                <span><i class="carre libre"></i> libre</span><span><i class="carre double"></i> plusieurs dossiers</span>
              </div>
            </div>

            <div class="grille-folios">
              @for (c of cases(); track c.folio) {
                <button class="folio" [class.libre]="!c.titres.length" [class.imprime]="estImprime(c)" [class.double]="c.titres.length > 1"
                        [class.selection]="folioChoisi() === c.folio" [title]="infoBulle(c)" (click)="choisirFolio(c)">{{ c.folio }}</button>
              }
            </div>
          </div>

          <div class="carte sans-pad mt">
            <div class="barre-table">
              <b>Dossiers du volume {{ d.volume }}</b>
              @if (folioChoisi()) { <span class="filtre-folio">folio {{ folioChoisi() }} <button class="btn icone lien petit" (click)="folioChoisi.set(null)"><i class="bi bi-x-lg"></i></button></span> }
            </div>
            <table class="tableau">
              <thead><tr>
                <th>Folio</th><th>N° d'ordre général</th><th>N° d'ordre spécial</th><th>Dossier</th><th>Situation</th><th>Propriétaire</th>
                <th>N° cadastral</th><th>Commune / Localité</th><th class="droite">Superficie</th><th>Statut</th><th>Indexé par</th>
              </tr></thead>
              <tbody>
                @for (t of lignes(); track t.id) {
                  <tr class="cliquable" [class.surligne]="folioChoisi() && t.folio === '' + folioChoisi()" (click)="router.navigate(['/titres', t.id])">
                    <td class="mono gras">{{ t.folio }}</td>
                    <td class="mono">{{ t.ordreGeneral || '—' }}</td>
                    <td class="mono">{{ t.ordreSpecial || '—' }}</td>
                    <td class="mono">{{ t.numeroDossier }}</td>
                    <td><span class="badge" [class.alerte]="t.nature === 'REMPLACEMENT'" [class.succes]="t.nature !== 'REMPLACEMENT'">{{ t.nature === 'REMPLACEMENT' ? 'Remplacement' : '1re délivrance' }}</span></td>
                    <td>{{ t.proprietaire }}</td>
                    <td class="mono">{{ t.numeroCadastral || '—' }}</td>
                    <td>{{ t.communeNom }}<br><small class="doux">{{ t.localite }}</small></td>
                    <td class="droite">{{ t.superficieM2 | number: '1.2-2' }} m²</td>
                    <td><app-statut-badge [statut]="t.statut" [libelle]="t.statutLibelle" /></td>
                    <td>{{ t.creePar }}<br><small class="doux">{{ t.creeLe | date: 'dd/MM/yyyy' }}</small></td>
                  </tr>
                } @empty {
                  <tr><td colspan="11" class="centre doux pad">{{ folioChoisi() ? 'Folio ' + folioChoisi() + ' libre : aucun dossier.' : 'Aucun dossier dans ce volume.' }}</td></tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <div class="carte vide grand"><i class="bi bi-book"></i> Choisissez un volume à gauche.</div>
        }
      </section>
    </div>`,
  styles: [`
    .corps { display:grid; grid-template-columns: 300px 1fr; gap:1rem; align-items:start; }
    .volumes { padding:.6rem; display:flex; flex-direction:column; gap:.3rem; max-height: calc(100vh - 190px); overflow:auto; position:sticky; top:1rem; }
    .recherche { display:flex; align-items:center; gap:.4rem; border:1px solid var(--bord); border-radius:8px; padding:0 .6rem; margin-bottom:.3rem;
      input { border:none; outline:none; flex:1; height:34px; font-family:inherit; background:transparent; } i { color:var(--texte-doux); } }
    .volume { display:flex; gap:.6rem; align-items:center; text-align:left; border:1px solid transparent; background:none; border-radius:8px; padding:.5rem .55rem;
      cursor:pointer; font-family:inherit; > i { font-size:1.2rem; color:#8a6a49; }
      .nom { flex:1; display:flex; flex-direction:column; gap:.15rem; } small { font-size:.72rem; color:var(--texte-doux); }
      &:hover { background:#f8fafc; } &.actif { background:var(--primaire-clair); border-color:var(--primaire); } }
    .jauge { height:4px; background:#e2e8f0; border-radius:2px; overflow:hidden; span { display:block; height:100%; background:#84cc16; } }
    .entete-volume { display:flex; justify-content:space-between; gap:1rem; flex-wrap:wrap; margin-bottom:.8rem;
      h2 { margin:0 0 .3rem; font-size:1.15rem; } }
    .chiffres { display:flex; gap:1rem; flex-wrap:wrap; font-size:.83rem; color:var(--texte-doux); b { color:var(--texte); } }
    .alerte-txt { color:#b45309; }
    .legende { display:flex; gap:.8rem; font-size:.75rem; color:var(--texte-doux); align-items:center; flex-wrap:wrap; span { display:flex; gap:.3rem; align-items:center; } }
    .carre { width:12px; height:12px; border-radius:3px; display:inline-block; }
    .carre.attribue { background:#2f6aa6; } .carre.imprime { background:#166534; } .carre.libre { background:#fff; border:1px dashed #cbd5e1; } .carre.double { background:#d97706; }
    .grille-folios { display:grid; grid-template-columns: repeat(auto-fill, minmax(40px, 1fr)); gap:4px; }
    .folio { height:32px; border-radius:5px; border:1px solid #1e4f80; background:#2f6aa6; color:#fff; font-size:.74rem; font-family:ui-monospace,monospace; cursor:pointer;
      &.imprime { background:#166534; border-color:#14532d; } &.double { background:#d97706; border-color:#b45309; }
      &.libre { background:#fff; color:#94a3b8; border:1px dashed #cbd5e1; }
      &.selection { outline:3px solid #f59e0b; outline-offset:1px; } &:hover { filter:brightness(1.1); } }
    .sans-pad { padding:0; overflow:auto; } .mt { margin-top:1rem; }
    .barre-table { display:flex; gap:.8rem; align-items:center; padding:.7rem 1rem; border-bottom:1px solid var(--bord); }
    .filtre-folio { background:#fef3c7; color:#92400e; border-radius:12px; padding:0 .2rem 0 .6rem; font-size:.8rem; display:flex; align-items:center; }
    tr.surligne td { background:#fffbeb; }
    td.mono { white-space:nowrap; }
    .vide { padding:1.5rem; color:var(--texte-doux); text-align:center; display:flex; flex-direction:column; gap:.5rem; align-items:center; i { font-size:2rem; color:#cbd5e1; } }
    .vide.grand { padding:5rem 1rem; }
    @media (max-width: 1000px) { .corps { grid-template-columns: 1fr; } .volumes { position:static; max-height:none; } }
  `]
})
export class LivreFoncierComponent implements OnInit {
  private service = inject(TitreService);
  private route = inject(ActivatedRoute);
  router = inject(Router);

  volumes = signal<VolumeResume[]>([]);
  choisi = signal<string | null>(null);
  detail = signal<VolumeDetail | null>(null);
  folioChoisi = signal<number | null>(null);
  filtreSig = signal('');
  get filtre(): string { return this.filtreSig(); }
  set filtre(v: string) { this.filtreSig.set(v); }

  volumesFiltres = computed(() => {
    const f = this.filtreSig().trim().toUpperCase();
    return f ? this.volumes().filter(v => v.volume.toUpperCase().includes(f)) : this.volumes();
  });

  /** Folios 1 à N (N = folios par volume, ou plus si un folio inscrit dépasse). */
  cases = computed<Case[]>(() => {
    const d = this.detail();
    if (!d) return [];
    const parFolio = new Map<number, TitreListItem[]>();
    for (const t of d.titres) {
      const n = parseInt((t.folio ?? '').replace(/\D/g, ''), 10);
      if (!isNaN(n)) parFolio.set(n, [...(parFolio.get(n) ?? []), t]);
    }
    const max = Math.max(d.foliosParVolume, ...parFolio.keys());
    return Array.from({ length: max }, (_, i) => ({ folio: i + 1, titres: parFolio.get(i + 1) ?? [] }));
  });
  attribues = computed(() => this.cases().filter(c => c.titres.length).length);
  libres = computed(() => Math.max(0, (this.detail()?.foliosParVolume ?? 0) - this.cases().filter(c => c.titres.length && c.folio <= (this.detail()?.foliosParVolume ?? 0)).length));
  doublons = computed(() => this.cases().filter(c => c.titres.length > 1).length);
  lignes = computed(() => {
    const d = this.detail(), f = this.folioChoisi();
    if (!d) return [];
    return f ? d.titres.filter(t => parseInt((t.folio ?? '').replace(/\D/g, ''), 10) === f) : d.titres;
  });

  ngOnInit(): void {
    const q = this.route.snapshot.queryParamMap;
    const vol = q.get('volume'), folio = q.get('folio');
    this.service.volumes().subscribe(l => {
      this.volumes.set(l);
      const v = vol ?? l.find(x => x.courant)?.volume ?? l[0]?.volume;
      if (v) this.choisir(v, folio ? parseInt(folio, 10) : null);
    });
  }

  choisir(volume: string, folio: number | null = null): void {
    this.choisi.set(volume.trim().toUpperCase().replace(/\s+/g, ' '));
    this.folioChoisi.set(folio && !isNaN(folio) ? folio : null);
    this.service.volume(volume).subscribe(d => { this.detail.set(d); this.choisi.set(d.volume); });
    this.router.navigate([], { queryParams: { volume, folio: this.folioChoisi() }, replaceUrl: true });
  }

  choisirFolio(c: Case): void {
    this.folioChoisi.set(this.folioChoisi() === c.folio ? null : c.folio);
    this.router.navigate([], { queryParams: { volume: this.choisi(), folio: this.folioChoisi() }, replaceUrl: true });
  }

  estImprime(c: Case): boolean { return c.titres.length === 1 && c.titres[0].imprime; }
  taux(v: VolumeResume): number { return Math.min(100, Math.round(v.nombreTitres / Math.max(1, v.foliosParVolume) * 100)); }
  infoBulle(c: Case): string {
    if (!c.titres.length) return `Folio ${c.folio} : libre`;
    return `Folio ${c.folio} : ` + c.titres.map(t => `${t.numeroDossier} – ${t.proprietaire} (${t.numeroCadastral || 's.n.'}) · ordre gén. ${t.ordreGeneral || '—'} / spé. ${t.ordreSpecial || '—'}`).join(' ; ');
  }
}
