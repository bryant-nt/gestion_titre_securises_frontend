import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  standalone: true,
  template: `
    @if (total > 0) {
      <div class="pagination">
        <span class="doux">{{ debut }}–{{ fin }} sur {{ total }}</span>
        <div class="ligne">
          <select [value]="taille" (change)="changerTaille($any($event.target).value)">
            @for (t of [10, 20, 50, 100]; track t) { <option [value]="t">{{ t }} / page</option> }
          </select>
          <button class="btn petit" [disabled]="page === 0" (click)="aller(0)"><i class="bi bi-chevron-double-left"></i></button>
          <button class="btn petit" [disabled]="page === 0" (click)="aller(page - 1)"><i class="bi bi-chevron-left"></i></button>
          <span class="gras">{{ page + 1 }} / {{ pages || 1 }}</span>
          <button class="btn petit" [disabled]="page >= pages - 1" (click)="aller(page + 1)"><i class="bi bi-chevron-right"></i></button>
          <button class="btn petit" [disabled]="page >= pages - 1" (click)="aller(pages - 1)"><i class="bi bi-chevron-double-right"></i></button>
        </div>
      </div>
    }`,
  styles: [`.pagination { display:flex; justify-content:space-between; align-items:center; padding:.75rem 0 0; flex-wrap:wrap; gap:.5rem; }
            select { width:auto; padding:.3rem .5rem; }`]
})
export class PaginationComponent {
  @Input() page = 0;
  @Input() taille = 20;
  @Input() total = 0;
  @Input() pages = 0;
  @Output() pageChange = new EventEmitter<number>();
  @Output() tailleChange = new EventEmitter<number>();

  get debut() { return this.page * this.taille + 1; }
  get fin() { return Math.min((this.page + 1) * this.taille, this.total); }
  aller(p: number) { this.pageChange.emit(p); }
  changerTaille(v: string) { this.tailleChange.emit(+v); }
}
