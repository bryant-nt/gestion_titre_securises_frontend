import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { JournalConnexion, Page } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';
import { PaginationComponent } from '../../shared/components/pagination.component';

@Component({
  selector: 'app-connexions',
  standalone: true,
  imports: [FormsModule, DatePipe, PageEnteteComponent, PaginationComponent],
  template: `
    <app-page-entete titre="Journal des connexions" icone="box-arrow-in-right" sousTitre="Connexions, échecs, déconnexions, expirations et verrouillages" />
    <div class="carte">
      <div class="filtres">
        <div class="champ recherche"><label>Utilisateur</label><input [(ngModel)]="username" (keyup.enter)="charger(0)" /></div>
        <div class="champ"><label>Événement</label><select [(ngModel)]="type" (ngModelChange)="charger(0)">
          <option value="">Tous</option>@for (t of types; track t) { <option [value]="t">{{ t }}</option> }</select></div>
        <div class="champ"><label>Du</label><input type="date" [(ngModel)]="du" (change)="charger(0)" /></div>
        <div class="champ"><label>Au</label><input type="date" [(ngModel)]="au" (change)="charger(0)" /></div>
        <button class="btn" (click)="charger(0)"><i class="bi bi-search"></i></button>
      </div>
      <div class="tableau-conteneur">
        <table class="tableau">
          <thead><tr><th>Date</th><th>Utilisateur</th><th>Événement</th><th>Détail</th><th>Adresse IP</th><th>Navigateur</th></tr></thead>
          <tbody>
            @for (j of page()?.content; track j.id) {
              <tr>
                <td>{{ j.dateEvenement | date: 'dd/MM/yyyy HH:mm:ss' }}</td>
                <td class="mono">{{ j.username }}</td>
                <td><span class="badge" [class.succes]="j.typeEvenement === 'CONNEXION'" [class.danger]="j.typeEvenement === 'ECHEC' || j.typeEvenement === 'VERROUILLAGE'"
                  [class.alerte]="j.typeEvenement === 'EXPIRATION' || j.typeEvenement === 'REVOCATION'" [class.info]="j.typeEvenement === 'DECONNEXION'">{{ j.typeEvenement }}</span></td>
                <td>{{ j.motif }}</td>
                <td class="mono">{{ j.adresseIp }}</td>
                <td class="ua">{{ j.userAgent }}</td>
              </tr>
            } @empty { <tr><td colspan="6"><div class="vide">Aucun événement</div></td></tr> }
          </tbody>
        </table>
      </div>
      @if (page(); as p) { <app-pagination [page]="p.page" [taille]="taille" [total]="p.totalElements" [pages]="p.totalPages"
        (pageChange)="charger($event)" (tailleChange)="taille = $event; charger(0)" /> }
    </div>`,
  styles: [`.ua { max-width:260px; font-size:.76rem; color:var(--texte-doux); }`]
})
export class ConnexionsComponent implements OnInit {
  private admin = inject(AdminService);
  types = ['CONNEXION', 'ECHEC', 'DECONNEXION', 'EXPIRATION', 'REVOCATION', 'VERROUILLAGE'];
  page = signal<Page<JournalConnexion> | null>(null);
  username = ''; type = ''; du = ''; au = ''; taille = 20;

  ngOnInit(): void { this.charger(0); }

  charger(p: number): void {
    this.admin.connexions({ username: this.username, type: this.type, debut: this.du ? this.du + 'T00:00:00' : '',
      fin: this.au ? this.au + 'T23:59:59' : '', page: p, size: this.taille }).subscribe(r => this.page.set(r));
  }
}
