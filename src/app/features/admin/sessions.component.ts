import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Session } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { DialogueService } from '../../shared/components/dialogue.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';

@Component({
  selector: 'app-sessions',
  standalone: true,
  imports: [DatePipe, PageEnteteComponent],
  template: `
    <app-page-entete titre="Sessions actives" icone="pc-display" sousTitre="Qui est connecté, depuis quel poste ; fermeture forcée d'une session">
      <button class="btn" (click)="charger()"><i class="bi bi-arrow-clockwise"></i> Actualiser</button>
    </app-page-entete>
    <div class="carte">
      <div class="tableau-conteneur">
        <table class="tableau">
          <thead><tr><th>Utilisateur</th><th>Adresse IP</th><th>Navigateur</th><th>Connecté le</th><th>Dernière activité</th><th>Expire le</th><th></th></tr></thead>
          <tbody>
            @for (s of sessions(); track s.id) {
              <tr>
                <td><strong>{{ s.nomComplet }}</strong><br><small class="mono">{{ s.username }}</small>
                  @if (s.sessionCourante) { <span class="badge succes">Vous</span> }</td>
                <td class="mono">{{ s.adresseIp }}</td>
                <td class="ua">{{ s.userAgent }}</td>
                <td>{{ s.creeLe | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td>{{ s.derniereActivite | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td>{{ s.expireLe | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td>@if (!s.sessionCourante) { <button class="btn petit danger" (click)="revoquer(s)"><i class="bi bi-plug"></i> Déconnecter</button> }</td>
              </tr>
            } @empty { <tr><td colspan="7"><div class="vide">Aucune session active</div></td></tr> }
          </tbody>
        </table>
      </div>
    </div>`,
  styles: [`.ua { max-width:280px; font-size:.78rem; color:var(--texte-doux); }`]
})
export class SessionsComponent implements OnInit {
  private admin = inject(AdminService);
  private toast = inject(ToastService);
  private dialogue = inject(DialogueService);
  sessions = signal<Session[]>([]);

  ngOnInit(): void { this.charger(); }

  charger(): void { this.admin.sessions().subscribe(s => this.sessions.set(s)); }

  async revoquer(s: Session): Promise<void> {
    if (!await this.dialogue.confirmer('Fermer la session', `${s.nomComplet} sera immédiatement déconnecté.`, 'Déconnecter', true)) return;
    this.admin.revoquerSession(s.id).subscribe({
      next: r => { this.toast.succes(r.message); this.charger(); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }
}
