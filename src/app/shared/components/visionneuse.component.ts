import { Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Observable, concatMap, from, last, map, of, tap, toArray } from 'rxjs';
import { DocumentScanne, EtatTitreRemplace, NatureTitre } from '../../core/models/api.models';
import { TitreService } from '../../core/services/titre.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { tailleLisible, telecharger } from '../../core/utils/fichiers';
import { iconeTypeDocument, libelleTypeDocument, piecesAttendues, prochainType } from '../../core/utils/pieces';
import { DialogueService } from './dialogue.service';
import { TypesDocumentService } from '../../core/services/types-document.service';

/** Document choisi mais pas encore envoyé (titre pas encore enregistré). */
interface DocumentEnAttente {
  cle: number;
  fichier: File;
  typeDocument: string;
  url: string;                 // aperçu local (objet URL)
  apercu: 'image' | 'pdf' | 'aucun';
}

/** Élément affiché dans la liste : document enregistré ou en attente. */
interface Element {
  cle: string;
  typeDocument: string;
  nom: string;
  pages: number | null;
  taille: number;
  date: string | null;
  par: string | null;
  lien: string | null;
  enregistre?: DocumentScanne;
  attente?: DocumentEnAttente;
}

const FORMATS = /\.(pdf|tiff?|jpe?g|png)$/i;

/**
 * Dossier numérique d'un titre : pièces attendues (selon que le requérant a déjà un titre ou non),
 * documents rangés par pièce, et visionneuse (pages, zoom, rotation, plein écran, téléchargement).
 * Les fichiers sont stockés sur le serveur dans documents-scannes/<n° de dossier>/ ; la base garde le lien.
 * Avant le premier enregistrement du titre, les documents choisis restent « en attente » et sont envoyés
 * avec le titre (méthode envoyerEnAttente).
 */
@Component({
  selector: 'app-visionneuse',
  standalone: true,
  imports: [FormsModule, DatePipe],
  template: `
    <div class="dossier" [class.large]="disposition === 'large'">
      <aside class="panneau">
        <!-- Pièces attendues -->
        <div class="bloc">
          <div class="bloc-titre"><i class="bi bi-list-check"></i> Pièces du dossier</div>
          <div class="doux petit">{{ nature === 'REMPLACEMENT' ? 'Le requérant a déjà un titre' : 'Première délivrance' }}</div>
          <ul class="pieces">
            @for (p of pieces(); track p.libelle) {
              <li [class.ok]="fournie(p.types)" [class.manque]="!fournie(p.types) && p.obligatoire" [class.alerte]="!fournie(p.types) && p.obligatoire && signalerManquantes">
                <i class="bi" [class.bi-check-circle-fill]="fournie(p.types)" [class.bi-x-circle-fill]="!fournie(p.types) && p.obligatoire"
                   [class.bi-circle]="!fournie(p.types) && !p.obligatoire"></i>
                <span>{{ p.libelle }}</span>
                <em>{{ fournie(p.types) ? 'Fourni' : (p.obligatoire ? 'Obligatoire' : 'Recommandé') }}</em>
              </li>
            }
          </ul>
        </div>

        <!-- Ajout -->
        @if (peutTeleverser) {
          <div class="bloc ajout" [class.survol]="survol()" (dragover)="$event.preventDefault(); survol.set(true)"
               (dragleave)="survol.set(false)" (drop)="deposer($event)">
            <label class="etiquette">Type du document à ajouter</label>
            <select [(ngModel)]="typeAjout">
              @for (t of types(); track t.code) { <option [value]="t.code">{{ t.libelle }}</option> }
            </select>
            <label class="btn primaire bloc-btn" [class.desactive]="envoi()">
              <i class="bi bi-folder2-open"></i> Choisir le(s) fichier(s)
              <input #champ type="file" hidden multiple accept=".pdf,.tif,.tiff,.jpg,.jpeg,.png" (change)="choisirFichiers($event)" />
            </label>
            <div class="doux petit centre">ou glissez-déposez ici · PDF, TIFF, JPEG, PNG</div>
          </div>
        }

        <!-- Documents rangés par pièce -->
        <div class="bloc liste">
          <div class="bloc-titre"><i class="bi bi-folder2"></i> Documents ({{ elements().length }})</div>
          @if (elements().length === 0) {
            <div class="vide-liste">Aucun document scanné.</div>
          }
          @for (g of groupes(); track g.type) {
            <div class="groupe">
              <div class="groupe-titre"><i class="bi" [class]="icone(g.type)"></i> {{ libelle(g.type) }} <span class="compte">{{ g.elements.length }}</span></div>
              @for (e of g.elements; track e.cle) {
                <button type="button" class="doc" [class.actif]="courant()?.cle === e.cle" (click)="choisir(e)">
                  <i class="bi" [class.bi-file-earmark-pdf]="estPdf(e.nom)" [class.bi-file-earmark-image]="!estPdf(e.nom)"></i>
                  <span class="doc-texte">
                    <span class="doc-nom" [title]="e.nom">{{ e.nom }}</span>
                    <span class="doc-meta">
                      @if (e.attente) { <span class="badge-attente">En attente d'enregistrement</span> }
                      @else { {{ e.pages }} page{{ (e.pages ?? 0) > 1 ? 's' : '' }} · {{ taille(e.taille) }} · {{ e.date | date: 'dd/MM/yyyy' }} }
                    </span>
                  </span>
                </button>
              }
            </div>
          }
        </div>
      </aside>

      <!-- Visionneuse -->
      <section class="lecteur" #lecteur>
        @if (courant(); as e) {
          <div class="outils">
            <div class="titre-doc"><b>{{ libelle(e.typeDocument) }}</b><span class="doux">{{ e.nom }}</span></div>
            <div class="commandes">
              @if (e.enregistre) {
                <button class="btn petit" [disabled]="page() <= 1" (click)="allerPage(page() - 1)" title="Page précédente"><i class="bi bi-chevron-left"></i></button>
                <span class="num">{{ page() }} / {{ e.pages }}</span>
                <button class="btn petit" [disabled]="page() >= (e.pages ?? 1)" (click)="allerPage(page() + 1)" title="Page suivante"><i class="bi bi-chevron-right"></i></button>
                <span class="sep"></span>
              }
              <button class="btn petit" (click)="zoomer(-20)" [disabled]="zoom() <= 30" title="Réduire"><i class="bi bi-zoom-out"></i></button>
              <button class="btn petit lien-zoom" (click)="zoom.set(100)" title="Ajuster à la largeur">{{ zoom() }} %</button>
              <button class="btn petit" (click)="zoomer(20)" [disabled]="zoom() >= 400" title="Agrandir"><i class="bi bi-zoom-in"></i></button>
              <button class="btn petit" (click)="rotation.set((rotation() + 90) % 360)" title="Pivoter"><i class="bi bi-arrow-clockwise"></i></button>
              <button class="btn petit" (click)="pleinEcran()" title="Plein écran"><i class="bi bi-arrows-fullscreen"></i></button>
              @if (e.enregistre) {
                <button class="btn petit" (click)="telechargerDoc(e.enregistre)" title="Télécharger l'original"><i class="bi bi-download"></i></button>
              }
              @if (e.attente) {
                <button class="btn petit" (click)="retirerAttente(e.attente)" title="Retirer"><i class="bi bi-x-lg"></i></button>
              } @else if (peutSupprimer && e.enregistre) {
                <button class="btn petit" (click)="supprimer(e.enregistre)" title="Supprimer (corbeille)"><i class="bi bi-trash"></i></button>
              }
            </div>
          </div>
          <div class="zone">
            @if (chargement()) { <div class="chargement"><div class="spinner"></div></div> }
            @if (e.attente?.apercu === 'pdf' && pdfUrl()) {
              <iframe [src]="pdfUrl()" title="Aperçu du PDF"></iframe>
            } @else if (image()) {
              <img [src]="image()" alt="Document scanné" [style.width.%]="zoom()" [style.transform]="'rotate(' + rotation() + 'deg)'" />
            } @else if (e.attente?.apercu === 'aucun') {
              <div class="sans-apercu"><i class="bi bi-file-earmark-image"></i>Aperçu disponible après l'enregistrement<br><small>(les TIFF sont convertis par le serveur)</small></div>
            }
          </div>
          <div class="infos">
            @if (e.enregistre; as d) {
              <span><i class="bi bi-person"></i> {{ d.creePar }}</span>
              <span><i class="bi bi-clock"></i> {{ d.creeLe | date: 'dd/MM/yyyy HH:mm' }}</span>
              <span><i class="bi bi-hdd"></i> {{ taille(d.taille) }}</span>
              <span class="lien" [title]="d.lien"><i class="bi bi-link-45deg"></i> {{ d.lien }}</span>
              <span title="Empreinte SHA-256 (intégrité du fichier)"><i class="bi bi-shield-check"></i> {{ d.checksumSha256.substring(0, 12) }}…</span>
            } @else {
              <span><i class="bi bi-hourglass-split"></i> Sera enregistré avec le titre ({{ taille(e.taille) }})</span>
            }
          </div>
        } @else {
          <div class="vide-lecteur">
            <i class="bi bi-file-earmark-richtext"></i>
            <b>Aucun document affiché</b>
            <span>Choisissez le type de pièce puis ajoutez le scan. Il s'affichera ici.</span>
          </div>
        }
      </section>
    </div>`,
  styles: [`
    :host { display:block; height:100%; }
    .dossier { display:flex; flex-direction:column; gap:.6rem; height:100%; }
    .dossier.large { display:grid; grid-template-columns: 320px 1fr; align-items:stretch; }
    .panneau { display:flex; flex-direction:column; gap:.6rem; min-width:0; }
    .bloc { border:1px solid var(--bord); border-radius:10px; padding:.6rem .7rem; background:#fff; }
    .bloc-titre { font-weight:600; font-size:.85rem; display:flex; gap:.4rem; align-items:center; margin-bottom:.25rem; }
    .petit { font-size:.75rem; } .centre { text-align:center; }
    .pieces { list-style:none; margin:.4rem 0 0; padding:0; display:flex; flex-direction:column; gap:.25rem; }
    .pieces li { display:grid; grid-template-columns: 18px 1fr auto; gap:.4rem; align-items:center; font-size:.8rem; padding:.3rem .45rem; border-radius:6px; background:#f8fafc; }
    .pieces li em { font-style:normal; font-size:.7rem; color:var(--texte-doux, #64748b); }
    .pieces li.ok { background:#ecfdf3; } .pieces li.ok i, .pieces li.ok em { color:#15803d; }
    .pieces li.manque i { color:#b45309; }
    .pieces li.alerte { background:#fff5f5; outline:1px solid var(--danger); } .pieces li.alerte i, .pieces li.alerte em { color:var(--danger); }
    .ajout { display:flex; flex-direction:column; gap:.4rem; border-style:dashed; background:#f8fafc; transition: background .15s; }
    .ajout.survol { background:#eef4ff; border-color: var(--primaire, #1e3a5f); }
    .etiquette { font-size:.75rem; font-weight:600; }
    .bloc-btn { justify-content:center; cursor:pointer; } .desactive { opacity:.6; pointer-events:none; }
    .liste { flex:1; overflow:auto; max-height: 340px; }
    .large .liste { max-height:none; }
    .vide-liste { font-size:.8rem; color:#94a3b8; padding:.4rem 0; }
    .groupe { margin-top:.45rem; }
    .groupe-titre { font-size:.72rem; font-weight:700; text-transform:uppercase; letter-spacing:.03em; color:#475569; display:flex; gap:.35rem; align-items:center; margin-bottom:.2rem; }
    .compte { background:#e2e8f0; border-radius:10px; padding:0 .4rem; font-size:.68rem; }
    .doc { display:flex; gap:.5rem; align-items:center; width:100%; text-align:left; border:1px solid transparent; background:none; padding:.35rem .45rem; border-radius:8px; cursor:pointer; }
    .doc:hover { background:#f1f5f9; } .doc.actif { background:#eef4ff; border-color:#bfd3f2; }
    .doc > i { font-size:1.25rem; color:#b91c1c; } .doc .bi-file-earmark-image { color:#1d4ed8; }
    .doc-texte { display:flex; flex-direction:column; min-width:0; }
    .doc-nom { font-size:.8rem; font-weight:500; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
    .doc-meta { font-size:.7rem; color:#64748b; }
    .badge-attente { color:#b45309; font-weight:600; }
    .lecteur { display:flex; flex-direction:column; gap:.4rem; min-width:0; min-height:480px; background:#fff; }
    .lecteur:fullscreen { padding:.6rem; } .lecteur:fullscreen .zone { min-height:0; }
    .outils { display:flex; flex-wrap:wrap; justify-content:space-between; gap:.4rem; align-items:center; }
    .titre-doc { display:flex; flex-direction:column; min-width:0; font-size:.82rem; }
    .titre-doc span { font-size:.72rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:280px; }
    .commandes { display:flex; gap:.25rem; align-items:center; flex-wrap:wrap; }
    .num { font-size:.78rem; min-width:3.2rem; text-align:center; } .sep { width:1px; height:20px; background:var(--bord); margin:0 .2rem; }
    .lien-zoom { min-width:3.6rem; font-size:.75rem; }
    .zone { flex:1; overflow:auto; background:#525659; border-radius:8px; min-height:440px; text-align:center; padding:.6rem; position:relative; }
    .zone img { box-shadow:0 2px 12px rgba(0,0,0,.45); background:#fff; transition:transform .2s; transform-origin:center top; }
    .zone iframe { width:100%; height:100%; min-height:420px; border:0; background:#fff; border-radius:4px; }
    .chargement { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; }
    .sans-apercu { color:#e2e8f0; padding-top:4rem; display:flex; flex-direction:column; gap:.4rem; align-items:center; } .sans-apercu i { font-size:2.5rem; }
    .infos { display:flex; flex-wrap:wrap; gap:.3rem .9rem; font-size:.72rem; color:#64748b; }
    .infos .lien { font-family: ui-monospace, monospace; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .vide-lecteur { flex:1; display:flex; flex-direction:column; gap:.35rem; align-items:center; justify-content:center; text-align:center;
      border:1px dashed var(--bord); border-radius:10px; background:#f8fafc; color:#64748b; padding:2rem; min-height:440px; }
    .vide-lecteur i { font-size:2.6rem; color:#94a3b8; }
    @media (max-width: 1100px) { .dossier.large { grid-template-columns: 1fr; } }
  `]
})
export class VisionneuseComponent implements OnChanges, OnDestroy {
  @Input() titreId: number | null = null;
  @Input() peutTeleverser = false;
  @Input() peutSupprimer = false;
  /** Situation du requérant : détermine les pièces attendues. */
  @Input() nature: NatureTitre | null = 'PREMIERE_DELIVRANCE';
  @Input() etatAncien: EtatTitreRemplace | null = null;
  /** 'compacte' (à côté du formulaire) ou 'large' (fiche du titre : liste à gauche, document à droite) */
  @Input() disposition: 'compacte' | 'large' = 'compacte';
  /** Met en rouge les pièces obligatoires manquantes (après une tentative d'enregistrement). */
  @Input() signalerManquantes = false;
  @Output() documentsCharges = new EventEmitter<DocumentScanne[]>();
  /** Types de pièces présentes (enregistrées + en attente), pour le contrôle du formulaire. */
  @Output() typesPresents = new EventEmitter<Set<string>>();

  @ViewChild('lecteur') lecteur?: ElementRef<HTMLElement>;

  private titres = inject(TitreService);
  private toast = inject(ToastService);
  private dialogue = inject(DialogueService);
  private sanitizer = inject(DomSanitizer);

  private typesDocument = inject(TypesDocumentService);
  /** Types proposés à l'ajout (table type_document ; le duplicata est ajouté par l'impression). */
  types = this.typesDocument.pourAjout;
  typeAjout = 'PV_BORNAGE';
  documents = signal<DocumentScanne[]>([]);
  attente = signal<DocumentEnAttente[]>([]);
  courant = signal<Element | null>(null);
  page = signal(1);
  zoom = signal(100);
  rotation = signal(0);
  image = signal<string | null>(null);
  pdfUrl = signal<SafeResourceUrl | null>(null);
  chargement = signal(false);
  envoi = signal(false);
  survol = signal(false);
  private natureSig = signal<NatureTitre | null>('PREMIERE_DELIVRANCE');
  private etatSig = signal<EtatTitreRemplace | null>(null);
  private compteur = 0;

  pieces = computed(() => piecesAttendues(this.natureSig(), this.etatSig()));
  presents = computed(() => new Set([...this.documents().map(d => d.typeDocument), ...this.attente().map(a => a.typeDocument)]));

  elements = computed<Element[]>(() => [
    ...this.documents().map(d => ({
      cle: 'd' + d.id, typeDocument: d.typeDocument, nom: d.nomOriginal, pages: d.pages, taille: d.taille,
      date: d.creeLe, par: d.creePar, lien: d.lien, enregistre: d
    })),
    ...this.attente().map(a => ({
      cle: 'a' + a.cle, typeDocument: a.typeDocument, nom: a.fichier.name, pages: null, taille: a.fichier.size,
      date: null, par: null, lien: null, attente: a
    }))
  ]);

  /** Documents rangés dans l'ordre des types de pièces. */
  groupes = computed(() => {
    const codes = this.typesDocument.types().map(t => t.code);
    const autres = [...new Set(this.elements().map(e => e.typeDocument))].filter(c => !codes.includes(c));
    return [...codes, ...autres]
      .map(c => ({ type: c, elements: this.elements().filter(e => e.typeDocument === c) }))
      .filter(g => g.elements.length > 0);
  });

  ngOnChanges(ch: SimpleChanges): void {
    this.natureSig.set(this.nature);
    this.etatSig.set(this.etatAncien);
    if (ch['nature'] || ch['etatAncien']) this.proposerType();
    if (ch['titreId'] && this.titreId) this.charger();
  }

  ngOnDestroy(): void {
    this.liberer();
    this.attente().forEach(a => URL.revokeObjectURL(a.url));
  }

  fournie(types: string[]): boolean {
    return types.some(t => this.presents().has(t));
  }

  charger(selection?: number): void {
    if (!this.titreId) return;
    this.titres.documents(this.titreId).subscribe(docs => {
      this.documents.set(docs);
      this.documentsCharges.emit(docs);
      this.signalerTypes();
      this.proposerType();
      const cible = docs.find(d => d.id === selection) ?? (this.courant() ? null : docs[0]) ?? null;
      const el = cible ? this.elements().find(e => e.enregistre?.id === cible.id) : null;
      if (el) this.choisir(el);
      else if (!this.courant() || this.courant()?.enregistre) {
        const premier = this.elements()[0];
        if (premier) this.choisir(premier); else { this.courant.set(null); this.liberer(); }
      }
    });
  }

  choisir(e: Element): void {
    this.courant.set(e);
    this.rotation.set(0);
    this.zoom.set(100);
    this.liberer();
    if (e.enregistre) {
      this.allerPage(1);
    } else if (e.attente) {
      if (e.attente.apercu === 'image') this.image.set(e.attente.url);
      if (e.attente.apercu === 'pdf') this.pdfUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(e.attente.url));
    }
  }

  allerPage(n: number): void {
    const d = this.courant()?.enregistre;
    if (!d) return;
    this.page.set(n);
    this.chargement.set(true);
    this.titres.pageDocument(d.id, n).subscribe({
      next: blob => { this.liberer(); this.image.set(URL.createObjectURL(blob)); this.chargement.set(false); },
      error: async e => { this.chargement.set(false); this.toast.erreur(await messageErreur(e)); }
    });
  }

  zoomer(delta: number): void {
    this.zoom.set(Math.min(400, Math.max(30, this.zoom() + delta)));
  }

  pleinEcran(): void {
    const el = this.lecteur?.nativeElement;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.();
  }

  choisirFichiers(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const fichiers = Array.from(input.files ?? []);
    input.value = '';
    this.ajouter(fichiers);
  }

  deposer(ev: DragEvent): void {
    ev.preventDefault();
    this.survol.set(false);
    if (!this.peutTeleverser) return;
    this.ajouter(Array.from(ev.dataTransfer?.files ?? []));
  }

  private ajouter(fichiers: File[]): void {
    const valides = fichiers.filter(f => FORMATS.test(f.name));
    if (valides.length < fichiers.length) this.toast.erreur('Format non accepté. Formats autorisés : PDF, TIFF, JPEG, PNG');
    const tropGros = valides.filter(f => f.size > 50 * 1024 * 1024);
    if (tropGros.length) { this.toast.erreur('Fichier trop volumineux (50 Mo maximum) : ' + tropGros.map(f => f.name).join(', ')); }
    const liste = valides.filter(f => f.size <= 50 * 1024 * 1024);
    if (!liste.length) return;
    const type = this.typeAjout;

    if (!this.titreId) {
      // Titre pas encore enregistré : les documents partiront avec le titre
      const nouveaux = liste.map(f => ({
        cle: ++this.compteur, fichier: f, typeDocument: type, url: URL.createObjectURL(f),
        apercu: (/\.pdf$/i.test(f.name) ? 'pdf' : /\.(jpe?g|png)$/i.test(f.name) ? 'image' : 'aucun') as DocumentEnAttente['apercu']
      }));
      this.attente.set([...this.attente(), ...nouveaux]);
      this.signalerTypes();
      this.proposerType();
      const el = this.elements().find(e => e.attente?.cle === nouveaux[0].cle);
      if (el) this.choisir(el);
      return;
    }
    this.envoi.set(true);
    let dernier: number | undefined;
    from(liste).pipe(concatMap(f => this.titres.televerser(this.titreId!, type, f).pipe(tap(d => dernier = d.id))), toArray()).subscribe({
      next: docs => {
        this.envoi.set(false);
        this.toast.succes(docs.length > 1 ? `${docs.length} documents ajoutés` : 'Document ajouté');
        this.courant.set(null);
        this.charger(dernier);
      },
      error: async e => { this.envoi.set(false); this.toast.erreur(await messageErreur(e)); this.charger(); }
    });
  }

  retirerAttente(a: DocumentEnAttente): void {
    URL.revokeObjectURL(a.url);
    this.attente.set(this.attente().filter(x => x.cle !== a.cle));
    this.signalerTypes();
    this.liberer();
    const premier = this.elements()[0];
    if (premier) this.choisir(premier); else this.courant.set(null);
  }

  /** Envoie les documents en attente une fois le titre créé. Renvoie le nombre de documents envoyés. */
  envoyerEnAttente(titreId: number): Observable<number> {
    const liste = this.attente();
    if (!liste.length) return of(0);
    return from(liste).pipe(
      concatMap(a => this.titres.televerser(titreId, a.typeDocument, a.fichier).pipe(tap(() => {
        URL.revokeObjectURL(a.url);
        this.attente.set(this.attente().filter(x => x.cle !== a.cle));
      }))),
      toArray(), last(), map(r => r.length));
  }

  aDesDocumentsEnAttente(): boolean {
    return this.attente().length > 0;
  }

  /** Libellés des pièces obligatoires manquantes. */
  piecesManquantes(): string[] {
    return this.pieces().filter(p => p.obligatoire && !this.fournie(p.types)).map(p => p.libelle);
  }

  telechargerDoc(d: DocumentScanne): void {
    this.titres.telechargerDocument(d.id).subscribe(r => telecharger(r, d.nomOriginal));
  }

  async supprimer(d: DocumentScanne): Promise<void> {
    const motif = await this.dialogue.motif('Supprimer le document', `« ${d.nomOriginal} » sera envoyé à la corbeille.`, 'Supprimer');
    if (!motif) return;
    this.titres.supprimerDocument(d.id, motif).subscribe({
      next: () => { this.toast.succes('Document envoyé à la corbeille'); this.courant.set(null); this.charger(); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  libelle(code: string): string { return libelleTypeDocument(code); }
  icone(code: string): string { return 'bi ' + iconeTypeDocument(code); }
  estPdf(nom: string): boolean { return /\.pdf$/i.test(nom); }
  taille(o: number): string { return tailleLisible(o); }

  private proposerType(): void {
    this.typeAjout = prochainType(this.pieces(), this.presents());
  }

  private signalerTypes(): void {
    this.typesPresents.emit(this.presents());
  }

  private liberer(): void {
    const url = this.image();
    // les aperçus locaux (en attente) sont libérés à leur retrait
    if (url && !this.attente().some(a => a.url === url)) URL.revokeObjectURL(url);
    this.image.set(null);
    this.pdfUrl.set(null);
  }
}
