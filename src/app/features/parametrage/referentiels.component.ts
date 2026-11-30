import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Commune, Province, Zone } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { DialogueService } from '../../shared/components/dialogue.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';

@Component({
  selector: 'app-referentiels',
  standalone: true,
  imports: [FormsModule, PageEnteteComponent],
  template: `
    <app-page-entete titre="Provinces, communes et zones" icone="geo-alt" sousTitre="Référentiel administratif utilisé dans l'indexation" />
    <div class="grille g2">
      <div class="carte">
        <div class="carte-titre"><i class="bi bi-map"></i> Provinces</div>
        <div class="ligne mb">
          <input [(ngModel)]="province.code" placeholder="Code" style="max-width:110px" class="mono" />
          <input [(ngModel)]="province.nom" placeholder="Nom de la province" style="flex:1" />
          <button class="btn primaire" (click)="enregistrerProvince()" [disabled]="!province.code || !province.nom">
            {{ province.id ? 'Modifier' : 'Ajouter' }}</button>
        </div>
        <table class="tableau compact">
          <thead><tr><th>Code</th><th>Nom</th><th></th></tr></thead>
          <tbody>@for (p of provinces(); track p.id) {
            <tr><td class="mono">{{ p.code }}</td><td>{{ p.nom }}</td>
              <td><button class="btn petit" (click)="province = { id: p.id, code: p.code, nom: p.nom }"><i class="bi bi-pencil"></i></button></td></tr>
          }</tbody>
        </table>
      </div>
      <div class="carte">
        <div class="carte-titre"><i class="bi bi-pin-map"></i> Communes</div>
        <div class="grille g4 mb">
          <select [(ngModel)]="commune.provinceId"><option [ngValue]="null">Province</option>
            @for (p of provinces(); track p.id) { <option [ngValue]="p.id">{{ p.nom }}</option> }</select>
          <input [(ngModel)]="commune.code" placeholder="Code" class="mono" [disabled]="!!commune.id" />
          <input [(ngModel)]="commune.nom" placeholder="Nom de la commune" />
          <div class="ligne">
            <label class="case"><input type="checkbox" [(ngModel)]="commune.actif" /> Active</label>
            <button class="btn primaire" (click)="enregistrerCommune()" [disabled]="!commune.provinceId || !commune.code || !commune.nom">
              {{ commune.id ? 'Modifier' : 'Ajouter' }}</button>
          </div>
        </div>
        <table class="tableau compact">
          <thead><tr><th>Code</th><th>Commune</th><th>Province</th><th>Zones</th><th>État</th><th></th></tr></thead>
          <tbody>@for (c of communes(); track c.id) {
            <tr [class.choisie]="filtreCommune === c.id"><td class="mono">{{ c.code }}</td><td>{{ c.nom }}</td><td>{{ c.provinceNom }}</td>
              <td><button class="lien" (click)="voirZones(c)" title="Voir et ajouter les zones de cette commune">{{ nombreZones(c.id) }} zone(s)</button></td>
              <td>@if (c.actif) { <span class="badge succes">Active</span> } @else { <span class="badge">Inactive</span> }</td>
              <td><button class="btn petit" (click)="commune = { id: c.id, provinceId: c.provinceId, code: c.code, nom: c.nom, actif: c.actif }"><i class="bi bi-pencil"></i></button></td></tr>
          }</tbody>
        </table>
      </div>
    </div>

    <div class="carte" style="margin-top:1rem">
      <div class="carte-titre"><i class="bi bi-signpost-split"></i> Zones
        <span class="aide">Les zones d'une commune sont proposées dans la fiche d'indexation quand on choisit cette commune.</span></div>
      <div class="ligne mb formulaire-zone">
        <select [(ngModel)]="zone.communeId" style="min-width:200px"><option [ngValue]="null">Commune</option>
          @for (c of communes(); track c.id) { <option [ngValue]="c.id">{{ c.nom }} ({{ c.provinceNom }})</option> }</select>
        <input [(ngModel)]="zone.code" placeholder="Code (facultatif)" class="mono" style="max-width:150px" />
        <input [(ngModel)]="zone.nom" placeholder="Nom de la zone" style="flex:1" (keyup.enter)="enregistrerZone()" />
        <label class="case"><input type="checkbox" [(ngModel)]="zone.actif" /> Active</label>
        <button class="btn primaire" (click)="enregistrerZone()" [disabled]="!zone.communeId || !zone.nom.trim()">
          {{ zone.id ? 'Modifier' : 'Ajouter' }}</button>
        @if (zone.id) { <button class="btn" (click)="nouvelleZone()">Annuler</button> }
      </div>
      <div class="ligne mb">
        <select [(ngModel)]="filtreCommune" style="min-width:200px"><option [ngValue]="null">Toutes les communes</option>
          @for (c of communes(); track c.id) { <option [ngValue]="c.id">{{ c.nom }}</option> }</select>
        <input [(ngModel)]="recherche" placeholder="Rechercher une zone…" style="flex:1" />
        <span class="compteur">{{ zonesFiltrees().length }} zone(s)</span>
      </div>
      <table class="tableau compact">
        <thead><tr><th>Code</th><th>Zone</th><th>Commune</th><th>Province</th><th>État</th><th></th></tr></thead>
        <tbody>
          @for (z of zonesFiltrees(); track z.id) {
            <tr><td class="mono">{{ z.code || '—' }}</td><td>{{ z.nom }}</td><td>{{ z.communeNom }}</td><td>{{ z.provinceNom }}</td>
              <td>@if (z.actif) { <span class="badge succes">Active</span> } @else { <span class="badge">Inactive</span> }</td>
              <td class="actions">
                <button class="btn petit" (click)="modifierZone(z)" title="Modifier"><i class="bi bi-pencil"></i></button>
                <button class="btn petit" (click)="supprimerZone(z)" title="Supprimer"><i class="bi bi-trash"></i></button>
              </td></tr>
          } @empty {
            <tr><td colspan="6" class="vide">Aucune zone{{ filtreCommune ? ' pour cette commune' : '' }}. Ajoutez-en avec le formulaire ci-dessus.</td></tr>
          }
        </tbody>
      </table>
    </div>`,
  styles: [`
    .carte-titre .aide { font-weight:400; font-size:.78rem; color:#64748b; margin-left:.6rem; }
    .formulaire-zone { flex-wrap:wrap; }
    .compteur { font-size:.8rem; color:#64748b; white-space:nowrap; }
    .lien { background:none; border:0; padding:0; color:var(--primaire, #1d4ed8); cursor:pointer; font-size:.85rem; text-decoration:underline; }
    tr.choisie td { background:#f0f7ff; }
    td.actions { white-space:nowrap; display:flex; gap:.3rem; }
    td.vide { text-align:center; color:#64748b; padding:1rem; }
  `]
})
export class ReferentielsComponent implements OnInit {
  private admin = inject(AdminService);
  private toast = inject(ToastService);
  private dialogue = inject(DialogueService);
  provinces = signal<Province[]>([]);
  communes = signal<Commune[]>([]);
  zones = signal<Zone[]>([]);
  province: { id?: number; code: string; nom: string } = { code: '', nom: '' };
  commune: { id?: number; provinceId: number | null; code: string; nom: string; actif: boolean } = { provinceId: null, code: '', nom: '', actif: true };
  zone: { id?: number; communeId: number | null; code: string; nom: string; actif: boolean } = { communeId: null, code: '', nom: '', actif: true };

  private filtre = signal<number | null>(null);
  private texte = signal('');
  get filtreCommune(): number | null { return this.filtre(); }
  set filtreCommune(v: number | null) { this.filtre.set(v); }
  get recherche(): string { return this.texte(); }
  set recherche(v: string) { this.texte.set(v); }

  zonesFiltrees = computed(() => {
    const c = this.filtre();
    const q = this.texte().trim().toLowerCase();
    return this.zones().filter(z => (!c || z.communeId === c)
      && (!q || z.nom.toLowerCase().includes(q) || (z.code ?? '').toLowerCase().includes(q)));
  });

  ngOnInit(): void { this.charger(); }

  charger(): void {
    this.admin.provinces().subscribe(p => this.provinces.set(p));
    this.admin.communes(false).subscribe(c => this.communes.set(c));
    this.chargerZones();
  }

  chargerZones(): void {
    this.admin.zones(null, false).subscribe(z => this.zones.set(z));
  }

  nombreZones(communeId: number): number {
    return this.zones().filter(z => z.communeId === communeId).length;
  }

  voirZones(c: Commune): void {
    this.filtreCommune = c.id;
    if (!this.zone.id) this.zone = { ...this.zone, communeId: c.id };
  }

  enregistrerProvince(): void {
    const p = this.province;
    (p.id ? this.admin.modifierProvince(p.id, p) : this.admin.creerProvince(p)).subscribe({
      next: () => { this.toast.succes('Province enregistrée'); this.province = { code: '', nom: '' }; this.charger(); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  enregistrerCommune(): void {
    const c = this.commune;
    (c.id ? this.admin.modifierCommune(c.id, c) : this.admin.creerCommune(c)).subscribe({
      next: () => { this.toast.succes('Commune enregistrée'); this.commune = { provinceId: c.provinceId, code: '', nom: '', actif: true }; this.charger(); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  enregistrerZone(): void {
    const z = this.zone;
    if (!z.communeId || !z.nom.trim()) return;
    const corps = { communeId: z.communeId, code: z.code?.trim() || null, nom: z.nom.trim(), actif: z.actif };
    (z.id ? this.admin.modifierZone(z.id, corps) : this.admin.creerZone(corps)).subscribe({
      next: () => {
        this.toast.succes(z.id ? 'Zone modifiée' : 'Zone ajoutée');
        this.zone = { communeId: z.communeId, code: '', nom: '', actif: true };
        this.chargerZones();
      },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  modifierZone(z: Zone): void {
    this.zone = { id: z.id, communeId: z.communeId, code: z.code ?? '', nom: z.nom, actif: z.actif };
  }

  nouvelleZone(): void {
    this.zone = { communeId: this.zone.communeId, code: '', nom: '', actif: true };
  }

  async supprimerZone(z: Zone): Promise<void> {
    if (!await this.dialogue.confirmer('Supprimer la zone', `Supprimer la zone « ${z.nom} » (${z.communeNom}) ? Les titres déjà saisis gardent leur zone.`, 'Supprimer', true)) return;
    this.admin.supprimerZone(z.id).subscribe({
      next: () => { this.toast.succes('Zone supprimée'); if (this.zone.id === z.id) this.nouvelleZone(); this.chargerZones(); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }
}
