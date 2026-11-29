import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime } from 'rxjs';
import { Commune, Page, STATUTS, TitreListItem } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { TitreService } from '../../core/services/titre.service';
import { telecharger } from '../../core/utils/fichiers';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { StatutBadgeComponent } from '../../shared/components/statut-badge.component';
import { APermissionDirective } from '../../shared/directives/a-permission.directive';

@Component({
  selector: 'app-titre-liste',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, DecimalPipe, PageEnteteComponent, PaginationComponent, StatutBadgeComponent, APermissionDirective],
  template: `
    <app-page-entete titre="Titres fonciers" icone="journal-text" sousTitre="Recherche, suivi du circuit de validation et impression">
      <button class="btn" (click)="exporter()"><i class="bi bi-file-earmark-spreadsheet"></i> Exporter (Excel)</button>
      <a *appPermission="'TITRE_CREATE'" class="btn primaire" routerLink="/titres/nouveau"><i class="bi bi-plus-lg"></i> Nouvelle indexation</a>
    </app-page-entete>

    <div class="carte">
      <div class="filtres">
        <div class="champ recherche">
          <label>Recherche</label>
          <input [(ngModel)]="q" (ngModelChange)="saisie$.next()" placeholder="N° dossier, propriétaire, CNI, volume/folio, n° cadastral, PV, localité..." />
        </div>
        <div class="champ">
          <label>Statut</label>
          <select [(ngModel)]="statut" (ngModelChange)="recharger()">
            <option value="">Tous</option>
            @for (s of statuts; track s.code) { <option [value]="s.code">{{ s.libelle }}</option> }
          </select>
        </div>
        <div class="champ">
          <label>Situation</label>
          <select [(ngModel)]="nature" (ngModelChange)="recharger()">
            <option value="">Toutes</option>
            <option value="REMPLACEMENT">Avait déjà un titre (remplacement)</option>
            <option value="PREMIERE_DELIVRANCE">Première délivrance</option>
          </select>
        </div>
        <div class="champ">
          <label>Commune</label>
          <select [(ngModel)]="communeId" (ngModelChange)="recharger()">
            <option [ngValue]="null">Toutes</option>
            @for (c of communes(); track c.id) { <option [ngValue]="c.id">{{ c.nom }}</option> }
          </select>
        </div>
        <label class="case"><input type="checkbox" [(ngModel)]="mesTitres" (ngModelChange)="recharger()" /> Mes indexations</label>
      </div>

      <div class="tableau-conteneur">
        <table class="tableau">
          <thead><tr>
            <th>Dossier</th><th>Situation</th><th>Propriétaire</th><th>Commune / Localité</th><th>Vol. / Folio</th><th>N° d'ordre<br><small>général · spécial</small></th><th>N° cadastral</th>
            <th class="droite">Superficie</th><th>Statut</th><th>Indexé par</th><th></th>
          </tr></thead>
          <tbody>
            @for (t of resultat()?.content; track t.id) {
              <tr class="cliquable" (click)="ouvrir(t)">
                <td class="mono gras">{{ t.numeroDossier }}</td>
                <td><span class="badge" [class.alerte]="t.nature === 'REMPLACEMENT'" [class.succes]="t.nature !== 'REMPLACEMENT'">
                  {{ t.nature === 'REMPLACEMENT' ? 'Remplacement' : '1re délivrance' }}</span></td>
                <td>{{ t.proprietaire }}</td>
                <td>{{ t.communeNom }}<br /><small>{{ t.localite }}</small></td>
                <td><a class="lien-volume" [routerLink]="['/titres/livre']" [queryParams]="{ volume: t.volume, folio: t.folio }" (click)="$event.stopPropagation()"
                       title="Voir tous les folios de ce volume">{{ t.volume }} / {{ t.folio }}</a></td>
                <td class="mono">{{ t.ordreGeneral || '—' }} · {{ t.ordreSpecial || '—' }}</td>
                <td>{{ t.numeroCadastral || '—' }}</td>
                <td class="droite">{{ t.superficieM2 | number: '1.2-2' }} m²</td>
                <td><app-statut-badge [statut]="t.statut" [libelle]="t.statutLibelle" />
                  @if (t.nombreImpressions > 1) { <span class="badge alerte" title="Réimprimé">×{{ t.nombreImpressions }}</span> }</td>
                <td>{{ t.creePar }}<br /><small>{{ t.creeLe | date: 'dd/MM/yyyy' }}</small></td>
                <td><i class="bi bi-chevron-right doux"></i></td>
              </tr>
            } @empty {
              <tr><td colspan="11"><div class="vide"><i class="bi bi-inbox"></i>Aucun titre trouvé</div></td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (resultat(); as r) {
        <app-pagination [page]="r.page" [taille]="taille" [total]="r.totalElements" [pages]="r.totalPages"
                        (pageChange)="charger($event)" (tailleChange)="taille = $event; charger(0)" />
      }
    </div>`
})
export class TitreListeComponent implements OnInit {
  private service = inject(TitreService);
  private admin = inject(AdminService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  statuts = STATUTS;
  communes = signal<Commune[]>([]);
  resultat = signal<Page<TitreListItem> | null>(null);
  q = '';
  statut = '';
  nature = '';
  communeId: number | null = null;
  mesTitres = false;
  taille = 20;
  saisie$ = new Subject<void>();

  ngOnInit(): void {
    this.statut = this.route.snapshot.queryParamMap.get('statut') ?? '';
    this.admin.communes(false).subscribe(c => this.communes.set(c));
    this.saisie$.pipe(debounceTime(350)).subscribe(() => this.charger(0));
    this.charger(0);
  }

  recharger(): void { this.charger(0); }

  charger(page: number): void {
    this.service.rechercher({ q: this.q, statut: this.statut, communeId: this.communeId, mesTitres: this.mesTitres, nature: this.nature, page, size: this.taille })
      .subscribe(r => this.resultat.set(r));
  }

  ouvrir(t: TitreListItem): void {
    this.router.navigate(['/titres', t.id]);
  }

  exporter(): void {
    this.service.exporter({ q: this.q, statut: this.statut, communeId: this.communeId }).subscribe(r => telecharger(r, 'titres.csv'));
  }
}
