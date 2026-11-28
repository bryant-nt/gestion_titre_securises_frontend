import { Pipe, PipeTransform } from '@angular/core';
import { LIBELLES_ACTIONS } from '../../core/models/api.models';

@Pipe({ name: 'actionLibelle', standalone: true })
export class ActionLibellePipe implements PipeTransform {
  transform(v: string): string {
    return LIBELLES_ACTIONS[v] ?? v;
  }
}
