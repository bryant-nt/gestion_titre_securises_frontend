import { DatePipe, DecimalPipe } from '@angular/common';
import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Chart, registerables } from 'chart.js';
import { STATUTS, TableauDeBord } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';
import { ActionLibellePipe } from '../../shared/pipes/action-libelle.pipe';
import { APermissionDirective } from '../../shared/directives/a-permission.directive';

Chart.register(...registerables);

const COULEURS: Record<string, string> = {
  BROUILLON: '#94a3b8', SOUMIS: '#2563eb', VERIFIE: '#7c3aed', VALIDE: '#1e7b4f', IMPRIME: '#12355b', REJETE: '#c0392b'
};

@Component({
  selector: 'app-tableau-de-bord',
  standalone: true,
  imports: [PageEnteteComponent, RouterLink, DatePipe, DecimalPipe, ActionLibellePipe, APermissionDirective],
  template: `
    <app-page-entete titre="Tableau de bord" icone="speedometer2" [sousTitre]="'Bonjour ' + (auth.profil()?.prenom ?? '') + ', voici l\\'état de la digitalisation des titres'">
      <a *appPermission="'TITRE_CREATE'" class="btn primaire" routerLink="/titres/nouveau"><i class="bi bi-plus-lg"></i> Nouvelle indexation</a>
    </app-page-entete>

    @if (donnees(); as d) {
      <div class="grille g4 kpis">
        <a class="kpi" routerLink="/titres"><i class="bi bi-journal-text bleu"></i><div><span>Titres indexés</span><strong>{{ d.totalTitres | number }}</strong></div></a>
        <a class="kpi" routerLink="/titres" [queryParams]="{ statut: 'VALIDE' }"><i class="bi bi-patch-check vert"></i><div><span>Prêts à imprimer</span><strong>{{ d.parStatut.VALIDE | number }}</strong></div></a>
        <div class="kpi"><i class="bi bi-printer marine"></i><div><span>Titres imprimés</span><strong>{{ d.imprimes | number }}</strong><small>{{ d.reimpressions }} réimpression(s)</small></div></div>
        <a class="kpi" routerLink="/impressions/demandes"><i class="bi bi-hourglass-split orange"></i><div><span>Réimpressions en attente</span><strong>{{ d.demandesEnAttente | number }}</strong></div></a>
        <a class="kpi" routerLink="/titres" [queryParams]="{ statut: 'SOUMIS' }"><i class="bi bi-send violet"></i><div><span>À vérifier</span><strong>{{ d.parStatut.SOUMIS | number }}</strong></div></a>
        <a class="kpi" routerLink="/titres" [queryParams]="{ statut: 'VERIFIE' }"><i class="bi bi-check2-all violet"></i><div><span>À valider</span><strong>{{ d.parStatut.VERIFIE | number }}</strong></div></a>
        <div class="kpi"><i class="bi bi-people bleu"></i><div><span>Agents actifs</span><strong>{{ d.utilisateursActifs }}</strong><small>{{ d.connexionsAujourdhui }} connexion(s) aujourd'hui</small></div></div>
        <div class="kpi"><i class="bi bi-shield-exclamation rouge"></i><div><span>Échecs de connexion (jour)</span><strong>{{ d.echecsConnexionAujourdhui }}</strong><small>{{ d.elementsCorbeille }} élément(s) en corbeille</small></div></div>
      </div>

      <div class="grille g3 mt">
        <div class="carte span2">
          <div class="carte-titre"><i class="bi bi-bar-chart"></i> Évolution sur 12 mois</div>
          <div class="graphe"><canvas #evolution></canvas></div>
        </div>
        <div class="carte">
          <div class="carte-titre"><i class="bi bi-pie-chart"></i> Répartition par statut</div>
          <div class="graphe"><canvas #statuts></canvas></div>
        </div>
      </div>

      <div class="grille g3 mt">
        <div class="carte">
          <div class="carte-titre"><i class="bi bi-geo-alt"></i> Titres par commune</div>
          @for (c of d.parCommune; track c.libelle) {
            <div class="barre-ligne"><span>{{ c.libelle }}</span><div class="barre"><div [style.width.%]="pct(c.valeur, d.parCommune)"></div></div><strong>{{ c.valeur }}</strong></div>
          } @empty { <div class="vide">Aucune donnée</div> }
        </div>
        <div class="carte">
          <div class="carte-titre"><i class="bi bi-person-workspace"></i> Indexations par agent</div>
          @for (c of d.parIndexeur; track c.libelle) {
            <div class="barre-ligne"><span>{{ c.libelle }}</span><div class="barre vert"><div [style.width.%]="pct(c.valeur, d.parIndexeur)"></div></div><strong>{{ c.valeur }}</strong></div>
          } @empty { <div class="vide">Aucune donnée</div> }
        </div>
        <div class="carte">
          <div class="carte-titre"><i class="bi bi-activity"></i> Activité récente</div>
          @for (a of d.activiteRecente; track a.id) {
            <div class="activite">
              <span class="badge info">{{ a.action | actionLibelle }}</span>
              <div><div>{{ a.description }}</div><small>{{ a.username }} · {{ a.dateAction | date: 'dd/MM HH:mm' }}</small></div>
            </div>
          } @empty { <div class="vide">Aucune activité</div> }
        </div>
      </div>
    } @else {
      <div class="chargement"><div class="spinner"></div></div>
    }`,
  styles: [`
    .kpi { background:#fff; border:1px solid var(--bord); border-radius:var(--rayon); padding:1rem 1.1rem; display:flex; gap:.9rem;
           align-items:center; box-shadow:var(--ombre); color:inherit; text-decoration:none; transition:transform .15s, box-shadow .15s; }
    a.kpi:hover { transform:translateY(-2px); box-shadow:var(--ombre-forte); text-decoration:none; }
    .kpi > i { font-size:1.4rem; width:46px; height:46px; border-radius:12px; display:flex; align-items:center; justify-content:center; }
    .kpi span { display:block; color:var(--texte-doux); font-size:.8rem; } .kpi strong { font-size:1.5rem; color:var(--primaire-fonce); }
    .kpi small { display:block; font-size:.72rem; color:var(--texte-doux); }
    .bleu { background:#e8f0fe; color:#2563eb; } .vert { background:var(--accent-clair); color:var(--accent); }
    .marine { background:var(--primaire-clair); color:var(--primaire); } .orange { background:var(--alerte-clair); color:var(--alerte); }
    .violet { background:#ede9fe; color:#6d28d9; } .rouge { background:var(--danger-clair); color:var(--danger); }
    .graphe { position:relative; height:280px; }
    .barre-ligne { display:grid; grid-template-columns:110px 1fr 40px; gap:.5rem; align-items:center; margin:.45rem 0; font-size:.85rem;
      span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; } strong { text-align:right; } }
    .barre { height:8px; background:#eef2f7; border-radius:4px; overflow:hidden; > div { height:100%; background:var(--primaire); border-radius:4px; } }
    .barre.vert > div { background:var(--accent); }
    .activite { display:flex; gap:.6rem; align-items:flex-start; padding:.45rem 0; border-bottom:1px solid #f1f5f9; font-size:.83rem;
      small { color:var(--texte-doux); } .badge { flex-shrink:0; } }
  `]
})
export class TableauDeBordComponent implements AfterViewInit, OnDestroy {
  auth = inject(AuthService);
  private admin = inject(AdminService);
  donnees = signal<TableauDeBord | null>(null);
  private graphes: Chart[] = [];
  @ViewChild('evolution') set evolution(el: ElementRef<HTMLCanvasElement> | undefined) { if (el) this.dessinerEvolution(el.nativeElement); }
  @ViewChild('statuts') set statuts(el: ElementRef<HTMLCanvasElement> | undefined) { if (el) this.dessinerStatuts(el.nativeElement); }

  ngAfterViewInit(): void {
    this.admin.tableauDeBord().subscribe(d => this.donnees.set(d));
  }

  ngOnDestroy(): void {
    this.graphes.forEach(g => g.destroy());
  }

  pct(v: number, l: { valeur: number }[]): number {
    const max = Math.max(...l.map(x => x.valeur), 1);
    return (v / max) * 100;
  }

  private dessinerEvolution(c: HTMLCanvasElement): void {
    const d = this.donnees();
    if (!d) return;
    this.graphes.push(new Chart(c, {
      type: 'bar',
      data: {
        labels: d.evolution.map(e => e.mois),
        datasets: [
          { label: 'Titres indexés', data: d.evolution.map(e => e.indexes), backgroundColor: '#12355b', borderRadius: 4 },
          { label: 'Titres imprimés', data: d.evolution.map(e => e.imprimes), backgroundColor: '#1e7b4f', borderRadius: 4 }
        ]
      },
      options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
    }));
  }

  private dessinerStatuts(c: HTMLCanvasElement): void {
    const d = this.donnees();
    if (!d) return;
    this.graphes.push(new Chart(c, {
      type: 'doughnut',
      data: {
        labels: STATUTS.map(s => s.libelle),
        datasets: [{ data: STATUTS.map(s => d.parStatut[s.code] ?? 0), backgroundColor: STATUTS.map(s => COULEURS[s.code]) }]
      },
      options: { maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { boxWidth: 12 } } } }
    }));
  }
}
