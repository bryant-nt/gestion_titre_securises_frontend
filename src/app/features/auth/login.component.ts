import { AsyncPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PublicService } from '../../core/services/public.service';
import { messageErreur } from '../../core/utils/erreurs';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, AsyncPipe, RouterLink],
  template: `
    <div class="page">
      <main class="carte-login">
        <div class="drapeau"><span class="r"></span><span class="v"></span><span class="b"></span></div>
        <div class="officiel">
          <img class="armoiries" src="logos/armoiries.png" alt="Armoiries de la République du Burundi" />
          <div class="texte-officiel">
            <b>RÉPUBLIQUE DU BURUNDI</b>
            <span>{{ (infos$ | async)?.institution || 'Direction des Titres Fonciers et du Cadastre National' }}</span>
          </div>
          <img class="dtfcn" src="logos/dtfcn.png" alt="DTFCN" />
        </div>
        <div class="marque">
          <h1>SITFS</h1>
          <p>Titres fonciers sécurisés <span>&amp;</span> Archives</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="connecter()">
          @if (information()) { <div class="message info"><i class="bi bi-info-circle"></i><span>{{ information() }}</span></div> }
          @if (erreur()) { <div class="message erreur"><i class="bi bi-x-circle"></i><span>{{ erreur() }}</span></div> }
          <div class="champ">
            <label for="u">Nom d'utilisateur</label>
            <div class="saisie"><i class="bi bi-person"></i><input id="u" formControlName="username" autocomplete="username" autofocus /></div>
          </div>
          <div class="champ">
            <label for="p">Mot de passe</label>
            <div class="saisie">
              <i class="bi bi-lock"></i>
              <input id="p" [type]="voir() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" />
              <button type="button" class="oeil" (click)="voir.set(!voir())" [attr.aria-label]="voir() ? 'Masquer' : 'Afficher'">
                <i class="bi" [class.bi-eye]="!voir()" [class.bi-eye-slash]="voir()"></i></button>
            </div>
          </div>
          <button class="btn primaire grand" type="submit" [disabled]="form.invalid || chargement()">
            @if (chargement()) { <span class="spinner petit"></span> } @else { <i class="bi bi-box-arrow-in-right"></i> } Se connecter
          </button>
        </form>

        <div class="modules">
          <span><i class="bi bi-ui-checks-grid"></i> Indexation</span>
          <span><i class="bi bi-printer"></i> Impression sécurisée</span>
          <span class="archive"><i class="bi bi-archive-fill"></i> Archivage</span>
        </div>

        <div class="pied">
          <span><i class="bi bi-shield-lock"></i> Connexions journalisées</span>
          <a routerLink="/verification"><i class="bi bi-qr-code-scan"></i> Vérifier un titre</a>
        </div>
      </main>
      <footer>{{ (infos$ | async)?.equipeProjet }}</footer>
    </div>`,
  styles: [`
    .page { min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:2rem 1rem 1rem;
      background: radial-gradient(1200px 600px at 15% -10%, #dfe9f5 0%, transparent 60%),
                  radial-gradient(900px 500px at 110% 110%, #e7f2d8 0%, transparent 55%), #f4f6fa; }
    .carte-login { width:100%; max-width:430px; background:#fff; border:1px solid #e2e8f0; border-radius:16px; padding:1.9rem 2rem 1.3rem;
      box-shadow:0 20px 45px -20px rgba(15,36,64,.35), 0 2px 6px rgba(15,36,64,.06); position:relative; overflow:hidden; }
    .drapeau { position:absolute; top:0; left:0; right:0; display:flex; height:5px; span { flex:1; } .r { background:#ce1126; } .v { background:#1eb53a; } .b { background:#e5e7eb; } }
    .officiel { display:flex; align-items:center; gap:.7rem; margin-top:.3rem; padding-bottom:.9rem; border-bottom:1px solid #eef2f7; }
    .armoiries { height:58px; width:auto; flex-shrink:0; }
    .dtfcn { height:54px; width:54px; border-radius:50%; flex-shrink:0; box-shadow:0 1px 4px rgba(15,36,64,.15); }
    .texte-officiel { flex:1; text-align:center; display:flex; flex-direction:column; gap:.15rem;
      b { font-size:.8rem; letter-spacing:.12em; color:var(--primaire-fonce); } span { font-size:.7rem; color:var(--texte-doux); line-height:1.25; } }
    .marque { text-align:center; margin:1rem 0 1.2rem; }
    h1 { margin:0; font-size:1.45rem; letter-spacing:.1em; color:var(--primaire-fonce); }
    .marque p { margin:.1rem 0 0; font-size:.88rem; color:#475569; span { color:#65a30d; font-weight:700; } }
    form { display:flex; flex-direction:column; gap:.95rem; }
    .champ label { font-size:.8rem; }
    .saisie { position:relative; display:flex; align-items:center;
      > i { position:absolute; left:.8rem; color:#94a3b8; }
      input { padding-left:2.4rem; height:44px; width:100%; }
      .oeil { position:absolute; right:.4rem; border:none; background:none; cursor:pointer; color:#64748b; font-size:1.05rem; } }
    .grand { height:44px; justify-content:center; margin-top:.2rem; }
    .modules { display:flex; justify-content:center; gap:.3rem; flex-wrap:wrap; margin:1.3rem 0 .9rem;
      span { font-size:.69rem; color:#475569; background:#f1f5f9; border-radius:999px; padding:.25rem .65rem; display:inline-flex; gap:.3rem; align-items:center; }
      .archive { background:#eef7dc; color:#3f6212; font-weight:600; i { color:#65a30d; } } }
    .pied { display:flex; justify-content:space-between; gap:.5rem; flex-wrap:wrap; font-size:.75rem; color:var(--texte-doux); border-top:1px solid #eef2f7; padding-top:.8rem; }
    footer { margin-top:1.2rem; font-size:.74rem; color:#94a3b8; text-align:center; max-width:520px; }
    .spinner.petit { width:16px; height:16px; border-width:2px; border-top-color:#fff; }
  `]
})
export class LoginComponent implements OnInit {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  infos$ = inject(PublicService).infos$;

  form = this.fb.nonNullable.group({ username: ['', Validators.required], password: ['', Validators.required] });
  chargement = signal(false);
  erreur = signal('');
  information = signal('');
  voir = signal(false);

  ngOnInit(): void {
    const motif = this.route.snapshot.queryParamMap.get('motif');
    if (motif === 'expiree') this.information.set('Votre session a expiré (inactivité). Veuillez vous reconnecter.');
    if (motif === 'revoquee') this.information.set('Votre session a été fermée par un administrateur.');
    if (this.auth.connecte()) this.router.navigate(['/']);
  }

  connecter(): void {
    this.erreur.set('');
    this.chargement.set(true);
    const { username, password } = this.form.getRawValue();
    this.auth.login(username, password).subscribe({
      next: r => {
        this.chargement.set(false);
        this.router.navigate([r.utilisateur.doitChangerMdp ? '/changer-mot-de-passe' : '/']);
      },
      error: async e => {
        this.chargement.set(false);
        this.erreur.set(await messageErreur(e));
        this.form.controls.password.reset();
      }
    });
  }
}
