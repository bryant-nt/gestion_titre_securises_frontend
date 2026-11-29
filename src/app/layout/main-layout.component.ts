import { DatePipe } from '@angular/common';
import { Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Notification } from '../core/models/api.models';
import { AuthService } from '../core/services/auth.service';
import { NotificationService } from '../core/services/notification.service';
import { PublicService } from '../core/services/public.service';
import { TypesDocumentService } from '../core/services/types-document.service';
import { MENU } from './menu';
import { AsyncPipe } from '@angular/common';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, DatePipe, AsyncPipe],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss'
})
export class MainLayoutComponent implements OnInit, OnDestroy {
  auth = inject(AuthService);
  notifications = inject(NotificationService);
  private router = inject(Router);
  infos$ = inject(PublicService).infos$;
  private typesDocument = inject(TypesDocumentService);

  menuOuvert = signal(true);
  panneauNotif = signal(false);
  menuUtilisateur = signal(false);
  liste = signal<Notification[]>([]);
  annee = new Date().getFullYear();

  menu = computed(() => {
    this.auth.profil();
    return MENU.map(g => ({ ...g, entrees: g.entrees.filter(e => this.auth.aPermission(...e.permissions)) }))
      .filter(g => g.entrees.length > 0);
  });

  initiales = computed(() => {
    const p = this.auth.profil();
    return p ? (p.prenom.charAt(0) + p.nom.charAt(0)).toUpperCase() : '';
  });

  ngOnInit(): void {
    this.notifications.demarrer();
    this.typesDocument.charger();
    this.auth.rechargerProfil().subscribe();
    if (window.innerWidth < 900) this.menuOuvert.set(false);
  }

  ngOnDestroy(): void {
    this.notifications.arreter();
  }

  basculerNotifications(ev: Event): void {
    ev.stopPropagation();
    this.menuUtilisateur.set(false);
    this.panneauNotif.update(v => !v);
    if (this.panneauNotif()) this.notifications.liste(0, 12).subscribe(p => this.liste.set(p.content));
  }

  ouvrirNotification(n: Notification): void {
    if (!n.lu) this.notifications.marquerLue(n.id).subscribe(() => this.notifications.rafraichir());
    this.panneauNotif.set(false);
    if (n.lien) this.router.navigateByUrl(n.lien);
  }

  toutLu(): void {
    this.notifications.toutLu().subscribe(() => {
      this.notifications.rafraichir();
      this.liste.update(l => l.map(n => ({ ...n, lu: true })));
    });
  }

  basculerUtilisateur(ev: Event): void {
    ev.stopPropagation();
    this.panneauNotif.set(false);
    this.menuUtilisateur.update(v => !v);
  }

  @HostListener('document:click')
  fermerPanneaux(): void {
    this.panneauNotif.set(false);
    this.menuUtilisateur.set(false);
  }

  deconnexion(): void {
    this.auth.logout();
  }
}
