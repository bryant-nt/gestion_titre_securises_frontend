import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Notification, Page } from '../../core/models/api.models';
import { NotificationService } from '../../core/services/notification.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';
import { PaginationComponent } from '../../shared/components/pagination.component';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [DatePipe, PageEnteteComponent, PaginationComponent],
  template: `
    <app-page-entete titre="Notifications" icone="bell">
      <button class="btn" (click)="toutLu()"><i class="bi bi-check2-all"></i> Tout marquer comme lu</button>
    </app-page-entete>
    <div class="carte">
      @for (n of page()?.content; track n.id) {
        <div class="notif" [class.non-lue]="!n.lu" (click)="ouvrir(n)">
          <span class="badge" [class.info]="n.type === 'INFO'" [class.succes]="n.type === 'SUCCES'" [class.danger]="n.type === 'ALERTE'" [class.alerte]="n.type === 'ACTION'">{{ n.type }}</span>
          <div class="texte"><strong>{{ n.titre }}</strong><div>{{ n.message }}</div></div>
          <small>{{ n.creeLe | date: 'dd/MM/yyyy HH:mm' }}</small>
        </div>
      } @empty { <div class="vide"><i class="bi bi-bell-slash"></i>Aucune notification</div> }
      @if (page(); as p) { <app-pagination [page]="p.page" [taille]="20" [total]="p.totalElements" [pages]="p.totalPages" (pageChange)="charger($event)" /> }
    </div>`,
  styles: [`.notif { display:flex; gap:1rem; align-items:flex-start; padding:.8rem .5rem; border-bottom:1px solid #f1f5f9; cursor:pointer;
              &:hover { background:#f8fafc; } &.non-lue { background:#f0f6ff; } .texte { flex:1; } small { color:var(--texte-doux); white-space:nowrap; } }`]
})
export class NotificationsComponent implements OnInit {
  private service = inject(NotificationService);
  private router = inject(Router);
  page = signal<Page<Notification> | null>(null);

  ngOnInit(): void { this.charger(0); }

  charger(p: number): void { this.service.liste(p, 20).subscribe(r => this.page.set(r)); }

  ouvrir(n: Notification): void {
    if (!n.lu) this.service.marquerLue(n.id).subscribe(() => this.service.rafraichir());
    if (n.lien) this.router.navigateByUrl(n.lien);
  }

  toutLu(): void {
    this.service.toutLu().subscribe(() => { this.service.rafraichir(); this.charger(0); });
  }
}
