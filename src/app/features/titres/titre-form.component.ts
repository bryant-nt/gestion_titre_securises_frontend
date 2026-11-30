import { DecimalPipe } from '@angular/common';
import { Component, OnDestroy, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, Subject, catchError, debounceTime, merge, of, switchMap } from 'rxjs';
import {
  Borne, Commune, Construction, CroquisApercu, ModeleTexte, Proprietaire, Titre, TitreRequest, Zone
} from '../../core/models/api.models';
import { AdminService } from '../../core/services/admin.service';
import { AuthService } from '../../core/services/auth.service';
import { TitreService } from '../../core/services/titre.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { anneeApresDeuxMille, dateEnLettres, jourMoisEnLettres } from '../../core/utils/lettres';
import { StatutBadgeComponent } from '../../shared/components/statut-badge.component';
import { VisionneuseComponent } from '../../shared/components/visionneuse.component';
import { ETATS_ANCIEN_TITRE, NATURES } from '../../core/utils/pieces';

type Onglet = 'livre' | 'proprietaires' | 'acte' | 'immeuble' | 'bornes' | 'delivrance';

/**
 * Écran d'indexation : visionneuse du document scanné à gauche,
 * formulaire complet à droite. Le croquis est une image choisie par l'utilisateur ;
 * les coordonnées des bornes restent saisies (tableau imprimé, superficie et contrôles).
 */
@Component({
  selector: 'app-titre-form',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, RouterLink, DecimalPipe, VisionneuseComponent, StatutBadgeComponent],
  templateUrl: './titre-form.component.html',
  styleUrl: './titre-form.component.scss'
})
export class TitreFormComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private titres = inject(TitreService);
  private admin = inject(AdminService);
  private toast = inject(ToastService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  auth = inject(AuthService);

  onglet = signal<Onglet>('livre');
  titre = signal<Titre | null>(null);
  communes = signal<Commune[]>([]);
  /** Zones de la commune choisie (table zone, paramétrage › Provinces, communes et zones). */
  zones = signal<Zone[]>([]);
  actes = signal<ModeleTexte[]>([]);
  croquis = signal<CroquisApercu | null>(null);
  imageCroquis = signal<string | null>(null);
  envoiImage = signal(false);
  /** Image choisie dans le répertoire, envoyée en même temps que l'enregistrement du titre. */
  fichierCroquis = signal<File | null>(null);
  /** Passe à vrai au premier clic sur Enregistrer : les champs oubliés s'affichent en rouge. */
  tentative = signal(false);
  imageManquante = computed(() => !this.fichierCroquis() && !this.titre()?.croquisImage);
  enregistrement = signal(false);
  lectureSeule = signal(false);
  collerOuvert = signal(false);
  texteColle = '';
  echelles = [100, 200, 250, 500, 1000, 1250, 2000, 2500, 5000, 10000];
  usages = ['résidentiel', 'commercial', 'mixte (résidentiel et commercial)', 'agricole', 'industriel', 'administratif', 'religieux'];
  voisinsTypes = ['des parcelles non enregistrées', 'des parcelles enregistrées', 'une voie publique', 'des chemins publics',
    'un chemin public', 'une servitude de passage', 'la parcelle numéro '];
  autorites = ['le Maire de la Ville de Bujumbura et l\'Administrateur de la Commune Muha',
    'l\'Administrateur de la Commune Ntahangwa et le Maire de la Ville de Bujumbura',
    'le Maire de la Ville de Bujumbura et l\'Administrateur de la Commune Mukaza'];

  private croquis$ = new Subject<void>();

  @ViewChild(VisionneuseComponent) visionneuse?: VisionneuseComponent;
  natures = NATURES;
  etatsAncien = ETATS_ANCIEN_TITRE;
  /** Pièces obligatoires encore absentes du dossier numérique. */
  piecesManquantes = signal<string[]>([]);

  form: FormGroup = this.fb.group({
    typeTitre: ['ORIGINAL'],
    // Situation du requérant : il a déjà un titre (REMPLACEMENT) ou c'est son premier titre
    nature: [null as string | null, Validators.required],
    remplaceNumero: [''],
    remplaceVolume: [''],
    remplaceFolio: [''],
    remplaceDate: [null as string | null],
    remplaceEtat: [null as string | null],
    communeId: [null as number | null, Validators.required],
    zone: [''],
    localite: ['', Validators.required],
    volume: ['', Validators.required],
    folio: ['', Validators.required],
    numeroCadastral: [''],
    typeActe: ['ACTE_ATTESTATION', Validators.required],
    acteDate: [null as string | null],
    acteAutorite: [''],
    ancienTitreVolume: [''],
    ancienTitreFolio: [''],
    notaireLieu: [''],
    dateReception: [null as string | null],
    ordreGeneral: [''],
    ordreSpecial: [''],
    texteActeLibre: [''],
    usageParcelle: ['résidentiel', Validators.required],
    contiguNord: [''],
    contiguEst: [''],
    contiguSud: [''],
    contiguOuest: [''],
    texteContiguite: [''],
    descriptionConstructions: [''],
    numeroPv: ['', Validators.required],
    datePv: [null as string | null, Validators.required],
    geometre: [''],
    superficieOfficielleM2: [null as number | null],
    echelleCroquis: [null as number | null],
    afficherLongueurs: [false],
    afficherNumerosBornes: [true],
    lieuDelivrance: ['', Validators.required],
    dateDelivrance: [null as string | null, Validators.required],
    conservateurNom: [''],
    inclureAnnotation: [true],
    quittanceNumero: [''],
    quittanceDate: [null as string | null],
    annotationsSupplementaires: [''],
    observations: [''],
    proprietaires: this.fb.array([]),
    bornes: this.fb.array([]),
    constructions: this.fb.array([])
  });

  get proprietaires() { return this.form.get('proprietaires') as FormArray<FormGroup>; }
  get bornes() { return this.form.get('bornes') as FormArray<FormGroup>; }
  get constructions() { return this.form.get('constructions') as FormArray<FormGroup>; }
  get typeActe(): string { return this.form.get('typeActe')!.value; }

  /** Phrase de contiguïté telle qu'elle sera imprimée. */
  contiguite = signal('');

  estNouveau = computed(() => !this.titre());

  ngOnInit(): void {
    this.admin.communes().subscribe(c => this.communes.set(c));
    this.admin.actesOrigine().subscribe(a => this.actes.set(a));

    merge(this.form.get('bornes')!.valueChanges, this.form.get('constructions')!.valueChanges,
      this.form.get('echelleCroquis')!.valueChanges, this.form.get('afficherLongueurs')!.valueChanges,
      this.form.get('afficherNumerosBornes')!.valueChanges, this.form.get('superficieOfficielleM2')!.valueChanges, this.croquis$)
      .pipe(debounceTime(400)).subscribe(() => this.calculerCroquis());
    this.form.valueChanges.subscribe(() => this.contiguite.set(this.phraseContiguite()));
    this.form.get('nature')!.valueChanges.subscribe(n => this.reglerAncienTitre(n));
    this.form.get('communeId')!.valueChanges.subscribe(id => this.chargerZones(id));

    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.titres.obtenir(id).subscribe(t => this.remplir(t));
    } else {
      this.ajouterProprietaire();
      for (let i = 1; i <= 4; i++) this.ajouterBorne();
      this.admin.valeursDefaut().subscribe(v => this.form.patchValue({ conservateurNom: v.conservateurNom, lieuDelivrance: v.lieuDelivrance }));
    }
  }

  private chargerZones(communeId: number | null): void {
    if (!communeId) { this.zones.set([]); return; }
    this.admin.zones(communeId).subscribe({ next: z => this.zones.set(z), error: () => this.zones.set([]) });
  }

  /** Zone d'un titre existant qui n'est pas (ou plus) dans la liste de la commune : on la garde affichée. */
  zoneHorsListe(): boolean {
    const v = (this.form.value.zone ?? '').trim();
    return !!v && !this.zones().some(z => z.nom === v);
  }

  // =====================================================================
  //  Lettres automatiques (lecture seule)
  // =====================================================================
  lettres(champ: string): string {
    return dateEnLettres(this.form.get(champ)?.value);
  }

  delivranceJourMois(): string {
    return jourMoisEnLettres(this.form.get('dateDelivrance')?.value).toUpperCase();
  }

  delivranceAnnee(): string {
    return anneeApresDeuxMille(this.form.get('dateDelivrance')?.value);
  }

  // =====================================================================
  //  Propriétaires
  // =====================================================================
  ajouterProprietaire(p?: Proprietaire): void {
    this.proprietaires.push(this.fb.group({
      civilite: [p?.civilite ?? 'MONSIEUR', Validators.required],
      nom: [p?.nom ?? '', Validators.required],
      prenom: [p?.prenom ?? ''],
      nomPere: [p?.nomPere ?? ''],
      nomMere: [p?.nomMere ?? ''],
      typePiece: [p?.typePiece ?? 'CNI'],
      numeroPiece: [p?.numeroPiece ?? ''],
      lieuDelivrancePiece: [p?.lieuDelivrancePiece ?? '']
    }));
  }

  retirerProprietaire(i: number): void {
    if (this.proprietaires.length > 1) this.proprietaires.removeAt(i);
  }

  ligneProprietaire(g: FormGroup): string {
    const v = g.getRawValue();
    const civ: Record<string, [string, string]> = { MONSIEUR: ['Monsieur', 'fils'], MADAME: ['Madame', 'fille'], MADEMOISELLE: ['Mademoiselle', 'fille'], PERSONNE_MORALE: ['', ''] };
    const [c, f] = civ[v.civilite] ?? ['', ''];
    let s = `${c} ${(v.nom || '').toUpperCase()} ${v.prenom || ''}`;
    if (v.civilite !== 'PERSONNE_MORALE' && (v.nomPere || v.nomMere)) {
      s += ` ${f} de ${(v.nomPere || 'père inconnu').toUpperCase()}` + (v.nomMere ? ` et de ${v.nomMere.toUpperCase()}` : '');
    }
    if (v.numeroPiece) s += ` ${v.typePiece || 'CNI'} n° ${v.numeroPiece}` + (v.lieuDelivrancePiece ? ` délivrée à ${v.lieuDelivrancePiece}` : '');
    return s.replace(/\s+/g, ' ').trim();
  }

  // =====================================================================
  //  Bornes (coordonnées) et constructions
  // =====================================================================
  ajouterBorne(b?: Borne, index?: number): void {
    const g = this.fb.group({
      numero: [b?.numero ?? String(this.bornes.length + 1), Validators.required],
      x: [b?.x ?? null, Validators.required],
      y: [b?.y ?? null, Validators.required],
      longueurDeclaree: [b?.longueurDeclaree ?? null],
      angleDeclareGrades: [b?.angleDeclareGrades ?? null],
      voisin: [b?.voisin ?? '']
    });
    if (index === undefined) this.bornes.push(g); else this.bornes.insert(index, g);
  }

  retirerBorne(i: number): void {
    this.bornes.removeAt(i);
  }

  deplacerBorne(i: number, sens: number): void {
    const j = i + sens;
    if (j < 0 || j >= this.bornes.length) return;
    const g = this.bornes.at(i);
    this.bornes.removeAt(i);
    this.bornes.insert(j, g);
  }

  renumeroter(): void {
    this.bornes.controls.forEach((g, i) => g.patchValue({ numero: String(i + 1) }));
  }

  /** Colle des lignes copiées depuis Excel / QGIS : « numéro X Y [longueur] [voisin] ». */
  importerCollage(): void {
    const lignes = this.texteColle.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
    const bornes: Borne[] = [];
    for (const l of lignes) {
      const morceaux = l.split(/\t|;|\s{2,}|\s(?=-?\d)/).map(m => m.trim()).filter(m => m !== '');
      const nombres = morceaux.map(m => Number(m.replace(',', '.')));
      if (morceaux.length < 3 || isNaN(nombres[1]) || isNaN(nombres[2])) continue;
      bornes.push({
        numero: morceaux[0].replace(/['’"]+/g, ''), x: nombres[1], y: nombres[2],
        longueurDeclaree: morceaux.length > 3 && !isNaN(nombres[3]) ? nombres[3] : null,
        voisin: morceaux.slice(!isNaN(nombres[3]) ? 4 : 3).join(' ')
      });
    }
    if (bornes.length < 3) {
      this.toast.erreur('Format non reconnu : il faut au moins 3 lignes « numéro X Y ».');
      return;
    }
    this.bornes.clear();
    bornes.forEach(b => this.ajouterBorne(b));
    this.collerOuvert.set(false);
    this.texteColle = '';
    this.toast.succes(`${bornes.length} bornes importées`);
  }

  ajouterConstruction(c?: Construction): void {
    this.constructions.push(this.fb.group({
      libelle: [c?.libelle ?? ''],
      remplissage: [c?.remplissage ?? 'HACHURE'],
      pointsTexte: [c ? c.points.map(p => `${p[0]} ${p[1]}`).join('\n') : '']
    }));
  }

  retirerConstruction(i: number): void {
    this.constructions.removeAt(i);
  }

  private pointsConstruction(texte: string): number[][] {
    return (texte || '').split(/\r?\n/).map(l => l.trim().split(/[\s;\t]+/).map(v => Number(v.replace(',', '.'))))
      .filter(p => p.length >= 2 && !isNaN(p[0]) && !isNaN(p[1])).map(p => [p[0], p[1]]);
  }

  // =====================================================================
  //  Croquis en direct
  // =====================================================================
  calculerCroquis(): void {
    const v = this.form.getRawValue();
    const corps = {
      bornes: this.bornesRequete(),
      constructions: this.constructionsRequete(),
      echelleForcee: v.echelleCroquis || null,
      afficherLongueurs: v.afficherLongueurs,
      afficherNumeros: v.afficherNumerosBornes,
      superficieOfficielleM2: v.superficieOfficielleM2 || null
    };
    this.titres.apercuCroquis(corps).subscribe({
      next: r => this.croquis.set(r),
      error: () => this.croquis.set(null)
    });
  }

  // =====================================================================
  //  Image du croquis (choisie dans le répertoire)
  // =====================================================================
  choisirImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const fichier = input.files?.[0];
    input.value = '';
    if (!fichier) return;
    const ok = /\.(png|jpe?g|tiff?|pdf)$/i.test(fichier.name) || fichier.type.startsWith('image/');
    if (!ok) { this.toast.erreur('Format non accepté. Formats autorisés : JPEG, PNG, TIFF, PDF'); return; }
    if (fichier.size > 20 * 1024 * 1024) { this.toast.erreur('Image trop volumineuse (20 Mo maximum)'); return; }
    this.fichierCroquis.set(fichier);
    this.libererImage();
    // Aperçu local immédiat (le PDF et le TIFF seront convertis par le serveur à l'enregistrement)
    if (/\.(png|jpe?g|gif|bmp|webp)$/i.test(fichier.name)) this.imageCroquis.set(URL.createObjectURL(fichier));
  }

  retirerImage(): void {
    if (this.fichierCroquis()) {
      // Image pas encore enregistrée : on annule simplement le choix
      this.fichierCroquis.set(null);
      this.chargerImage();
      return;
    }
    const t = this.titre();
    if (!t) return;
    this.titres.retirerCroquis(t.id).subscribe({
      next: r => { this.titre.set(r); this.chargerImage(); this.toast.info('Image du croquis retirée'); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  private chargerImage(): void {
    this.libererImage();
    const t = this.titre();
    if (t?.croquisImage) this.titres.imageCroquis(t.id).subscribe(b => this.imageCroquis.set(URL.createObjectURL(b)));
  }

  private libererImage(): void {
    const u = this.imageCroquis();
    if (u) URL.revokeObjectURL(u);
    this.imageCroquis.set(null);
  }

  ngOnDestroy(): void {
    this.libererImage();
  }

  appliquerContiguites(): void {
    const s = this.croquis()?.contiguitesSuggerees;
    if (!s) return;
    const maj: Record<string, string> = {};
    if (s['Nord'] && !this.form.value.contiguNord) maj['contiguNord'] = s['Nord'];
    if (s['Est'] && !this.form.value.contiguEst) maj['contiguEst'] = s['Est'];
    if (s['Sud'] && !this.form.value.contiguSud) maj['contiguSud'] = s['Sud'];
    if (s['Ouest'] && !this.form.value.contiguOuest) maj['contiguOuest'] = s['Ouest'];
    this.form.patchValue(maj);
    this.toast.info('Contiguïtés pré-remplies à partir des voisins des côtés : adaptez la formulation si nécessaire.');
  }

  private phraseContiguite(): string {
    const v = this.form.getRawValue();
    if (v.texteContiguite?.trim()) return v.texteContiguite.trim();
    const groupes = new Map<string, string[]>();
    const ajouter = (voisin: string, dir: string) => {
      if (!voisin?.trim()) return;
      const t = voisin.trim();
      const cle = /^(à|a) /i.test(t) ? t : 'à ' + t;
      groupes.set(cle, [...(groupes.get(cle) ?? []), dir]);
    };
    ajouter(v.contiguNord, 'au Nord'); ajouter(v.contiguEst, 'à l\'Est'); ajouter(v.contiguSud, 'au Sud'); ajouter(v.contiguOuest, 'à l\'Ouest');
    if (groupes.size === 0) return '';
    const morceaux = [...groupes.entries()].map(([voisin, dirs]) =>
      (dirs.length === 1 ? dirs[0] : dirs.slice(0, -1).join(', ') + ' et ' + dirs[dirs.length - 1]) + ' ' + voisin);
    return 'contiguë ' + morceaux.join(', ');
  }

  // =====================================================================
  //  Situation du requérant (titre existant / première délivrance)
  // =====================================================================
  choisirNature(code: string): void {
    if (this.lectureSeule()) return;
    this.form.get('nature')!.setValue(code);
    this.form.get('nature')!.markAsTouched();
  }

  /** Les champs de l'ancien titre ne sont obligatoires que pour un remplacement. */
  /** Volume / folio remplis automatiquement (première délivrance) : « E DXLVI » / « 171 ». */
  volumeAuto = signal<{ volume: string; folio: string } | null>(null);
  volumeNonConfigure = signal(false);

  /**
   * Première délivrance d'un nouveau titre : le volume et le folio viennent des paramètres du livre foncier.
   * Remplacement : l'agent saisit ceux de l'ancien titre, on retire donc la proposition.
   */
  private proposerVolumeFolio(nature: string | null): void {
    if (!this.estNouveau()) return;
    const v = this.form.get('volume')!, f = this.form.get('folio')!;
    const auto = this.volumeAuto();
    const inchange = auto && v.value === auto.volume && f.value === auto.folio;
    if (nature === 'PREMIERE_DELIVRANCE') {
      if ((v.value || f.value) && !inchange) return;   // l'agent a déjà saisi autre chose
      this.titres.prochainFolio().subscribe(p => {
        this.volumeNonConfigure.set(!p.configure);
        if (!p.configure) return;
        this.form.patchValue({ volume: p.volume, folio: p.folio });
        this.volumeAuto.set({ volume: p.volume, folio: p.folio });
      });
    } else if (inchange) {
      this.form.patchValue({ volume: '', folio: '' });
      this.volumeAuto.set(null);
    }
  }

  /** Le volume / folio affiché est encore celui proposé par le logiciel. */
  estVolumeAuto(): boolean {
    const a = this.volumeAuto();
    return !!a && this.form.get('volume')!.value === a.volume && this.form.get('folio')!.value === a.folio;
  }

  private reglerAncienTitre(nature: string | null): void {
    this.proposerVolumeFolio(nature);
    const champs = ['remplaceVolume', 'remplaceFolio', 'remplaceEtat'];
    champs.forEach(c => {
      const ctrl = this.form.get(c)!;
      ctrl.setValidators(nature === 'REMPLACEMENT' ? Validators.required : null);
      ctrl.updateValueAndValidity({ emitEvent: false });
    });
  }

  /** Reprend le volume et le folio de l'inscription au livre foncier. */
  reprendreVolumeFolio(): void {
    this.form.patchValue({ remplaceVolume: this.form.get('volume')!.value, remplaceFolio: this.form.get('folio')!.value });
  }

  get natureCourante(): string | null { return this.form.get('nature')!.value; }
  get etatAncienCourant(): string | null { return this.form.get('remplaceEtat')!.value; }

  majPieces(): void {
    setTimeout(() => this.piecesManquantes.set(this.visionneuse?.piecesManquantes() ?? []));
  }

  // =====================================================================
  //  Enregistrement
  // =====================================================================
  enregistrer(): void {
    this.tentative.set(true);
    if (this.form.invalid || this.imageManquante()) {
      this.form.markAllAsTouched();
      const manquants = this.champsManquants();
      const premier = this.ordreOnglets.find(o => this.ongletEnErreur(o));
      if (premier) this.onglet.set(premier);
      this.toast.erreur('Champs obligatoires manquants (en rouge) : ' + manquants.join(', '));
      return;
    }
    this.enregistrement.set(true);
    const requete = this.requete();
    const t = this.titre();
    const appel = t ? this.titres.modifier(t.id, requete) : this.titres.creer(requete);
    appel.subscribe({
      next: r => {
        // Documents scannés puis image du croquis, envoyés dans la même opération que les données du titre
        let echec: string | null = null;
        const docs$: Observable<unknown> = (this.visionneuse?.envoyerEnAttente(r.id) ?? of(0)).pipe(
          catchError(async e => { echec = 'des documents scannés : ' + await messageErreur(e); return 0; }));
        const fichier = this.fichierCroquis();
        docs$.pipe(
          switchMap(() => fichier ? this.titres.televerserCroquis(r.id, fichier).pipe(
            catchError(async e => { echec = (echec ? echec + ' ; ' : '') + 'de l\'image du croquis : ' + await messageErreur(e); return r; })) : of(r))
        ).subscribe(r2 => {
          if (fichier && !echec) this.fichierCroquis.set(null);
          if (echec) this.toast.erreur('Titre enregistré, mais échec de l\'envoi ' + echec);
          const manquantes = this.visionneuse?.piecesManquantes() ?? [];
          if (!echec && manquantes.length) {
            this.toast.info('Pensez à scanner : ' + manquantes.join(', ') + ' (obligatoire avant la soumission).');
          }
          this.apresEnregistrement(r2 as Titre, !t, !echec);
        });
      },
      error: async e => { this.enregistrement.set(false); this.toast.erreur(await messageErreur(e)); }
    });
  }

  private apresEnregistrement(r: Titre, cree: boolean, succes = true): void {
    this.enregistrement.set(false);
    if (succes) this.toast.succes(cree ? `Titre ${r.numeroDossier} créé.` : 'Titre enregistré');
    if (cree) this.router.navigate(['/titres', r.id, 'modifier'], { replaceUrl: true });
    this.remplir(r);
  }

  readonly ordreOnglets: Onglet[] = ['livre', 'proprietaires', 'acte', 'immeuble', 'bornes', 'delivrance'];

  /** Vrai si l'onglet contient un champ obligatoire oublié (après une tentative d'enregistrement). */
  ongletEnErreur(o: Onglet): boolean {
    if (!this.tentative()) return false;
    const inv = (...c: string[]) => c.some(k => this.form.get(k)?.invalid);
    switch (o) {
      case 'livre': return inv('nature', 'remplaceVolume', 'remplaceFolio', 'remplaceEtat', 'communeId', 'localite', 'volume', 'folio');
      case 'proprietaires': return this.proprietaires.invalid || this.proprietaires.length === 0;
      case 'acte': return inv('typeActe');
      case 'immeuble': return inv('usageParcelle');
      case 'bornes': return inv('numeroPv', 'datePv') || this.bornes.invalid || this.bornes.length < 3 || this.imageManquante();
      case 'delivrance': return inv('lieuDelivrance', 'dateDelivrance');
    }
  }

  private champsManquants(): string[] {
    const noms: Record<string, string> = {
      nature: 'situation du requérant (a déjà un titre / première délivrance)',
      remplaceVolume: 'volume de l\'ancien titre', remplaceFolio: 'folio de l\'ancien titre', remplaceEtat: 'état de l\'ancien titre',
      communeId: 'commune', localite: 'localité', volume: 'volume', folio: 'folio', typeActe: 'type d\'acte',
      usageParcelle: 'usage', numeroPv: 'n° du PV', datePv: 'date du PV', lieuDelivrance: 'lieu de délivrance',
      dateDelivrance: 'date de délivrance'
    };
    const l = Object.keys(noms).filter(k => this.form.get(k)?.invalid).map(k => noms[k]);
    if (this.proprietaires.invalid) l.push('propriétaire (civilité, nom)');
    if (this.bornes.invalid || this.bornes.length < 3) l.push('bornes (au moins 3, avec X et Y)');
    if (this.imageManquante()) l.push('image du croquis');
    return l;
  }

  private bornesRequete(): Borne[] {
    return (this.bornes.getRawValue() as Borne[]).map(b => ({
      numero: String(b.numero ?? '').trim(),
      x: num(b.x), y: num(b.y),
      longueurDeclaree: num(b.longueurDeclaree),
      angleDeclareGrades: num(b.angleDeclareGrades),
      voisin: b.voisin || ''
    })).filter(b => b.x !== null && b.y !== null);
  }

  private constructionsRequete(): Construction[] {
    type Saisie = { libelle: string; remplissage: Construction['remplissage']; pointsTexte: string };
    return (this.constructions.getRawValue() as Saisie[])
      .map(c =>
        ({ libelle: c.libelle, remplissage: c.remplissage, points: this.pointsConstruction(c.pointsTexte) }))
      .filter((c: Construction) => c.points.length >= 3);
  }

  private requete(): TitreRequest {
    const v = this.form.getRawValue();
    const { proprietaires, bornes, constructions, ...reste } = v;
    const nettoye: Record<string, unknown> = {};
    Object.entries(reste).forEach(([k, val]) => nettoye[k] = val === '' ? null : val);
    return {
      ...(nettoye as unknown as TitreRequest),
      superficieOfficielleM2: num(v.superficieOfficielleM2),
      echelleCroquis: v.echelleCroquis ? Number(v.echelleCroquis) : null,
      proprietaires: proprietaires,
      bornes: this.bornesRequete(),
      constructions: this.constructionsRequete(),
      version: this.titre()?.version ?? null
    };
  }

  private remplir(t: Titre): void {
    this.titre.set(t);
    this.proprietaires.clear();
    t.proprietaires.forEach(p => this.ajouterProprietaire(p));
    this.bornes.clear();
    t.bornes.forEach(b => this.ajouterBorne(b));
    this.constructions.clear();
    t.constructions.forEach(c => this.ajouterConstruction(c));
    const { proprietaires, bornes, constructions, ...simple } = t;
    this.form.patchValue(simple);
    this.reglerAncienTitre(t.nature);
    this.lectureSeule.set(!t.actions.modifier);
    if (!t.actions.modifier) this.form.disable(); else this.form.enable();
    this.chargerImage();
    this.croquis$.next();
  }
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return isNaN(n) ? null : n;
}
