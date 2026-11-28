import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ElementCorbeille, Page } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { DialogueService } from '../../shared/components/dialogue.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';
import { PaginationComponent } from '../../shared/components/pagination.component';

const ENTITES: Record<string, string> = { TITRE: 'Titre foncier', UTILISATEUR: 'Utilisateur', DOCUMENT: 'Document scanné', MODELE_TEXTE: 'Modèle de texte', ARCHIVE_DOSSIER: 'Dossier d\'archive' };

@Component({
  selector: 'app-corbeille',
  standalone: true,
  imports: [FormsModule, DatePipe, PageEnteteComponent, PaginationComponent],
  template: `
    <app-page-entete titre="Corbeille" icone="trash3" sousTitre="Tout élément supprimé est conservé ici avec son motif, restaurable à tout moment" />
    <div class="carte">
      <div class="filtres">
        <div class="champ recherche"><label>Recherche</label><input [(ngModel)]="q" (keyup.enter)="charger(0)" placeholder="Référence, libellé, motif" /></div>
        <div class="champ"><label>Type</label><select [(ngModel)]="entite" (ngModelChange)="charger(0)">
          <option value="">Tous</option>@for (e of entites; track e[0]) { <option [value]="e[0]">{{ e[1] }}</option> }</select></div>
        <div class="champ"><label>État</label><select [(ngModel)]="statut" (ngModelChange)="charger(0)">
          <option value="EN_CORBEILLE">Dans la corbeille</option><option value="RESTAURE">Restaurés</option><option value="PURGE">Supprimés définitivement</option><option value="">Tous</option></select></div>
      </div>
      <div class="tableau-conteneur">
        <table class="tableau">
          <thead><tr><th>Type</th><th>Élément</th><th>Motif de suppression</th><th>Supprimé par</th><th>Le</th><th>État</th><th></th></tr></thead>
          <tbody>
            @for (c of page()?.content; track c.id) {
              <tr>
                <td><span class="badge info">{{ nom(c.entite) }}</span></td>
                <td><strong>{{ c.libelle }}</strong><br><small class="mono">{{ c.reference }}</small></td>
                <td class="motif">{{ c.motif }}</td>
                <td>{{ c.supprimePar }}</td>
                <td>{{ c.supprimeLe | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td>@switch (c.statut) {
                  @case ('EN_CORBEILLE') { <span class="badge alerte">En corbeille</span> }
                  @case ('RESTAURE') { <span class="badge succes">Restauré</span><br><small>{{ c.traitePar }}</small> }
                  @case ('PURGE') { <span class="badge danger">Supprimé</span><br><small>{{ c.traitePar }}</small> } }</td>
                <td class="ligne">
                  <button class="btn petit" (click)="detail.set(c)" title="Voir les données"><i class="bi bi-eye"></i></button>
                  @if (c.statut === 'EN_CORBEILLE') {
                    @if (auth.aPermission('CORBEILLE_RESTORE')) { <button class="btn petit succes" (click)="restaurer(c)"><i class="bi bi-arrow-counterclockwise"></i> Restaurer</button> }
                    @if (auth.aPermission('CORBEILLE_PURGE')) { <button class="btn petit danger" (click)="purger(c)" title="Supprimer définitivement"><i class="bi bi-x-octagon"></i></button> }
                  }
                </td>
              </tr>
            } @empty { <tr><td colspan="7"><div class="vide"><i class="bi bi-trash3"></i>La corbeille est vide</div></td></tr> }
          </tbody>
        </table>
      </div>
      @if (page(); as p) { <app-pagination [page]="p.page" [taille]="20" [total]="p.totalElements" [pages]="p.totalPages" (pageChange)="charger($event)" /> }
    </div>
    @if (detail(); as d) {
      <div class="voile" (click)="detail.set(null)">
        <div class="modale large" (click)="$event.stopPropagation()">
          <div class="modale-entete"><h2>{{ d.libelle }}</h2><button class="btn icone lien" (click)="detail.set(null)"><i class="bi bi-x-lg"></i></button></div>
          <div class="modale-corps"><p><b>Motif :</b> {{ d.motif }}</p><pre class="json">{{ jolie(d.donnees) }}</pre></div>
        </div>
      </div>
    }`,
  styles: [`.motif { max-width:320px; }`]
})
export class CorbeilleComponent implements OnInit {
  private admin = inject(AdminService);
  private toast = inject(ToastService);
  private dialogue = inject(DialogueService);
  auth = inject(AuthService);
  entites = Object.entries(ENTITES);
  page = signal<Page<ElementCorbeille> | null>(null);
  detail = signal<ElementCorbeille | null>(null);
  q = '';
  entite = '';
  statut = 'EN_CORBEILLE';

  ngOnInit(): void { this.charger(0); }

  charger(p: number): void {
    this.admin.corbeille({ q: this.q, entite: this.entite, statut: this.statut, page: p, size: 20 }).subscribe(r => this.page.set(r));
  }

  nom(e: string): string { return ENTITES[e] ?? e; }

  jolie(json: string): string {
    try { return JSON.stringify(JSON.parse(json), null, 2); } catch { return json; }
  }

  async restaurer(c: ElementCorbeille): Promise<void> {
    if (!await this.dialogue.confirmer('Restaurer', `Restaurer « ${c.libelle} » ?`, 'Restaurer')) return;
    this.admin.restaurer(c.id).subscribe({
      next: r => { this.toast.succes(r.message); this.charger(0); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  async purger(c: ElementCorbeille): Promise<void> {
    if (!await this.dialogue.confirmer('Suppression définitive', `« ${c.libelle} » sera supprimé définitivement. Cette action est irréversible.`, 'Supprimer définitivement', true)) return;
    this.admin.purger(c.id).subscribe({
      next: r => { this.toast.succes(r.message); this.charger(0); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }
}
