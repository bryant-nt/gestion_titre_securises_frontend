import { HttpErrorResponse } from '@angular/common/http';

/** Message lisible à partir d'une erreur HTTP (y compris les réponses Blob). */
export async function messageErreur(err: unknown): Promise<string> {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) return 'Serveur injoignable. Vérifiez que le backend est démarré.';
    let corps: unknown = err.error;
    if (corps instanceof Blob) {
      try { corps = JSON.parse(await corps.text()); } catch { corps = null; }
    }
    if (corps && typeof corps === 'object' && 'message' in corps) return String((corps as { message: string }).message);
    return `Erreur ${err.status}`;
  }
  return 'Erreur inattendue';
}
