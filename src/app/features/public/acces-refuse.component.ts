import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-acces-refuse',
  standalone: true,
  imports: [RouterLink],
  template: `<div class="carte vide"><i class="bi bi-shield-x"></i><h2>Accès refusé</h2>
    <p>Vous n'avez pas la permission d'accéder à cette page. Contactez l'administrateur si nécessaire.</p>
    <a class="btn primaire" routerLink="/">Retour à l'accueil</a></div>`
})
export class AccesRefuseComponent {}
