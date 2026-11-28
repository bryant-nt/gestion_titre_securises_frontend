import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { DocumentScanne, DossierArchive, Exemplaire, Historique, TextesApercu, Titre } from '../../core/models/api.models';
import { ArchiveService } from '../../core/services/archive.service';
import { SelectionDocumentsComponent } from '../archives/selection-documents.component';
import { AuthService } from '../../core/services/auth.service';
import { TitreService } from '../../core/services/titre.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { ApercuPdfComponent } from '../../shared/components/apercu-pdf.component';
import { DialogueService } from '../../shared/components/dialogue.service';
import { StatutBadgeComponent } from '../../shared/components/statut-badge.component';
import { VisionneuseComponent } from '../../shared/components/visionneuse.component';
import { ActionLibellePipe } from '../../shared/pipes/action-libelle.pipe';

type Onglet = 'apercu' | 'documents' | 'historique';

/** Fiche du titre : aperçu, circuit de validation, impression sécurisée, historique. */
@Component({
  selector: 'app-titre-detail',
  standalone: true,
  imports: [RouterLink, DatePipe, DecimalPipe, StatutBadgeComponent, VisionneuseComponent, ApercuPdfComponent, ActionLibellePipe, SelectionDocumentsComponent],
  templateUrl: './titre-detail.component.html',
  styleUrl: './titre-detail.component.scss'
})
export class TitreDetailComponent implements OnInit, OnDestroy {
  private titres = inject(TitreService);
  private archives = inject(ArchiveService);
  /** Dossier d'archive du titre (null s'il n'est pas encore archivé). */
  archive = signal<DossierArchive | null>(null);
  versement = signal(false);
  documentsAVerser = signal<DocumentScanne[]>([]);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);
  private dialogue = inject(DialogueService);
  auth = inject(AuthService);

  titre = signal<Titre | null>(null);
  textes = signal<TextesApercu | null>(null);
  imageCroquis = signal<string | null>(null);
  alertesCroquis = signal<string[]>([]);
  historique = signal<Historique | null>(null);
  onglet = signal<Onglet>('apercu');
  pdf = signal<Blob | null>(null);
  pdfTitre = signal('');
  pdfImprimable = signal(false);
  pdfAvertissement = signal('');
  occupe = signal(false);

  etapes = [
    { code: 'BROUILLON', libelle: 'Indexation', icone: 'pencil' },
    { code: 'SOUMIS', libelle: 'Vérification', icone: 'search' },
    { code: 'VERIFIE', libelle: 'Validation', icone: 'patch-check' },
    { code: 'VALIDE', libelle: 'Prêt à imprimer', icone: 'printer' },
    { code: 'IMPRIME', libelle: 'Imprimé', icone: 'check2-circle' }
  ];

  ngOnInit(): void {
    this.charger();
  }

  charger(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.titres.obtenir(id).subscribe({
      next: t => {
        this.titre.set(t);
        this.titres.textes(id).subscribe(x => this.textes.set(x));
        this.titres.croquis(id).subscribe(c => this.alertesCroquis.set([...c.erreurs, ...c.alertes]));
        this.libererImage();
        if (t.croquisImage) this.titres.imageCroquis(id).subscribe(b => this.imageCroquis.set(URL.createObjectURL(b)));
        if (this.onglet() === 'historique') this.chargerHistorique();
        if (this.auth.aPermission('ARCHIVE_VIEW', 'ARCHIVE_VERSER')) this.archives.parTitre(id).subscribe(a => this.archive.set(a));
      },
      error: async e => { this.toast.erreur(await messageErreur(e)); this.router.navigate(['/titres']); }
    });
  }

  // ---- Archive
  intituleArchive(): string {
    const t = this.titre()!;
    const p = t.proprietaires[0];
    return (p ? `${p.nom} ${p.prenom ?? ''}`.trim() : '') + ' / ' + (t.numeroCadastral || `Vol. ${t.volume} folio ${t.folio}`);
  }

  ouvrirVersement(): void {
    const t = this.titre()!;
    const a = this.archive();
    if (a && this.auth.aPermission('ARCHIVE_VIEW')) {
      this.archives.detail(a.id).subscribe(d => { this.documentsAVerser.set(d.documentsNonArchives); this.versement.set(true); });
    } else {
      this.titres.documents(t.id).subscribe(d => { this.documentsAVerser.set(d); this.versement.set(true); });
    }
  }

  verser(ids: number[]): void {
    this.occupe.set(true);
    this.archives.verser(this.titre()!.id, ids).subscribe({
      next: d => {
        this.occupe.set(false);
        this.versement.set(false);
        this.archive.set(d.dossier);
        this.toast.succes(`Dossier ${d.dossier.cote} : ${ids.length} document(s) versé(s) dans l'archive`);
      },
      error: async e => { this.occupe.set(false); this.toast.erreur(await messageErreur(e)); }
    });
  }

  ngOnDestroy(): void {
    this.libererImage();
  }

  private libererImage(): void {
    const u = this.imageCroquis();
    if (u) URL.revokeObjectURL(u);
    this.imageCroquis.set(null);
  }

  changerOnglet(o: Onglet): void {
    this.onglet.set(o);
    if (o === 'historique') this.chargerHistorique();
  }

  chargerHistorique(): void {
    const t = this.titre();
    if (t) this.titres.historique(t.id).subscribe(h => this.historique.set(h));
  }

  indexEtape(): number {
    const s = this.titre()?.statut;
    if (s === 'REJETE') return 0;
    return this.etapes.findIndex(e => e.code === s);
  }

  // ---- Circuit de validation
  async soumettre(): Promise<void> {
    if (await this.dialogue.confirmer('Soumettre à la vérification', 'Le titre sera transmis aux vérificateurs. Vous ne pourrez plus le modifier tant qu\'il n\'est pas rejeté.', 'Soumettre')) {
      this.action(this.titres.soumettre(this.titre()!.id), 'Titre soumis à la vérification');
    }
  }

  async verifier(): Promise<void> {
    if (await this.dialogue.confirmer('Confirmer la vérification', 'Vous certifiez avoir contrôlé l\'indexation (textes, coordonnées, croquis) par rapport aux documents scannés.', 'Marquer comme vérifié')) {
      this.action(this.titres.verifier(this.titre()!.id), 'Titre vérifié');
    }
  }

  async valider(): Promise<void> {
    if (await this.dialogue.confirmer('Valider le titre', 'Le titre sera prêt pour l\'impression sur papier sécurisé.', 'Valider')) {
      this.action(this.titres.valider(this.titre()!.id), 'Titre validé : prêt à imprimer');
    }
  }

  async rejeter(): Promise<void> {
    const motif = await this.dialogue.motif('Rejeter le titre', 'Le titre sera renvoyé à l\'agent d\'indexation pour correction.', 'Rejeter');
    if (motif) this.action(this.titres.rejeter(this.titre()!.id, motif), 'Titre rejeté');
  }

  async supprimer(): Promise<void> {
    const t = this.titre()!;
    const motif = await this.dialogue.motif('Supprimer le titre', `Le titre ${t.numeroDossier} sera envoyé à la corbeille (restaurable par l'administrateur).`, 'Supprimer');
    if (!motif) return;
    this.titres.supprimer(t.id, motif).subscribe({
      next: () => { this.toast.succes('Titre envoyé à la corbeille'); this.router.navigate(['/titres']); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  private action(appel: Observable<Titre>, message: string): void {
    this.occupe.set(true);
    appel.subscribe({
      next: t => { this.occupe.set(false); this.titre.set(t); this.toast.succes(message); this.charger(); },
      error: async e => { this.occupe.set(false); this.toast.erreur(await messageErreur(e)); }
    });
  }

  // ---- Aperçu et impression (ORIGINAL et DUPLICATA séparés)
  apercu(exemplaire: Exemplaire = 'ORIGINAL'): void {
    const t = this.titre()!;
    this.occupe.set(true);
    this.titres.apercuPdf(t.id, exemplaire).subscribe({
      next: b => {
        this.occupe.set(false);
        this.pdfTitre.set(`Aperçu ${exemplaire === 'ORIGINAL' ? 'de l\'original' : 'du duplicata'} – titre ${t.numeroDossier}`);
        this.pdfImprimable.set(false);
        this.pdfAvertissement.set('Aperçu de contrôle de la mise en page : il ne peut pas être imprimé. Le QR code et le numéro de série sont attribués lors de l\'impression.');
        this.pdf.set(b);
      },
      error: async e => { this.occupe.set(false); this.toast.erreur(await messageErreur(e)); }
    });
  }

  async imprimer(exemplaire: Exemplaire): Promise<void> {
    const t = this.titre()!;
    const original = exemplaire === 'ORIGINAL';
    const reimpression = original ? t.actions.reimpressionAutorisee : t.actions.reimpressionDuplicataAutorisee;
    const papier = original ? 'une feuille A4 de PAPIER SÉCURISÉ' : 'une feuille A4 de PAPIER SIMPLE';
    const ok = await this.dialogue.confirmer(
      (reimpression ? 'Réimpression autorisée – ' : 'Impression – ') + (original ? 'ORIGINAL' : 'DUPLICATA'),
      (original ? 'L\'ORIGINAL est remis au titulaire. ' : 'Le DUPLICATA est conservé aux archives de la Conservation. ')
      + `Placez ${papier} dans l\'imprimante (recto-verso). `
      + (reimpression ? 'Cette réimpression a été approuvée et ne peut être faite qu\'une seule fois. '
                      : 'Cet exemplaire ne s\'imprime qu\'une seule fois. ')
      + 'Un numéro de série et un QR code lui sont attribués.',
      original ? 'Imprimer l\'original' : 'Imprimer le duplicata');
    if (!ok) return;
    this.occupe.set(true);
    this.titres.imprimer(t.id, exemplaire).subscribe({
      next: r => {
        this.occupe.set(false);
        const serie = r.headers.get('X-Numero-Serie') ?? '';
        this.pdfTitre.set(`${original ? 'ORIGINAL' : 'DUPLICATA'} – titre ${t.numeroDossier} – n° de série ${serie}`);
        this.pdfImprimable.set(true);
        this.pdfAvertissement.set(`Impression ${original ? 'de l\'ORIGINAL' : 'du DUPLICATA'} enregistrée (n° de série ${serie}). `
          + `Imprimez maintenant sur ${papier}, en recto-verso, taille réelle (100 %) : ce document ne pourra plus être régénéré sans autorisation.`);
        this.pdf.set(r.body);
        this.charger();
      },
      error: async e => { this.occupe.set(false); this.toast.erreur(await messageErreur(e)); this.charger(); }
    });
  }

  async demanderReimpression(exemplaire: Exemplaire): Promise<void> {
    const nom = exemplaire === 'ORIGINAL' ? 'l\'ORIGINAL' : 'le DUPLICATA';
    const motif = await this.dialogue.motif(`Demande de réimpression – ${exemplaire}`,
      `Expliquez pourquoi ${nom} doit être réimprimé (bourrage papier, erreur d\'impression, exemplaire abîmé...). L\'administrateur devra approuver la demande.`,
      'Envoyer la demande', false);
    if (!motif) return;
    this.titres.demanderReimpression(this.titre()!.id, motif, exemplaire).subscribe({
      next: () => { this.toast.succes('Demande envoyée à l\'administrateur'); this.charger(); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  fermerPdf(): void {
    this.pdf.set(null);
  }
}
