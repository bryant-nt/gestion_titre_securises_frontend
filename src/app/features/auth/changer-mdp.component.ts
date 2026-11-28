import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';

@Component({
  selector: 'app-changer-mdp',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="page">
      <form class="carte" [formGroup]="form" (ngSubmit)="valider()">
        <h2><i class="bi bi-key"></i> Changer le mot de passe</h2>
        @if (obligatoire()) {
          <div class="message alerte"><i class="bi bi-shield-exclamation"></i>
            <span>Pour des raisons de sécurité, vous devez définir votre propre mot de passe avant de continuer.</span></div>
        }
        @if (erreur()) { <div class="message erreur"><i class="bi bi-x-circle"></i><span>{{ erreur() }}</span></div> }
        <div class="champ"><label>Mot de passe actuel</label><input type="password" formControlName="ancien" autocomplete="current-password" /></div>
        <div class="champ"><label>Nouveau mot de passe</label><input type="password" formControlName="nouveau" autocomplete="new-password" /></div>
        <ul class="regles">
          <li [class.ok]="regle(8)"><i class="bi" [class]="regle(8) ? 'bi-check-circle-fill' : 'bi-circle'"></i> 8 caractères minimum</li>
          <li [class.ok]="maj()"><i class="bi" [class]="maj() ? 'bi-check-circle-fill' : 'bi-circle'"></i> Une majuscule et une minuscule</li>
          <li [class.ok]="chiffre()"><i class="bi" [class]="chiffre() ? 'bi-check-circle-fill' : 'bi-circle'"></i> Un chiffre</li>
          <li [class.ok]="special()"><i class="bi" [class]="special() ? 'bi-check-circle-fill' : 'bi-circle'"></i> Un caractère spécial</li>
        </ul>
        <div class="champ"><label>Confirmation</label><input type="password" formControlName="confirmation" autocomplete="new-password" /></div>
        <div class="ligne entre">
          <button type="button" class="btn" (click)="annuler()">{{ obligatoire() ? 'Se déconnecter' : 'Annuler' }}</button>
          <button class="btn primaire" [disabled]="form.invalid || chargement()">Enregistrer</button>
        </div>
      </form>
    </div>`,
  styles: [`.page { min-height:100vh; display:flex; align-items:center; justify-content:center; padding:1rem; }
            .carte { width:100%; max-width:460px; display:flex; flex-direction:column; gap:1rem; }
            .regles { list-style:none; padding:0; margin:-.4rem 0 0; font-size:.82rem; color:var(--texte-doux);
              li { margin:.2rem 0; } li.ok { color:var(--accent); } }`]
})
export class ChangerMdpComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);
  form = this.fb.nonNullable.group({ ancien: ['', Validators.required], nouveau: ['', Validators.required], confirmation: ['', Validators.required] });
  obligatoire = computed(() => !!this.auth.profil()?.doitChangerMdp);
  chargement = signal(false);
  erreur = signal('');
  private valeur = signal('');

  constructor() {
    this.form.controls.nouveau.valueChanges.subscribe(v => this.valeur.set(v));
  }

  regle = (n: number) => this.valeur().length >= n;
  maj = () => /[A-Z]/.test(this.valeur()) && /[a-z]/.test(this.valeur());
  chiffre = () => /\d/.test(this.valeur());
  special = () => /[^A-Za-z0-9]/.test(this.valeur());

  valider(): void {
    const { ancien, nouveau, confirmation } = this.form.getRawValue();
    if (nouveau !== confirmation) { this.erreur.set('La confirmation ne correspond pas.'); return; }
    this.chargement.set(true);
    this.auth.changerMotDePasse(ancien, nouveau, confirmation).subscribe({
      next: r => { this.toast.succes(r.message); this.router.navigate(['/']); },
      error: async e => { this.chargement.set(false); this.erreur.set(await messageErreur(e)); }
    });
  }

  annuler(): void {
    if (this.obligatoire()) this.auth.logout(); else this.router.navigate(['/']);
  }
}
