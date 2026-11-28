import { Pipe, PipeTransform } from '@angular/core';
import { dateEnLettres, superficieEnChiffres, superficieEnLettres } from '../../core/utils/lettres';

/** {{ '2025-06-27' | lettres }} -> « vingt-sept juin deux mille vingt-cinq » ; {{ 368.5 | lettres:'superficie' }} */
@Pipe({ name: 'lettres', standalone: true })
export class LettresPipe implements PipeTransform {
  transform(v: string | number | null | undefined, type: 'date' | 'superficie' | 'chiffres' = 'date'): string {
    if (v === null || v === undefined || v === '') return '';
    if (type === 'superficie') return superficieEnLettres(Number(v));
    if (type === 'chiffres') return superficieEnChiffres(Number(v));
    return dateEnLettres(String(v));
  }
}
