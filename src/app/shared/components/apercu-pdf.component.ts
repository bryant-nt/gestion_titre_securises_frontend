import { Component, ElementRef, EventEmitter, Input, OnDestroy, Output, ViewChild, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

/** Fenêtre d'aperçu / impression d'un PDF (le bouton Imprimer lance l'impression du navigateur). */
@Component({
  selector: 'app-apercu-pdf',
  standalone: true,
  template: `
    <div class="voile">
      <div class="modale tres-large">
        <div class="modale-entete">
          <h2><i class="bi bi-file-earmark-pdf"></i> {{ titre }}</h2>
          <button class="btn icone lien" (click)="fermer.emit()"><i class="bi bi-x-lg"></i></button>
        </div>
        @if (avertissement) { <div class="message alerte bandeau"><i class="bi bi-shield-exclamation"></i><span>{{ avertissement }}</span></div> }
        <div class="modale-corps sans-marge">
          @if (url) { <iframe #cadre [src]="url" title="Aperçu PDF"></iframe> }
        </div>
        <div class="modale-pied">
          <span class="doux espace">{{ pied }}</span>
          <button class="btn" (click)="fermer.emit()">Fermer</button>
          @if (imprimable) {
            <button class="btn primaire" (click)="imprimer()"><i class="bi bi-printer"></i> Imprimer</button>
          }
        </div>
      </div>
    </div>`,
  styles: [`.sans-marge { padding:0 !important; background:#525659; } iframe { width:100%; height:100%; border:0; display:block; }
            .bandeau { margin:.6rem 1.25rem 0; } .espace { flex:1; }`]
})
export class ApercuPdfComponent implements OnDestroy {
  private sanitizer = inject(DomSanitizer);
  private brut: string | null = null;
  url: SafeResourceUrl | null = null;
  @ViewChild('cadre') cadre?: ElementRef<HTMLIFrameElement>;

  @Input() titre = 'Aperçu';
  @Input() avertissement = '';
  @Input() pied = '';
  @Input() imprimable = false;
  @Input() set pdf(blob: Blob | null) {
    if (this.brut) URL.revokeObjectURL(this.brut);
    this.brut = blob ? URL.createObjectURL(new Blob([blob], { type: 'application/pdf' })) : null;
    this.url = this.brut ? this.sanitizer.bypassSecurityTrustResourceUrl(this.brut) : null;
  }
  @Output() fermer = new EventEmitter<void>();

  imprimer(): void {
    try {
      const fenetre = this.cadre?.nativeElement.contentWindow;
      fenetre?.focus();
      fenetre?.print();
    } catch {
      if (this.brut) window.open(this.brut, '_blank');
    }
  }

  ngOnDestroy(): void {
    if (this.brut) URL.revokeObjectURL(this.brut);
  }
}
