import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';

@Component({
  selector: 'app-profil',
  standalone: true,
  imports: [DatePipe, RouterLink, PageEnteteComponent],
  template: `
    <app-page-entete titre="Mon profil" icone="person" />
    @if (auth.profil(); as p) {
      <div class="grille g2">
        <div class="carte">
          <div class="carte-titre"><i class="bi bi-person-vcard"></i> Identité</div>
          <dl class="definitions">
            <dt>Nom complet</dt><dd>{{ p.nomComplet }}</dd>
            <dt>Nom d'utilisateur</dt><dd class="mono">{{ p.username }}</dd>
            <dt>Email</dt><dd>{{ p.email || '—' }}</dd>
            <dt>Fonction</dt><dd>{{ p.fonction || '—' }}</dd>
            <dt>Rôle</dt><dd>{{ p.roleLibelle }}</dd>
            <dt>Dernière connexion</dt><dd>{{ p.derniereConnexion | date: 'dd/MM/yyyy HH:mm' }}</dd>
          </dl>
          <a class="btn mt" routerLink="/changer-mot-de-passe"><i class="bi bi-key"></i> Changer le mot de passe</a>
        </div>
        <div class="carte">
          <div class="carte-titre"><i class="bi bi-shield-check"></i> Mes permissions ({{ p.permissions.length }})</div>
          <div class="ligne">@for (x of p.permissions; track x) { <span class="badge info">{{ x }}</span> }</div>
        </div>
      </div>
    }`
})
export class ProfilComponent {
  auth = inject(AuthService);
}
