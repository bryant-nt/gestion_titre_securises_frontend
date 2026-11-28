import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Permission, Role } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { DialogueService } from '../../shared/components/dialogue.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';

@Component({
  selector: 'app-roles',
  standalone: true,
  imports: [FormsModule, PageEnteteComponent],
  template: `
    <app-page-entete titre="Rôles et permissions" icone="shield-lock" sousTitre="Chaque fonctionnalité est protégée par une permission">
      <button class="btn primaire" (click)="nouveau()"><i class="bi bi-plus-lg"></i> Nouveau rôle</button>
    </app-page-entete>
    <div class="disposition">
      <div class="carte liste">
        @for (r of roles(); track r.id) {
          <div class="role" [class.actif]="r.id === selection()?.id" (click)="choisir(r)">
            <div><strong>{{ r.libelle }}</strong><br><small class="mono">{{ r.code }}</small></div>
            <div class="droite"><span class="badge info">{{ r.permissions.length }} perm.</span><br><small>{{ r.nombreUtilisateurs }} utilisateur(s)</small></div>
          </div>
        }
      </div>
      <div class="carte">
        @if (selection() || creation()) {
          <div class="grille g3">
            <div class="champ"><label>Code</label><input [(ngModel)]="code" [disabled]="!creation()" class="mono" placeholder="AGENT_SAISIE" /></div>
            <div class="champ"><label>Libellé</label><input [(ngModel)]="libelle" [disabled]="verrouille()" /></div>
            <div class="champ"><label>Description</label><input [(ngModel)]="description" [disabled]="verrouille()" /></div>
          </div>
          @if (verrouille()) { <div class="message info mt"><i class="bi bi-lock"></i><span>Le rôle Super administrateur a toutes les permissions et ne peut pas être modifié.</span></div> }
          <div class="modules mt">
            @for (m of modules(); track m.nom) {
              <div class="module">
                <div class="ligne entre"><strong>{{ m.nom }}</strong>
                  @if (!verrouille()) { <button class="btn lien petit" (click)="toutCocher(m.permissions)">Tout cocher</button> }</div>
                @for (p of m.permissions; track p.id) {
                  <label class="case"><input type="checkbox" [checked]="coches().has(p.id)" (change)="basculer(p.id)" [disabled]="verrouille()" />
                    {{ p.libelle }} <small class="mono doux">{{ p.code }}</small></label>
                }
              </div>
            }
          </div>
          @if (!verrouille()) {
            <div class="ligne entre mt">
              @if (selection() && !selection()!.systeme) { <button class="btn danger" (click)="supprimer()"><i class="bi bi-trash"></i> Supprimer le rôle</button> }
              <span class="espace"></span>
              <button class="btn primaire" (click)="enregistrer()"><i class="bi bi-save"></i> Enregistrer</button>
            </div>
          }
        } @else { <div class="vide"><i class="bi bi-shield"></i>Sélectionnez un rôle</div> }
      </div>
    </div>`,
  styles: [`.disposition { display:grid; grid-template-columns:320px 1fr; gap:1rem; align-items:start; }
            @media (max-width:900px) { .disposition { grid-template-columns:1fr; } }
            .liste { padding:.5rem; } .role { display:flex; justify-content:space-between; padding:.7rem; border-radius:8px; cursor:pointer;
              &:hover { background:#f8fafc; } &.actif { background:var(--primaire-clair); } }
            .modules { display:grid; grid-template-columns:repeat(auto-fill, minmax(280px, 1fr)); gap:.8rem; }
            .module { border:1px solid var(--bord); border-radius:8px; padding:.7rem; display:flex; flex-direction:column; gap:.35rem; }
            .case { font-weight:400; } .espace { flex:1; }`]
})
export class RolesComponent implements OnInit {
  private admin = inject(AdminService);
  private toast = inject(ToastService);
  private dialogue = inject(DialogueService);
  roles = signal<Role[]>([]);
  permissions = signal<Permission[]>([]);
  selection = signal<Role | null>(null);
  creation = signal(false);
  coches = signal(new Set<number>());
  code = ''; libelle = ''; description = '';

  verrouille = computed(() => this.selection()?.code === 'SUPER_ADMIN');
  modules = computed(() => {
    const m = new Map<string, Permission[]>();
    this.permissions().forEach(p => m.set(p.module, [...(m.get(p.module) ?? []), p]));
    return [...m.entries()].map(([nom, permissions]) => ({ nom, permissions }));
  });

  ngOnInit(): void {
    this.admin.permissions().subscribe(p => this.permissions.set(p));
    this.charger();
  }

  charger(id?: number): void {
    this.admin.roles().subscribe(r => {
      this.roles.set(r);
      const s = r.find(x => x.id === (id ?? this.selection()?.id));
      if (s) this.choisir(s);
    });
  }

  choisir(r: Role): void {
    this.creation.set(false);
    this.selection.set(r);
    this.code = r.code; this.libelle = r.libelle; this.description = r.description ?? '';
    this.coches.set(new Set(r.permissions.map(p => p.id)));
  }

  nouveau(): void {
    this.selection.set(null);
    this.creation.set(true);
    this.code = ''; this.libelle = ''; this.description = '';
    this.coches.set(new Set());
  }

  basculer(id: number): void {
    const s = new Set(this.coches());
    if (s.has(id)) s.delete(id); else s.add(id);
    this.coches.set(s);
  }

  toutCocher(l: Permission[]): void {
    const s = new Set(this.coches());
    l.forEach(p => s.add(p.id));
    this.coches.set(s);
  }

  enregistrer(): void {
    const corps = { code: this.code.trim().toUpperCase(), libelle: this.libelle, description: this.description, permissionIds: [...this.coches()] };
    const s = this.selection();
    (s ? this.admin.modifierRole(s.id, corps) : this.admin.creerRole(corps)).subscribe({
      next: r => { this.toast.succes('Rôle enregistré'); this.charger(r.id); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  async supprimer(): Promise<void> {
    const s = this.selection();
    if (!s || !await this.dialogue.confirmer('Supprimer le rôle', `Supprimer le rôle « ${s.libelle} » ?`, 'Supprimer', true)) return;
    this.admin.supprimerRole(s.id).subscribe({
      next: () => { this.toast.succes('Rôle supprimé'); this.selection.set(null); this.charger(); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }
}
