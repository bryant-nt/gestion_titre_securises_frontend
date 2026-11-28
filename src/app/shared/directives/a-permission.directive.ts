import { Directive, Input, TemplateRef, ViewContainerRef, effect, inject, signal } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';

/** Affiche l'élément seulement si l'utilisateur a l'une des permissions : *appPermission="'TITRE_CREATE'" */
@Directive({ selector: '[appPermission]', standalone: true })
export class APermissionDirective {
  private tpl = inject(TemplateRef<unknown>);
  private vcr = inject(ViewContainerRef);
  private auth = inject(AuthService);
  private codes = signal<string[]>([]);
  private affiche = false;

  @Input() set appPermission(v: string | string[]) {
    this.codes.set(Array.isArray(v) ? v : [v]);
  }

  constructor() {
    effect(() => {
      this.auth.profil();
      const ok = this.auth.aPermission(...this.codes());
      if (ok && !this.affiche) { this.vcr.createEmbeddedView(this.tpl); this.affiche = true; }
      else if (!ok && this.affiche) { this.vcr.clear(); this.affiche = false; }
    });
  }
}
