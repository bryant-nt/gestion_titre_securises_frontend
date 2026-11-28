import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Page, Role, Utilisateur } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { DialogueService } from '../../shared/components/dialogue.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';
import { PaginationComponent } from '../../shared/components/pagination.component';

@Component({
  selector: 'app-utilisateurs',
  standalone: true,
  imports: [FormsModule, ReactiveFormsModule, DatePipe, PageEnteteComponent, PaginationComponent],
  template: `
    <app-page-entete titre="Utilisateurs" icone="person-badge" sousTitre="Comptes, rôles, activation et réinitialisation des mots de passe">
      @if (gestion) { <button class="btn primaire" (click)="ouvrir(null)"><i class="bi bi-person-plus"></i> Nouvel utilisateur</button> }
    </app-page-entete>
    <div class="carte">
      <div class="filtres">
        <div class="champ recherche"><label>Recherche</label><input [(ngModel)]="q" (keyup.enter)="charger(0)" placeholder="Nom, prénom, identifiant, email" /></div>
        <div class="champ"><label>Rôle</label><select [(ngModel)]="roleId" (ngModelChange)="charger(0)">
          <option [ngValue]="null">Tous</option>@for (r of roles(); track r.id) { <option [ngValue]="r.id">{{ r.libelle }}</option> }</select></div>
        <button class="btn" (click)="charger(0)"><i class="bi bi-search"></i></button>
      </div>
      <div class="tableau-conteneur">
        <table class="tableau">
          <thead><tr><th>Utilisateur</th><th>Identifiant</th><th>Rôle</th><th>Fonction</th><th>Dernière connexion</th><th>État</th><th></th></tr></thead>
          <tbody>
            @for (u of page()?.content; track u.id) {
              <tr>
                <td><strong>{{ u.nomComplet }}</strong><br><small>{{ u.email }}</small></td>
                <td class="mono">{{ u.username }}</td>
                <td><span class="badge info">{{ u.roleLibelle }}</span></td>
                <td>{{ u.fonction }}</td>
                <td>{{ u.derniereConnexion ? (u.derniereConnexion | date: 'dd/MM/yyyy HH:mm') : 'Jamais' }}</td>
                <td>
                  @if (!u.actif) { <span class="badge danger">Désactivé</span> }
                  @else if (u.verrouille) { <span class="badge alerte">Verrouillé</span> }
                  @else { <span class="badge succes">Actif</span> }
                  @if (u.doitChangerMdp) { <br><small>Doit changer son mot de passe</small> }
                </td>
                <td class="ligne">
                  @if (gestion) {
                    <button class="btn petit" (click)="ouvrir(u)" title="Modifier"><i class="bi bi-pencil"></i></button>
                    <button class="btn petit" (click)="reinitialiser(u)" title="Réinitialiser le mot de passe"><i class="bi bi-key"></i></button>
                    <button class="btn petit" (click)="basculer(u)" [title]="u.actif ? 'Désactiver' : 'Activer'"><i class="bi" [class]="u.actif ? 'bi-pause-circle' : 'bi-play-circle'"></i></button>
                    <button class="btn petit" (click)="supprimer(u)" title="Supprimer"><i class="bi bi-trash"></i></button>
                  }
                </td>
              </tr>
            } @empty { <tr><td colspan="7"><div class="vide">Aucun utilisateur</div></td></tr> }
          </tbody>
        </table>
      </div>
      @if (page(); as p) { <app-pagination [page]="p.page" [taille]="20" [total]="p.totalElements" [pages]="p.totalPages" (pageChange)="charger($event)" /> }
    </div>

    @if (edition()) {
      <div class="voile">
        <form class="modale large" [formGroup]="form" (ngSubmit)="enregistrer()">
          <div class="modale-entete"><h2>{{ courant() ? 'Modifier l\\'utilisateur' : 'Nouvel utilisateur' }}</h2>
            <button type="button" class="btn icone lien" (click)="edition.set(false)"><i class="bi bi-x-lg"></i></button></div>
          <div class="modale-corps">
            <div class="grille g2">
              <div class="champ"><label>Nom <span class="requis">*</span></label><input formControlName="nom" /></div>
              <div class="champ"><label>Prénom <span class="requis">*</span></label><input formControlName="prenom" /></div>
              <div class="champ"><label>Identifiant de connexion <span class="requis">*</span></label><input formControlName="username" class="mono" /></div>
              <div class="champ"><label>Matricule</label><input formControlName="matricule" /></div>
              <div class="champ"><label>Email</label><input type="email" formControlName="email" /></div>
              <div class="champ"><label>Téléphone</label><input formControlName="telephone" /></div>
              <div class="champ"><label>Fonction</label><input formControlName="fonction" /></div>
              <div class="champ"><label>Rôle <span class="requis">*</span></label>
                <select formControlName="roleId">@for (r of roles(); track r.id) { <option [ngValue]="r.id">{{ r.libelle }}</option> }</select></div>
              @if (!courant()) {
                <div class="champ span2"><label>Mot de passe initial <span class="requis">*</span></label><input type="text" formControlName="motDePasse" class="mono" />
                  <span class="aide">8 caractères min. avec majuscule, minuscule, chiffre et caractère spécial. L'utilisateur devra le changer à sa première connexion.</span></div>
              }
            </div>
          </div>
          <div class="modale-pied">
            <button type="button" class="btn" (click)="edition.set(false)">Annuler</button>
            <button class="btn primaire" [disabled]="form.invalid">Enregistrer</button>
          </div>
        </form>
      </div>
    }`
})
export class UtilisateursComponent implements OnInit {
  private admin = inject(AdminService);
  private toast = inject(ToastService);
  private dialogue = inject(DialogueService);
  private fb = inject(FormBuilder);
  gestion = inject(AuthService).aPermission('USER_MANAGE');
  page = signal<Page<Utilisateur> | null>(null);
  roles = signal<Role[]>([]);
  edition = signal(false);
  courant = signal<Utilisateur | null>(null);
  q = '';
  roleId: number | null = null;
  form = this.fb.group({
    nom: ['', Validators.required], prenom: ['', Validators.required],
    username: ['', [Validators.required, Validators.pattern(/^[a-zA-Z0-9._-]{3,60}$/)]],
    matricule: [''], email: ['', Validators.email], telephone: [''], fonction: [''],
    roleId: [null as number | null, Validators.required], motDePasse: ['']
  });

  ngOnInit(): void {
    this.admin.roles().subscribe(r => this.roles.set(r));
    this.charger(0);
  }

  charger(p: number): void {
    this.admin.utilisateurs({ q: this.q, roleId: this.roleId, page: p, size: 20 }).subscribe(r => this.page.set(r));
  }

  ouvrir(u: Utilisateur | null): void {
    this.courant.set(u);
    this.form.reset({ nom: u?.nom ?? '', prenom: u?.prenom ?? '', username: u?.username ?? '', matricule: u?.matricule ?? '',
      email: u?.email ?? '', telephone: u?.telephone ?? '', fonction: u?.fonction ?? '', roleId: u?.roleId ?? null, motDePasse: '' });
    if (u) this.form.controls.username.disable(); else this.form.controls.username.enable();
    this.edition.set(true);
  }

  enregistrer(): void {
    const u = this.courant();
    const corps = { ...this.form.getRawValue(), actif: u ? u.actif : true };
    const appel = u ? this.admin.modifierUtilisateur(u.id, corps) : this.admin.creerUtilisateur(corps);
    appel.subscribe({
      next: () => { this.toast.succes('Utilisateur enregistré'); this.edition.set(false); this.charger(0); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  async reinitialiser(u: Utilisateur): Promise<void> {
    const mdp = await this.dialogue.saisie('Réinitialiser le mot de passe', `Nouveau mot de passe temporaire pour ${u.nomComplet}. Ses sessions ouvertes seront fermées.`, 'Mot de passe temporaire', 'Réinitialiser');
    if (!mdp) return;
    this.admin.reinitialiserMdp(u.id, mdp).subscribe({
      next: r => this.toast.succes(r.message),
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  basculer(u: Utilisateur): void {
    this.admin.activer(u.id, !u.actif).subscribe({
      next: () => { this.toast.succes(u.actif ? 'Compte désactivé (sessions fermées)' : 'Compte activé'); this.charger(this.page()?.page ?? 0); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  async supprimer(u: Utilisateur): Promise<void> {
    const motif = await this.dialogue.motif('Supprimer l\'utilisateur', `${u.nomComplet} sera envoyé à la corbeille.`, 'Supprimer');
    if (!motif) return;
    this.admin.supprimerUtilisateur(u.id, motif).subscribe({
      next: () => { this.toast.succes('Utilisateur envoyé à la corbeille'); this.charger(0); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }
}
