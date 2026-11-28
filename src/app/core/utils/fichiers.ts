import { HttpResponse } from '@angular/common/http';

/** Télécharge un blob reçu de l'API en respectant le nom envoyé par le serveur. */
export function telecharger(reponse: HttpResponse<Blob>, nomParDefaut: string): void {
  const dispo = reponse.headers.get('Content-Disposition') ?? '';
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(dispo);
  const nom = m ? decodeURIComponent(m[1]) : nomParDefaut;
  const url = URL.createObjectURL(reponse.body as Blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function tailleLisible(octets: number): string {
  if (octets < 1024) return octets + ' o';
  if (octets < 1024 * 1024) return (octets / 1024).toFixed(1) + ' Ko';
  return (octets / 1024 / 1024).toFixed(1) + ' Mo';
}
