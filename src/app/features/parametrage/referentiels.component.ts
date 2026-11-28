import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Commune, Province } from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';

@Component({
  selector: 'app-referentiels',
  standalone: true,
  imports: [FormsModule, PageEnteteComponent],
  template: `
    <app-page-entete titre="Provinces et communes" icone="geo-alt" sousTitre="Référentiel administratif utilisé dans l'indexation" />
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
          <thead><tr><th>Code</th><th>Commune</th><th>Province</th><th>État</th><th></th></tr></thead>
          <tbody>@for (c of communes(); track c.id) {
            <tr><td class="mono">{{ c.code }}</td><td>{{ c.nom }}</td><td>{{ c.provinceNom }}</td>
              <td>@if (c.actif) { <span class="badge succes">Active</span> } @else { <span class="badge">Inactive</span> }</td>
              <td><button class="btn petit" (click)="commune = { id: c.id, provinceId: c.provinceId, code: c.code, nom: c.nom, actif: c.actif }"><i class="bi bi-pencil"></i></button></td></tr>
          }</tbody>
        </table>
      </div>
    </div>`
})
export class ReferentielsComponent implements OnInit {
  private admin = inject(AdminService);
  private toast = inject(ToastService);
  provinces = signal<Province[]>([]);
  communes = signal<Commune[]>([]);
  province: { id?: number; code: string; nom: string } = { code: '', nom: '' };
  commune: { id?: number; provinceId: number | null; code: string; nom: string; actif: boolean } = { provinceId: null, code: '', nom: '', actif: true };

  ngOnInit(): void { this.charger(); }

  charger(): void {
    this.admin.provinces().subscribe(p => this.provinces.set(p));
    this.admin.communes(false).subscribe(c => this.communes.set(c));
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
}
