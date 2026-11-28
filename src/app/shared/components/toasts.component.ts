import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toasts',
  standalone: true,
  template: `
    <div class="pile-toasts">
      @for (t of toastService.toasts(); track t.id) {
        <div class="toast" [class]="t.type" (click)="toastService.fermer(t.id)">
          <i class="bi" [class.bi-check-circle-fill]="t.type === 'succes'" [class.bi-x-circle-fill]="t.type === 'erreur'"
             [class.bi-info-circle-fill]="t.type === 'info'" [class.bi-exclamation-triangle-fill]="t.type === 'alerte'"></i>
          <span>{{ t.message }}</span>
        </div>
      }
    </div>`,
  styles: [`
    .pile-toasts { position:fixed; top:1rem; right:1rem; z-index:2000; display:flex; flex-direction:column; gap:.5rem; max-width:420px; }
    .toast { display:flex; gap:.6rem; align-items:flex-start; padding:.8rem 1rem; border-radius:10px; background:#fff;
             box-shadow:var(--ombre-forte); border-left:4px solid; cursor:pointer; animation:glisse .2s ease; font-size:.9rem; }
    .toast.succes { border-color:var(--accent); i { color:var(--accent); } }
    .toast.erreur { border-color:var(--danger); i { color:var(--danger); } }
    .toast.info { border-color:var(--info); i { color:var(--info); } }
    .toast.alerte { border-color:var(--alerte); i { color:var(--alerte); } }
    @keyframes glisse { from { transform:translateX(30px); opacity:0; } to { transform:none; opacity:1; } }
  `]
})
export class ToastsComponent {
  toastService = inject(ToastService);
}
