import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime } from 'rxjs';
import { BlocNoeud, DivisionArchive, DossierArchive, ElementItem, ElementResume, EtagereNoeud, MagasinNoeud, Page, StatistiquesArchive, TypeElementArchive } from '../../core/models/api.models';
import { ELEMENTS_A_PART, element as infoElement } from '../../core/utils/archives';
import { ArchiveService } from '../../core/services/archive.service';
import { AuthService } from '../../core/services/auth.service';
import { DossierIconeComponent } from '../../shared/components/dossier-icone.component';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { PlanEtagereComponent } from '../../shared/components/plan-etagere.component';

/** Nœud sélectionné dans le répertoire (arborescence physique ou filtre de situation). */
interface Noeud { type: 'tous' | 'statut' | 'bloc' | 'magasin' | 'etagere' | 'classeur' | 'element'; id?: number; statut?: string; element?: TypeElementArchive; libelle: string; chemin: string[]; }

/**
 * Répertoire des archives : recherche instantanée (nom, n° cadastral, cote, Vol./folio, commune, classeur...),
 * arborescence Blocs › Magasins › Étagères › Classeurs, dossiers affichés comme des chemises,
 * et listes des duplicatas et fiches rangés à part.
 */
@Component({
  selector: 'app-archives',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, DecimalPipe, PageEnteteComponent, PaginationComponent, DossierIconeComponent, PlanEtagereComponent],
  template: `
    <app-page-entete titre="Archives foncières" sousTitre="Répertoire des dossiers de titres fonciers : documents, indexation et emplacement physique" icone="archive">
      @if (auth.aPermission('ARCHIVE_EMPLACEMENT_MANAGE')) {
        <a class="btn" routerLink="/archives/emplacements"><i class="bi bi-bookshelf"></i> Emplacements</a>
      }
    </app-page-entete>

    <!-- Chiffres clés -->
    @if (stats(); as s) {
      <div class="chiffres">
        <button class="chiffre" (click)="choisir(racine)"><i class="bi bi-folder2"></i><span><b>{{ s.dossiers | number }}</b>dossiers</span></button>
        <button class="chiffre vert" (click)="choisir(statutNoeud('EN_PLACE'))"><i class="bi bi-check2-square"></i><span><b>{{ s.enPlace | number }}</b>en place</span></button>
        <button class="chiffre gris" (click)="choisir(statutNoeud('NON_CLASSE'))"><i class="bi bi-inbox"></i><span><b>{{ s.nonClasses | number }}</b>à classer</span></button>
        <button class="chiffre orange" (click)="choisir(statutNoeud('SORTI'))"><i class="bi bi-box-arrow-up-right"></i>
          <span><b>{{ s.sortis | number }}</b>sortis @if (s.enRetard) { <em>· {{ s.enRetard }} en retard</em> }</span></button>
        <div class="chiffre"><i class="bi bi-files"></i><span><b>{{ s.pieces | number }}</b>documents archivés</span></div>
        <div class="chiffre"><i class="bi bi-bookshelf"></i><span><b>{{ s.capacite ? ((s.dossiers - s.nonClasses) / s.capacite * 100 | number: '1.0-0') : 0 }} %</b>
          occupation · {{ s.classeurs }} classeurs</span></div>
      </div>
    }

    <!-- Recherche -->
    <div class="recherche carte">
      <i class="bi bi-search"></i>
      <input [(ngModel)]="q" (ngModelChange)="saisie$.next()" autofocus
             placeholder="Rechercher : nom ou prénom, n° cadastral, n° de dossier, cote ARC-…, Vol. et folio, commune, classeur…" />
      @if (q) { <button class="btn icone lien" (click)="q = ''; recharger()" title="Effacer"><i class="bi bi-x-circle"></i></button> }
      <span class="astuce doux">Plusieurs mots possibles · sans accents · ex. « ndayisenga 4564 »</span>
    </div>

    <div class="corps">
      <!-- Répertoire -->
      <aside class="carte arbre">
        <div class="carte-titre"><i class="bi bi-diagram-3"></i> Répertoire</div>
        <button class="noeud" [class.actif]="estActif(racine)" (click)="choisir(racine)"><i class="bi bi-archive"></i> Tous les dossiers</button>
        <button class="noeud" [class.actif]="estActif(statutNoeud('NON_CLASSE'))" (click)="choisir(statutNoeud('NON_CLASSE'))"><i class="bi bi-inbox"></i> À classer
          @if (stats()?.nonClasses) { <span class="compte gris">{{ stats()!.nonClasses }}</span> }</button>
        <button class="noeud" [class.actif]="estActif(statutNoeud('SORTI'))" (click)="choisir(statutNoeud('SORTI'))"><i class="bi bi-box-arrow-up-right"></i> Sortis
          @if (stats()?.sortis) { <span class="compte orange">{{ stats()!.sortis }}</span> }</button>
        <div class="rubrique">Rangés à part</div>
        @for (t of aPart; track t.code) {
          <button class="noeud" [class.actif]="estActif(elementNoeud(t.code))" (click)="choisir(elementNoeud(t.code))">
            <i class="bi" [class]="'bi ' + t.icone"></i> {{ t.pluriel }}
            @if (stats()?.elementsNonClasses?.[t.code]) { <span class="compte gris" title="à ranger">{{ stats()!.elementsNonClasses[t.code] }}</span> }</button>
        }
        <div class="rubrique">Emplacements physiques</div>
        @for (b of blocs(); track b.id) {
          <button class="noeud" [class.actif]="estActif({ type: 'bloc', id: b.id, libelle: '', chemin: [] })" (click)="ouvrirBloc(b)">
            <i class="bi" [class.bi-chevron-down]="ouverts().has('b' + b.id)" [class.bi-chevron-right]="!ouverts().has('b' + b.id)"></i>
            <i class="bi bi-building"></i> Bloc {{ b.code }} <span class="compte">{{ b.nombreDossiers }}</span></button>
          @if (ouverts().has('b' + b.id)) {
            @for (m of b.magasins; track m.id) {
              <button class="noeud n2" [class.actif]="estActif({ type: 'magasin', id: m.id, libelle: '', chemin: [] })" (click)="ouvrirMagasin(b, m)">
                <i class="bi" [class.bi-chevron-down]="ouverts().has('m' + m.id)" [class.bi-chevron-right]="!ouverts().has('m' + m.id)"></i>
                <i class="bi bi-door-open"></i> <span class="nowrap" [title]="m.vocationLibelle">Magasin {{ m.code }}</span> <span class="compte">{{ m.nombreDossiers }}</span></button>
              @if (ouverts().has('m' + m.id)) {
                @for (e of m.etageres; track e.id) {
                  <button class="noeud n3" [class.actif]="estActif({ type: 'etagere', id: e.id, libelle: '', chemin: [] })" (click)="ouvrirEtagere(b, m, e)">
                    <i class="bi" [class.bi-chevron-down]="ouverts().has('e' + e.id)" [class.bi-chevron-right]="!ouverts().has('e' + e.id)"></i>
                    <i class="bi bi-bookshelf"></i> Étagère {{ e.code }} <span class="compte">{{ e.nombreDossiers }}</span></button>
                  @if (ouverts().has('e' + e.id)) {
                    @for (c of e.classeurs; track c.id) {
                      <button class="noeud n4" [class.actif]="estActif({ type: 'classeur', id: c.id, libelle: '', chemin: [] })"
                              (click)="choisir({ type: 'classeur', id: c.id, libelle: 'Classeur ' + c.code, chemin: ['Bloc ' + b.code, 'Magasin ' + m.code, 'Étagère ' + e.code, 'Niveau ' + c.niveau, 'Classeur ' + c.code] }, e, 'Bloc ' + b.code + ' › Magasin ' + m.code)">
                        <i class="bi bi-journal-bookmark"></i> {{ c.code }} <span class="compte" [class.plein]="c.nombreDossiers >= c.capacite">{{ c.nombreDossiers }}/{{ c.capacite }}</span></button>
                    }
                  }
                } @empty { <span class="vide n3">Aucune étagère</span> }
              }
            } @empty { <span class="vide n2">Aucun magasin</span> }
          }
        } @empty {
          <div class="vide">Aucun emplacement configuré.
            @if (auth.aPermission('ARCHIVE_EMPLACEMENT_MANAGE')) { <a routerLink="/archives/emplacements">Configurer</a> }</div>
        }
      </aside>

      <!-- Dossiers -->
      <section class="resultats">
        <div class="ligne entre barre">
          <div class="fil">
            <i class="bi bi-folder2-open"></i>
            @for (c of noeud().chemin; track $index; let der = $last) { <span [class.gras]="der">{{ c }}</span> @if (!der) { <i class="bi bi-chevron-right"></i> } }
            @if (noeud().type === 'element') {
              @if (pageElements(); as p) { <span class="doux">· {{ p.totalElements }} · rangés {{ regleTri() }}</span> }
            } @else { @if (page(); as p) { <span class="doux">· {{ p.totalElements }} dossier{{ p.totalElements > 1 ? 's' : '' }}</span> } }
          </div>
          @if (noeud().type === 'element') {
            <div class="vues">
              <select [(ngModel)]="filtreStatut" (ngModelChange)="charger(0)">
                <option value="">Tous</option><option value="NON_CLASSE">À ranger</option><option value="EN_PLACE">Rangés</option></select>
              @if (noeud().element === 'FICHE_PARCELLAIRE') {
                <select [(ngModel)]="filtreDivision" (ngModelChange)="charger(0)">
                  <option [ngValue]="null">Toutes les divisions</option>
                  @for (dv of divisions(); track dv.id) { <option [ngValue]="dv.id">Division {{ dv.code }}</option> }</select>
              }
            </div>
          } @else {
          <div class="vues">
            <button class="btn petit" [class.primaire]="vue() === 'grille'" (click)="vue.set('grille')" title="Chemises"><i class="bi bi-grid-3x3-gap"></i></button>
            <button class="btn petit" [class.primaire]="vue() === 'liste'" (click)="vue.set('liste')" title="Liste"><i class="bi bi-list-ul"></i></button>
          </div>
          }
        </div>

        @if (etagereAffichee(); as e) {
          <div class="carte plan">
            <app-plan-etagere [etagere]="e" [chemin]="cheminPlan()" [classeurActif]="noeud().type === 'classeur' ? noeud().id! : null" />
          </div>
        }

        @if (chargement()) { <div class="centre pad"><div class="spinner"></div></div> }
        @else if (noeud().type === 'element') {
          <div class="carte sans-pad">
            <table class="tableau">
              <thead><tr><th class="droite">#</th><th>Propriétaire / n° cadastral</th><th>N° de dossier</th><th>Vol. / folio</th>
                @if (noeud().element === 'FICHE_PARCELLAIRE') { <th>Division</th> }<th>Emplacement</th></tr></thead>
              <tbody>
                @for (x of pageElements()?.content; track x.id; let i = $index) {
                  <tr class="cliquable" (click)="router.navigate(['/archives/dossiers', x.dossierId])">
                    <td class="droite doux mono">{{ (pageElements()!.page * taille) + i + 1 }}</td>
                    <td><b [innerHTML]="surligner(x.proprietaire)"></b><br><small class="mono" [innerHTML]="surligner(x.numeroCadastral || '—')"></small></td>
                    <td class="mono"><span [innerHTML]="surligner(x.numeroDossierTitre)"></span><br><small class="doux">{{ x.cote }}</small></td>
                    <td class="mono">{{ x.volume }} / {{ x.folio }}</td>
                    @if (noeud().element === 'FICHE_PARCELLAIRE') { <td>@if (x.division) { <span class="badge">Div. {{ x.division }}</span> } @else { — }</td> }
                    <td>@if (x.emplacement) { <small><i class="bi bi-geo-alt"></i> {{ x.emplacement }}</small> } @else { <span class="badge">À ranger</span> }</td>
                  </tr>
                } @empty { <tr><td colspan="6" class="centre doux pad">Rien à afficher.</td></tr> }
              </tbody>
            </table>
          </div>
        }
        @else if (page()?.content?.length === 0) {
          <div class="carte vide-resultats">
            <i class="bi bi-search"></i>
            <b>Aucun dossier trouvé</b>
            <span>{{ q ? 'Vérifiez l\\'orthographe ou essayez avec le n° cadastral.' : 'Les dossiers arrivent ici à la validation ou à l\\'impression des titres, ou par versement.' }}</span>
          </div>
        } @else if (vue() === 'grille') {
          <div class="grille-dossiers">
            @for (d of page()?.content; track d.id) {
              <a class="chemise" [routerLink]="['/archives/dossiers', d.id]" [title]="d.intitule">
                <app-dossier-icone [taille]="78" [statut]="d.statut" [pieces]="d.nombrePieces" />
                <span class="nom" [innerHTML]="surligner(d.proprietaire)"></span>
                <span class="cadastral mono" [innerHTML]="surligner(d.numeroCadastral || ('Vol. ' + d.volume + ' f° ' + d.folio))"></span>
                <span class="cote mono">{{ d.cote }}</span>
                @if (d.statut === 'SORTI') { <span class="etat orange" [class.retard]="d.enRetard"><i class="bi bi-box-arrow-up-right"></i> {{ d.emprunteur }}</span> }
                @else if (d.emplacement) { <span class="etat"><i class="bi bi-geo-alt"></i> {{ d.emplacement }}</span> }
                @else { <span class="etat rouge"><i class="bi bi-inbox"></i> À classer</span> }
                <span class="pieces"><i class="bi bi-files"></i> {{ d.nombrePieces }}</span>
                @if (d.elements.length) {
                  <span class="a-part">
                    @for (el of d.elements; track el.id) {
                      <i class="bi" [class]="'bi ' + iconeElement(el.type)" [class.range]="el.statut === 'EN_PLACE'" [class.ici]="estIci(el)" [title]="infoBulle(el)"></i>
                    }
                  </span>
                }
              </a>
            }
          </div>
        } @else {
          <div class="carte sans-pad">
            <table class="tableau">
              <thead><tr><th></th><th>Dossier (propriétaire / n° cadastral)</th><th>Cote</th><th>Commune</th><th>Vol. / folio</th><th>Emplacement</th><th>Rangés à part</th><th class="droite">Pièces</th></tr></thead>
              <tbody>
                @for (d of page()?.content; track d.id) {
                  <tr class="cliquable" (click)="ouvrir(d)">
                    <td><app-dossier-icone [taille]="30" [statut]="d.statut" /></td>
                    <td><b [innerHTML]="surligner(d.proprietaire)"></b><br><small class="mono" [innerHTML]="surligner(d.numeroCadastral || '—')"></small></td>
                    <td class="mono">{{ d.cote }}</td>
                    <td>{{ d.communeNom }}<br><small class="doux">{{ d.localite }}</small></td>
                    <td class="mono">{{ d.volume }} / {{ d.folio }}</td>
                    <td>@if (d.statut === 'SORTI') { <span class="badge alerte">Sorti · {{ d.emprunteur }}</span> }
                        @else if (d.emplacement) { <small>{{ d.emplacement }}</small> } @else { <span class="badge">À classer</span> }</td>
                    <td><div class="liste-a-part">@for (el of d.elements; track el.id) {
                      <small [class.range]="el.statut === 'EN_PLACE'" [class.ici]="estIci(el)" [title]="infoBulle(el)"><i class="bi" [class]="'bi ' + iconeElement(el.type)"></i> {{ court(el) }}</small> }</div></td>
                    <td class="droite">{{ d.nombrePieces }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
        @if (noeud().type === 'element' ? pageElements() : page(); as p) {
          @if (p.totalPages > 1) { <app-pagination [page]="p.page" [taille]="taille" [total]="p.totalElements" [pages]="p.totalPages" (pageChange)="charger($event)" (tailleChange)="taille = $event; charger(0)" /> }
        }
      </section>
    </div>`,
  styles: [`
    .chiffres { display:grid; grid-template-columns: repeat(6, 1fr); gap:.7rem; margin-bottom:1rem; }
    .chiffre { display:flex; gap:.7rem; align-items:center; background:#fff; border:1px solid var(--bord); border-radius:12px; padding:.7rem .9rem;
      text-align:left; font-family:inherit; cursor:pointer; color:var(--texte-doux); font-size:.78rem;
      > i { font-size:1.45rem; color:var(--primaire); } span { display:flex; flex-direction:column; } b { font-size:1.25rem; color:var(--primaire-fonce); }
      em { font-style:normal; color:var(--danger); font-weight:600; } }
    div.chiffre { cursor:default; }
    .chiffre.vert > i { color:#65a30d; } .chiffre.gris > i { color:#94a3b8; } .chiffre.orange > i { color:#d97706; }
    .recherche { display:flex; align-items:center; gap:.6rem; padding:.55rem .9rem; margin-bottom:1rem; flex-wrap:wrap;
      > i { font-size:1.2rem; color:var(--primaire); }
      input { flex:1; min-width:260px; border:none; font-size:1rem; height:42px; box-shadow:none; outline:none; background:transparent; }
      .astuce { font-size:.72rem; width:100%; padding-left:1.8rem; margin-top:-.3rem; } }
    .corps { display:grid; grid-template-columns: 270px 1fr; gap:1rem; align-items:start; }
    .arbre { position:sticky; top:1rem; max-height:calc(100vh - 2rem); overflow:auto; padding:.7rem; display:flex; flex-direction:column; gap:.1rem; }
    .noeud { display:flex; align-items:center; gap:.4rem; width:100%; border:none; background:none; padding:.38rem .5rem; border-radius:7px; cursor:pointer;
      font-family:inherit; font-size:.84rem; text-align:left; color:var(--texte);
      &:hover { background:#f1f5f9; } &.actif { background:var(--primaire-clair); color:var(--primaire); font-weight:600; }
      &.n2 { padding-left:1.2rem; } &.n3 { padding-left:2.2rem; font-size:.8rem; } &.n4 { padding-left:3.2rem; font-size:.76rem; }
      .nowrap { white-space:nowrap; }
      .bi-chevron-right, .bi-chevron-down { font-size:.7rem; color:#94a3b8; } }
    .compte { margin-left:auto; background:#e2e8f0; border-radius:10px; padding:0 .45rem; font-size:.7rem; color:#334155;
      &.gris { background:#e2e8f0; } &.orange { background:#fde7c4; color:#9a3412; } &.plein { background:#fde2e2; color:#991b1b; } }
    .rubrique { font-size:.68rem; text-transform:uppercase; letter-spacing:.05em; color:#94a3b8; margin:.7rem .5rem .2rem; }
    .vide { font-size:.78rem; color:var(--texte-doux); padding:.4rem .5rem; } .vide.n2 { padding-left:2rem; } .vide.n3 { padding-left:3rem; }
    .vues select { height:32px; font-size:.8rem; }
    .barre { margin-bottom:.7rem; }
    .fil { display:flex; align-items:center; gap:.4rem; flex-wrap:wrap; font-size:.9rem; > i { color:var(--primaire); } .bi-chevron-right { font-size:.65rem; color:#94a3b8; } .gras { font-weight:600; } }
    .vues { display:flex; gap:.25rem; }
    .plan { margin-bottom:1rem; padding:.7rem; }
    .grille-dossiers { display:grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap:.8rem; }
    .chemise { display:flex; flex-direction:column; align-items:center; text-align:center; gap:.2rem; padding:.9rem .6rem .7rem; background:#fff;
      border:1px solid var(--bord); border-radius:12px; color:var(--texte); position:relative; transition: transform .12s, box-shadow .12s;
      &:hover { transform:translateY(-2px); box-shadow:0 8px 18px rgba(15,23,42,.08); border-color:#c5dd8f; }
      .nom { font-weight:600; font-size:.86rem; line-height:1.25; margin-top:.35rem; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
      .cadastral { font-size:.82rem; color:var(--primaire); font-weight:600; }
      .cote { font-size:.68rem; color:var(--texte-doux); }
      .etat { font-size:.68rem; color:#4d7c0f; margin-top:.15rem; max-width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .etat.gris { color:#64748b; } .etat.rouge { color:#c92f17; font-weight:600; } .etat.orange { color:#b45309; } .etat.retard { color:var(--danger); font-weight:600; }
      .pieces { position:absolute; top:.5rem; right:.6rem; font-size:.68rem; color:var(--texte-doux); }
      .a-part { position:absolute; top:.45rem; left:.55rem; display:flex; flex-direction:column; gap:.1rem; font-size:.78rem; color:#cbd5e1;
        .range { color:#2f6aa6; } .ici { color:#d97706; } } }
    .liste-a-part { display:flex; flex-direction:column; gap:.05rem; small { color:#94a3b8; white-space:nowrap; font-size:.7rem; } .range { color:#2f6aa6; } .ici { color:#d97706; font-weight:600; } }
    :host ::ng-deep mark { background:#fef08a; color:inherit; padding:0 1px; border-radius:2px; }
    .vide-resultats { display:flex; flex-direction:column; align-items:center; gap:.4rem; padding:3rem 1rem; color:var(--texte-doux); text-align:center;
      i { font-size:2.4rem; color:#cbd5e1; } b { color:var(--texte); } }
    .cliquable { cursor:pointer; } .pad { padding:3rem; }
    .sans-pad { padding:0; overflow:auto; }
    @media (max-width: 1200px) { .chiffres { grid-template-columns: repeat(3, 1fr); } }
    @media (max-width: 900px) { .corps { grid-template-columns: 1fr; } .arbre { position:static; max-height:none; } }
  `]
})
export class ArchivesComponent implements OnInit {
  auth = inject(AuthService);
  private service = inject(ArchiveService);
  router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly racine: Noeud = { type: 'tous', libelle: 'Tous les dossiers', chemin: ['Tous les dossiers'] };
  q = '';
  taille = 20;
  saisie$ = new Subject<void>();
  stats = signal<StatistiquesArchive | null>(null);
  blocs = signal<BlocNoeud[]>([]);
  divisions = signal<DivisionArchive[]>([]);
  aPart = ELEMENTS_A_PART;
  filtreStatut = '';
  filtreDivision: number | null = null;
  cheminPlan = signal<string | null>(null);
  page = signal<Page<DossierArchive> | null>(null);
  pageElements = signal<Page<ElementItem> | null>(null);
  noeud = signal<Noeud>(this.racine);
  etagereAffichee = signal<EtagereNoeud | null>(null);
  ouverts = signal<Set<string>>(new Set());
  vue = signal<'grille' | 'liste'>((localStorage.getItem('archives.vue') as 'grille' | 'liste') || 'grille');
  chargement = signal(false);

  ngOnInit(): void {
    this.q = this.route.snapshot.queryParamMap.get('q') ?? '';
    this.saisie$.pipe(debounceTime(300)).subscribe(() => this.recharger());
    this.service.statistiques().subscribe(s => this.stats.set(s));
    this.service.emplacements().subscribe(b => {
      this.blocs.set(b);
      if (b.length === 1) this.ouverts.set(new Set(['b' + b[0].id]));
    });
    this.service.divisions().subscribe(d => this.divisions.set(d));
    this.recharger();
  }

  statutNoeud(statut: string): Noeud {
    const libelles: Record<string, string> = { NON_CLASSE: 'Dossiers à classer', SORTI: 'Dossiers sortis', EN_PLACE: 'Dossiers en place' };
    return { type: 'statut', statut, libelle: libelles[statut], chemin: [libelles[statut]] };
  }

  elementNoeud(t: TypeElementArchive): Noeud {
    const i = infoElement(t)!;
    return { type: 'element', element: t, libelle: i.pluriel, chemin: ['Rangés à part', i.pluriel] };
  }

  regleTri(): string { return infoElement(this.noeud().element ?? '')?.tri ?? ''; }

  estActif(n: Noeud): boolean {
    const c = this.noeud();
    return c.type === n.type && (c.id ?? null) === (n.id ?? null) && (c.statut ?? null) === (n.statut ?? null) && (c.element ?? null) === (n.element ?? null);
  }

  choisir(n: Noeud, etagere: EtagereNoeud | null = null, chemin: string | null = null): void {
    this.noeud.set(n);
    this.etagereAffichee.set(etagere);
    this.cheminPlan.set(chemin);
    if (n.type === 'element') { this.filtreStatut = ''; this.filtreDivision = null; }
    this.recharger();
  }

  ouvrirBloc(b: BlocNoeud): void {
    this.basculer('b' + b.id);
    this.choisir({ type: 'bloc', id: b.id, libelle: 'Bloc ' + b.code, chemin: ['Bloc ' + b.code + ' – ' + b.libelle] });
  }

  ouvrirMagasin(b: BlocNoeud, m: MagasinNoeud): void {
    this.basculer('m' + m.id);
    this.choisir({ type: 'magasin', id: m.id, libelle: 'Magasin ' + m.code, chemin: ['Bloc ' + b.code, 'Magasin ' + m.code + ' (' + m.vocationLibelle + ')'] });
  }

  ouvrirEtagere(b: BlocNoeud, m: MagasinNoeud, e: EtagereNoeud): void {
    this.basculer('e' + e.id);
    this.choisir({ type: 'etagere', id: e.id, libelle: 'Étagère ' + e.code, chemin: ['Bloc ' + b.code, 'Magasin ' + m.code, 'Étagère ' + e.code] }, e,
      'Bloc ' + b.code + ' › Magasin ' + m.code);
  }

  /** L'élément est rangé à l'emplacement sélectionné dans le répertoire. */
  estIci(el: ElementResume): boolean { return this.noeud().type === 'classeur' && el.classeurId === this.noeud().id; }
  iconeElement(t: string): string { return infoElement(t)?.icone ?? 'bi-file-earmark'; }
  infoBulle(el: ElementResume): string {
    return el.typeLibelle + (el.division ? ' (division ' + el.division + ')' : '') + ' : ' + (el.emplacement ?? 'à ranger');
  }
  court(el: ElementResume): string { return (infoElement(el.type)?.pluriel.replace(/s$/, '').replace('Fiches', 'Fiche') ?? el.type) + ' · ' + (el.emplacement ?? 'à ranger'); }

  private basculer(cle: string): void {
    const s = new Set(this.ouverts());
    if (s.has(cle)) s.delete(cle); else s.add(cle);
    this.ouverts.set(s);
  }

  recharger(): void {
    localStorage.setItem('archives.vue', this.vue());
    this.charger(0);
  }

  charger(page: number): void {
    const n = this.noeud();
    this.chargement.set(true);
    if (n.type === 'element') {
      this.service.elements({ type: n.element!, q: this.q, statut: this.filtreStatut, divisionId: this.filtreDivision, page, size: this.taille }).subscribe({
        next: p => { this.pageElements.set(p); this.chargement.set(false); },
        error: () => this.chargement.set(false)
      });
      return;
    }
    this.service.rechercher({
      q: this.q, page, size: this.taille,
      statut: n.type === 'statut' ? n.statut : undefined,
      blocId: n.type === 'bloc' ? n.id : null, magasinId: n.type === 'magasin' ? n.id : null,
      etagereId: n.type === 'etagere' ? n.id : null, classeurId: n.type === 'classeur' ? n.id : null
    }).subscribe({
      next: p => { this.page.set(p); this.chargement.set(false); },
      error: () => this.chargement.set(false)
    });
  }

  ouvrir(d: DossierArchive): void {
    this.router.navigate(['/archives/dossiers', d.id]);
  }

  /** Met en évidence les mots recherchés (insensible aux accents et à la casse). */
  surligner(texte: string | null): string {
    const t = echapper(texte ?? '');
    const mots = sansAccents(this.q).split(/\s+/).filter(m => m.length > 1);
    if (!mots.length) return t;
    const base = sansAccents(t);
    const marques: [number, number][] = [];
    for (const m of mots) {
      let i = base.indexOf(m);
      while (i >= 0) { marques.push([i, i + m.length]); i = base.indexOf(m, i + m.length); }
    }
    if (!marques.length) return t;
    marques.sort((a, b) => a[0] - b[0]);
    let r = '', pos = 0;
    for (const [a, b] of marques) {
      if (a < pos) continue;
      r += t.slice(pos, a) + '<mark>' + t.slice(a, b) + '</mark>';
      pos = b;
    }
    return r + t.slice(pos);
  }
}

function sansAccents(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function echapper(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
