import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-page-entete',
  standalone: true,
  template: `
    <div class="entete">
      <div class="titres">
        <div class="icone"><i class="bi" [class]="'bi-' + icone"></i></div>
        <div>
          <h1>{{ titre }}</h1>
          @if (sousTitre) { <p>{{ sousTitre }}</p> }
        </div>
      </div>
      <div class="actions"><ng-content /></div>
    </div>`,
  styles: [`
    .entete { display:flex; justify-content:space-between; align-items:center; gap:1rem; margin-bottom:1.25rem; flex-wrap:wrap; }
    .titres { display:flex; gap:.85rem; align-items:center; }
    .icone { width:44px; height:44px; border-radius:12px; background:var(--primaire-clair); color:var(--primaire);
             display:flex; align-items:center; justify-content:center; font-size:1.3rem; }
    h1 { margin:0; } p { margin:.15rem 0 0; color:var(--texte-doux); }
    .actions { display:flex; gap:.5rem; flex-wrap:wrap; }
  `]
})
export class PageEnteteComponent {
  @Input({ required: true }) titre = '';
  @Input() sousTitre = '';
  @Input() icone = 'file-earmark-text';
}
