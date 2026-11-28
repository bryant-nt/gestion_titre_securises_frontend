import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DemandeReimpression, Page } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { DialogueService } from '../../shared/components/dialogue.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';
import { PaginationComponent } from '../../shared/components/pagination.component';

@Component({
  selector: 'app-demandes',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink, PageEnteteComponent, PaginationComponent],
  template: `
    <app-page-entete titre="Demandes de réimpression" icone="arrow-repeat"
      [sousTitre]="approbateur ? 'Approuvez ou refusez les réimpressions demandées, avec motif' : 'Suivi de vos demandes de réimpression'" />
    <div class="carte">
      <div class="filtres">
        <div class="champ"><label>Statut</label>
          <select [(ngModel)]="statut" (ngModelChange)="charger(0)">
            <option value="">Tous</option><option value="EN_ATTENTE">En attente</option><option value="APPROUVEE">Approuvées</option>
            <option value="UTILISEE">Utilisées</option><option value="REJETEE">Refusées</option>
          </select></div>
      </div>
      <div class="tableau-conteneur">
        <table class="tableau">
          <thead><tr><th>N°</th><th>Titre</th><th>Exemplaire</th><th>Demandeur</th><th>Motif</th><th>Date</th><th>Statut</th><th>Traitement</th><th></th></tr></thead>
          <tbody>
            @for (d of page()?.content; track d.id) {
              <tr>
                <td>{{ d.id }}</td>
                <td><a [routerLink]="['/titres', d.titreId]" class="mono">{{ d.numeroDossier }}</a><br><small>{{ d.proprietaire }}</small></td>
                <td><span class="badge" [class.info]="d.exemplaire !== 'DUPLICATA'">{{ d.exemplaire === 'DUPLICATA' ? 'Duplicata (papier simple)' : 'Original (papier sécurisé)' }}</span></td>
                <td>{{ d.demandeur }}</td>
                <td class="motif">{{ d.motif }}</td>
                <td>{{ d.dateDemande | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td><span class="badge" [class.alerte]="d.statut === 'EN_ATTENTE'" [class.succes]="d.statut === 'APPROUVEE'"
                          [class.info]="d.statut === 'UTILISEE'" [class.danger]="d.statut === 'REJETEE'">{{ libelle(d.statut) }}</span></td>
                <td>@if (d.traitePar) { {{ d.traitePar }}<br><small>{{ d.dateTraitement | date: 'dd/MM/yyyy HH:mm' }} {{ d.commentaire }}</small> }</td>
                <td class="ligne">
                  @if (approbateur && d.statut === 'EN_ATTENTE') {
                    <button class="btn petit succes" (click)="approuver(d)"><i class="bi bi-check-lg"></i> Approuver</button>
                    <button class="btn petit danger" (click)="rejeter(d)"><i class="bi bi-x-lg"></i> Refuser</button>
                  }
                </td>
              </tr>
            } @empty { <tr><td colspan="9"><div class="vide"><i class="bi bi-inbox"></i>Aucune demande</div></td></tr> }
          </tbody>
        </table>
      </div>
      @if (page(); as p) { <app-pagination [page]="p.page" [taille]="20" [total]="p.totalElements" [pages]="p.totalPages" (pageChange)="charger($event)" /> }
    </div>`,
  styles: [`.motif { max-width:340px; }`]
})
export class DemandesComponent implements OnInit {
  private admin = inject(AdminService);
  private toast = inject(ToastService);
  private dialogue = inject(DialogueService);
  approbateur = inject(AuthService).aPermission('REIMPRESSION_APPROVE');
  page = signal<Page<DemandeReimpression> | null>(null);
  statut = 'EN_ATTENTE';

  ngOnInit(): void { if (!this.approbateur) this.statut = ''; this.charger(0); }

  charger(p: number): void {
    this.admin.demandes({ statut: this.statut, page: p, size: 20 }).subscribe(r => this.page.set(r));
  }

  libelle(s: string): string {
    return ({ EN_ATTENTE: 'En attente', APPROUVEE: 'Approuvée', REJETEE: 'Refusée', UTILISEE: 'Utilisée' } as Record<string, string>)[s] ?? s;
  }

  async approuver(d: DemandeReimpression): Promise<void> {
    const c = await this.dialogue.saisie('Approuver la réimpression', `Titre ${d.numeroDossier} – exemplaire ${d.exemplaire} – motif : « ${d.motif} ». Une seule réimpression de cet exemplaire sera autorisée.`, 'Commentaire (facultatif)', 'Approuver');
    if (c === null) return;
    this.admin.approuverDemande(d.id, c).subscribe({
      next: () => { this.toast.succes('Réimpression approuvée'); this.charger(0); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  async rejeter(d: DemandeReimpression): Promise<void> {
    const m = await this.dialogue.motif('Refuser la réimpression', `Titre ${d.numeroDossier}. Indiquez la raison du refus.`, 'Refuser');
    if (!m) return;
    this.admin.rejeterDemande(d.id, m).subscribe({
      next: () => { this.toast.succes('Demande refusée'); this.charger(0); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }
}
