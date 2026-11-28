import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { JournalAudit, LIBELLES_ACTIONS, Page } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { telecharger } from '../../core/utils/fichiers';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';
import { PaginationComponent } from '../../shared/components/pagination.component';
import { ActionLibellePipe } from '../../shared/pipes/action-libelle.pipe';

@Component({
  selector: 'app-audit',
  standalone: true,
  imports: [FormsModule, DatePipe, PageEnteteComponent, PaginationComponent, ActionLibellePipe],
  template: `
    <app-page-entete titre="Journal d'audit" icone="clipboard-data" sousTitre="Qui a indexé, modifié, supprimé, validé, imprimé… avec les valeurs avant / après">
      <button class="btn" (click)="exporter()"><i class="bi bi-file-earmark-spreadsheet"></i> Exporter (Excel)</button>
    </app-page-entete>
    <div class="carte">
      <div class="filtres">
        <div class="champ"><label>Utilisateur</label><input [(ngModel)]="f.username" (keyup.enter)="charger(0)" /></div>
        <div class="champ"><label>Action</label><select [(ngModel)]="f.action" (ngModelChange)="charger(0)">
          <option value="">Toutes</option>@for (a of actions; track a[0]) { <option [value]="a[0]">{{ a[1] }}</option> }</select></div>
        <div class="champ"><label>Élément</label><select [(ngModel)]="f.entite" (ngModelChange)="charger(0)">
          <option value="">Tous</option><option value="TITRE">Titres</option><option value="UTILISATEUR">Utilisateurs</option>
          <option value="DOCUMENT">Documents</option><option value="MODELE_TEXTE">Modèles de texte</option><option value="ROLE">Rôles</option>
          <option value="PARAMETRE">Paramètres</option><option value="SESSION">Sessions</option></select></div>
        <div class="champ"><label>Référence</label><input [(ngModel)]="f.reference" (keyup.enter)="charger(0)" placeholder="TF-2026-..." /></div>
        <div class="champ"><label>Du</label><input type="date" [(ngModel)]="du" (change)="charger(0)" /></div>
        <div class="champ"><label>Au</label><input type="date" [(ngModel)]="au" (change)="charger(0)" /></div>
        <button class="btn" (click)="charger(0)"><i class="bi bi-search"></i></button>
      </div>
      <div class="tableau-conteneur">
        <table class="tableau">
          <thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Élément</th><th>Description</th><th>IP</th><th></th></tr></thead>
          <tbody>
            @for (a of page()?.content; track a.id) {
              <tr>
                <td>{{ a.dateAction | date: 'dd/MM/yyyy HH:mm:ss' }}</td>
                <td class="mono">{{ a.username }}</td>
                <td><span class="badge" [class.danger]="a.action.startsWith('SUPPRESSION') || a.action.startsWith('REJET')"
                  [class.succes]="a.action === 'CREATION' || a.action === 'VALIDATION'" [class.info]="a.action === 'MODIFICATION'"
                  [class.alerte]="a.action.includes('IMPRESSION')">{{ a.action | actionLibelle }}</span></td>
                <td>{{ a.entite }}<br><small class="mono">{{ a.reference }}</small></td>
                <td class="desc">{{ a.description }}</td>
                <td class="mono">{{ a.adresseIp }}</td>
                <td>@if (a.anciennesValeurs || a.nouvellesValeurs) { <button class="btn petit" (click)="detail.set(a)" title="Avant / après"><i class="bi bi-arrow-left-right"></i></button> }</td>
              </tr>
            } @empty { <tr><td colspan="7"><div class="vide">Aucune action</div></td></tr> }
          </tbody>
        </table>
      </div>
      @if (page(); as p) { <app-pagination [page]="p.page" [taille]="taille" [total]="p.totalElements" [pages]="p.totalPages"
        (pageChange)="charger($event)" (tailleChange)="taille = $event; charger(0)" /> }
    </div>
    @if (detail(); as d) {
      <div class="voile" (click)="detail.set(null)">
        <div class="modale large" (click)="$event.stopPropagation()">
          <div class="modale-entete"><h2>{{ d.action | actionLibelle }} – {{ d.reference }}</h2>
            <button class="btn icone lien" (click)="detail.set(null)"><i class="bi bi-x-lg"></i></button></div>
          <div class="modale-corps grille g2">
            <div><h3>Avant</h3><pre class="json">{{ jolie(d.anciennesValeurs) }}</pre></div>
            <div><h3>Après</h3><pre class="json">{{ jolie(d.nouvellesValeurs) }}</pre></div>
          </div>
        </div>
      </div>
    }`,
  styles: [`.desc { max-width:420px; }`]
})
export class AuditComponent implements OnInit {
  private admin = inject(AdminService);
  actions = Object.entries(LIBELLES_ACTIONS);
  page = signal<Page<JournalAudit> | null>(null);
  detail = signal<JournalAudit | null>(null);
  f = { username: '', action: '', entite: '', reference: '' };
  du = ''; au = ''; taille = 20;

  ngOnInit(): void { this.charger(0); }

  private filtres() {
    return { ...this.f, debut: this.du ? this.du + 'T00:00:00' : '', fin: this.au ? this.au + 'T23:59:59' : '' };
  }

  charger(p: number): void {
    this.admin.audit({ ...this.filtres(), page: p, size: this.taille }).subscribe(r => this.page.set(r));
  }

  exporter(): void {
    this.admin.exportAudit(this.filtres()).subscribe(r => telecharger(r, 'journal-audit.csv'));
  }

  jolie(v: string): string {
    if (!v) return '—';
    try { return JSON.stringify(JSON.parse(v), null, 2); } catch { return v; }
  }
}
