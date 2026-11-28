import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Impression, Page } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { telecharger } from '../../core/utils/fichiers';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';
import { PaginationComponent } from '../../shared/components/pagination.component';

@Component({
  selector: 'app-registre',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink, PageEnteteComponent, PaginationComponent],
  template: `
    <app-page-entete titre="Registre des impressions" icone="printer" sousTitre="Chaque impression : numéro de série, code de vérification, agent, poste">
      <button class="btn" (click)="exporter()"><i class="bi bi-file-earmark-spreadsheet"></i> Exporter (Excel)</button>
    </app-page-entete>
    <div class="carte">
      <div class="filtres">
        <div class="champ recherche"><label>Recherche</label><input [(ngModel)]="f.q" (keyup.enter)="charger(0)" placeholder="N° de série, dossier, agent" /></div>
        <div class="champ"><label>Type</label><select [(ngModel)]="f.type" (ngModelChange)="charger(0)">
          <option value="">Tous</option><option value="ORIGINALE">Originale</option><option value="REIMPRESSION">Réimpression</option></select></div>
        <div class="champ"><label>Du</label><input type="date" [(ngModel)]="du" (change)="charger(0)" /></div>
        <div class="champ"><label>Au</label><input type="date" [(ngModel)]="au" (change)="charger(0)" /></div>
        <button class="btn" (click)="charger(0)"><i class="bi bi-search"></i></button>
      </div>
      <div class="tableau-conteneur">
        <table class="tableau">
          <thead><tr><th>Date</th><th>N° de série</th><th>Exemplaire</th><th>Dossier</th><th>Type</th><th>Code de vérification</th><th>Imprimé par</th><th>Poste (IP)</th><th>État</th></tr></thead>
          <tbody>
            @for (i of page()?.content; track i.id) {
              <tr>
                <td>{{ i.imprimeLe | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td class="mono gras">{{ i.numeroSerie }}</td>
                <td><span class="badge" [class.info]="i.exemplaire !== 'DUPLICATA'">{{ i.exemplaire === 'DUPLICATA' ? 'Duplicata (archives)' : 'Original (titulaire)' }}</span></td>
                <td><a [routerLink]="['/titres', i.titreId]" class="mono">{{ i.numeroDossier }}</a></td>
                <td>@if (i.typeImpression === 'ORIGINALE') { Première impression } @else { <span class="badge alerte">Réimpression n° {{ i.numeroOrdre - 1 }}</span> }</td>
                <td class="mono">{{ i.codeVerification }}</td>
                <td>{{ i.imprimePar }}</td>
                <td>{{ i.adresseIp }}</td>
                <td>@if (i.valide) { <span class="badge succes">Valide</span> } @else { <span class="badge danger">Remplacée</span> }</td>
              </tr>
            } @empty { <tr><td colspan="9"><div class="vide"><i class="bi bi-printer"></i>Aucune impression</div></td></tr> }
          </tbody>
        </table>
      </div>
      @if (page(); as p) { <app-pagination [page]="p.page" [taille]="20" [total]="p.totalElements" [pages]="p.totalPages" (pageChange)="charger($event)" /> }
    </div>`
})
export class RegistreComponent implements OnInit {
  private admin = inject(AdminService);
  page = signal<Page<Impression> | null>(null);
  f = { q: '', type: '' };
  du = '';
  au = '';

  ngOnInit(): void { this.charger(0); }

  private filtres() {
    return { ...this.f, debut: this.du ? this.du + 'T00:00:00' : '', fin: this.au ? this.au + 'T23:59:59' : '' };
  }

  charger(p: number): void {
    this.admin.impressions({ ...this.filtres(), page: p, size: 20 }).subscribe(r => this.page.set(r));
  }

  exporter(): void {
    this.admin.exportImpressions(this.filtres()).subscribe(r => telecharger(r, 'registre-impressions.csv'));
  }
}
