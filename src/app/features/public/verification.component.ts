import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Verification } from '../../core/models/api.models';
import { PublicService } from '../../core/services/public.service';

/** Page publique ouverte par le QR code imprimé sur le titre. */
@Component({
  selector: 'app-verification',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink],
  template: `
    <div class="page">
      <div class="carte boite">
        <div class="entete"><img class="armoiries" src="logos/armoiries.png" alt="Armoiries du Burundi" />
          <div><h1>Vérification d'un titre foncier</h1><p class="doux">République du Burundi – Direction des Titres Fonciers et du Cadastre National</p></div>
          <img class="dtfcn" src="logos/dtfcn.png" alt="DTFCN" /></div>
        <form class="ligne" (ngSubmit)="verifier()">
          <input name="code" [(ngModel)]="code" placeholder="Code de vérification (ex. K7QM-2XRA-94TD-PF3W)" class="mono" />
          <button class="btn primaire" [disabled]="!code.trim()">Vérifier</button>
        </form>
        @if (resultat(); as r) {
          <div class="resultat" [class.ok]="r.authentique" [class.ko]="!r.authentique">
            <i class="bi" [class.bi-patch-check-fill]="r.authentique" [class.bi-x-octagon-fill]="!r.authentique"></i>
            <strong>{{ r.message }}</strong>
          </div>
          @if (r.numeroSerie) {
            <dl class="definitions">
              <dt>N° de série</dt><dd class="mono">{{ r.numeroSerie }}</dd>
              @if (r.exemplaire) { <dt>Exemplaire</dt><dd>{{ r.exemplaire === 'DUPLICATA' ? 'DUPLICATA – conservé aux archives de la Conservation' : 'ORIGINAL – remis au titulaire' }}</dd> }
              @if (r.numeroDossier) {
                <dt>Dossier</dt><dd>{{ r.numeroDossier }}</dd>
                <dt>Livre foncier</dt><dd>Volume {{ r.volume }}, folio {{ r.folio }}</dd>
                <dt>N° cadastral</dt><dd>{{ r.numeroCadastral || '—' }}</dd>
                <dt>Situation</dt><dd>{{ r.localite }}, commune {{ r.commune }}</dd>
                <dt>Titulaire</dt><dd>{{ r.titulaire }}</dd>
                <dt>Superficie</dt><dd>{{ r.superficie }}</dd>
              }
              <dt>Imprimé le</dt><dd>{{ r.imprimeLe | date: 'dd/MM/yyyy à HH:mm' }} ({{ r.typeImpression === 'REIMPRESSION' ? 'réimpression' : 'impression originale' }})</dd>
            </dl>
          }
        }
        <a routerLink="/login" class="retour"><i class="bi bi-arrow-left"></i> Espace agents</a>
      </div>
    </div>`,
  styles: [`.page { min-height:100vh; display:flex; align-items:center; justify-content:center; padding:1rem;
              background:linear-gradient(150deg,#0b2440,#12355b); }
            .boite { width:100%; max-width:620px; display:flex; flex-direction:column; gap:1rem; }
            .entete { display:flex; gap:1rem; align-items:center; h1 { margin:0; } p { margin:0; } > div { flex:1; }
              .armoiries { height:64px; } .dtfcn { height:58px; width:58px; border-radius:50%; } }
            form input { flex:1; }
            .resultat { display:flex; gap:.75rem; align-items:center; padding:1rem; border-radius:10px; font-size:1rem; i { font-size:1.8rem; } }
            .resultat.ok { background:var(--accent-clair); color:#14532d; }
            .resultat.ko { background:var(--danger-clair); color:#7f1d1d; }
            .retour { font-size:.85rem; }`]
})
export class VerificationComponent implements OnInit {
  private service = inject(PublicService);
  private route = inject(ActivatedRoute);
  code = '';
  resultat = signal<Verification | null>(null);

  ngOnInit(): void {
    const c = this.route.snapshot.paramMap.get('code');
    if (c) { this.code = c; this.verifier(); }
  }

  verifier(): void {
    this.service.verifier(this.code.trim()).subscribe({
      next: r => this.resultat.set(r),
      error: () => this.resultat.set({ authentique: false, message: 'Service de vérification indisponible.' } as Verification)
    });
  }
}
