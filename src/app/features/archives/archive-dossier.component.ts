import { Component, ElementRef, OnDestroy, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DepotNoeud, DossierArchiveDetail, EtagereNoeud, PieceArchive } from '../../core/models/api.models';
import { ArchiveService } from '../../core/services/archive.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { messageErreur } from '../../core/utils/erreurs';
import { tailleLisible, telecharger } from '../../core/utils/fichiers';
import { TYPES_DOCUMENT, iconeTypeDocument, libelleTypeDocument } from '../../core/utils/pieces';
import { DialogueService } from '../../shared/components/dialogue.service';
import { DossierIconeComponent } from '../../shared/components/dossier-icone.component';
import { PlanEtagereComponent } from '../../shared/components/plan-etagere.component';
import { SelectionDocumentsComponent } from './selection-documents.component';

/**
 * Dossier d'archive : à gauche les documents rangés par pièce, au centre la visionneuse,
 * à droite la fiche d'indexation du titre ; en haut, où se trouve physiquement le dossier.
 */
@Component({
  selector: 'app-archive-dossier',
  standalone: true,
  imports: [FormsModule, RouterLink, DatePipe, DecimalPipe, DossierIconeComponent, PlanEtagereComponent, SelectionDocumentsComponent],
  template: `
    @if (d(); as x) {
      <!-- En-tête du dossier -->
      <div class="entete carte">
        <app-dossier-icone [taille]="86" [statut]="x.dossier.statut" [pieces]="x.pieces.length" />
        <div class="identite">
          <a routerLink="/archives" class="retour"><i class="bi bi-arrow-left"></i> Répertoire des archives</a>
          <h1>{{ x.dossier.proprietaire }} <span class="sep">/</span> <span class="cad">{{ x.dossier.numeroCadastral || 'sans n° cadastral' }}</span></h1>
          <div class="meta">
            <span class="mono cote">{{ x.dossier.cote }}</span>
            <span class="badge" [class.succes]="x.dossier.statut === 'EN_PLACE'" [class.alerte]="x.dossier.statut === 'SORTI'">{{ x.dossier.statutLibelle }}</span>
            <span><i class="bi bi-geo"></i> {{ x.dossier.communeNom }}, {{ x.dossier.localite }}</span>
            <span><i class="bi bi-book"></i> Vol. {{ x.dossier.volume }} folio {{ x.dossier.folio }}</span>
            <span><i class="bi bi-journal-text"></i> Titre {{ x.dossier.numeroDossierTitre }}</span>
            <span><i class="bi bi-files"></i> {{ x.pieces.length }} document{{ x.pieces.length > 1 ? 's' : '' }}</span>
          </div>
        </div>
        <div class="actions">
          @if (auth.aPermission('TITRE_VIEW')) { <a class="btn" [routerLink]="['/titres', x.dossier.titreId]"><i class="bi bi-journal-text"></i> Ouvrir le titre</a> }
          @if (auth.aPermission('ARCHIVE_DOCUMENT_ADD')) { <button class="btn" (click)="selection.set(true)"><i class="bi bi-box-arrow-in-down"></i> Ajouter des documents</button> }
          @if (auth.aPermission('ARCHIVE_DELETE')) { <button class="btn icone" title="Supprimer le dossier (corbeille)" (click)="supprimer()"><i class="bi bi-trash"></i></button> }
        </div>
      </div>

      <!-- Où se trouve le dossier ? -->
      <div class="emplacement carte" [class.sorti]="x.dossier.statut === 'SORTI'" [class.nonclasse]="!x.emplacement">
        <div class="question"><i class="bi bi-geo-alt-fill"></i> Où se trouve le dossier ?</div>
        @if (x.emplacement; as e) {
          <div class="chemin">
            <span class="etape"><small>Dépôt</small><b>{{ e.depotCode }}</b><em>{{ e.depotLibelle }}{{ e.depotLocalisation ? ' · ' + e.depotLocalisation : '' }}</em></span>
            <i class="bi bi-chevron-right"></i>
            <span class="etape"><small>Étagère</small><b>{{ e.etagereCode }}</b>@if (e.etagereLibelle) { <em>{{ e.etagereLibelle }}</em> }</span>
            <i class="bi bi-chevron-right"></i>
            <span class="etape"><small>Niveau</small><b>{{ e.niveau }}</b><em>sur {{ e.nombreNiveaux }} (1 = en haut)</em></span>
            <i class="bi bi-chevron-right"></i>
            <span class="etape fort"><small>Boîte</small><b>{{ e.boiteCode }}</b><em>{{ e.rang }}<sup>e</sup> en partant de la gauche</em></span>
            <i class="bi bi-chevron-right"></i>
            <span class="etape"><small>Position</small><b>n° {{ e.position }}</b><em>dans la boîte</em></span>
          </div>
        } @else {
          <div class="chemin"><span class="doux">Ce dossier n'est pas encore rangé dans une boîte.</span></div>
        }
        <div class="boutons">
          @if (x.emplacement) { <button class="btn petit" (click)="basculerPlan()"><i class="bi bi-bookshelf"></i> {{ planVisible() ? 'Masquer le plan' : 'Voir sur le plan' }}</button> }
          @if (auth.aPermission('ARCHIVE_CLASSER') && x.dossier.statut !== 'SORTI') {
            @if (!x.emplacement) { <button class="btn petit primaire" (click)="classerAuto()"><i class="bi bi-magic"></i> Classer automatiquement</button> }
            <button class="btn petit" (click)="ouvrirClassement()"><i class="bi bi-arrows-move"></i> {{ x.emplacement ? 'Déplacer' : 'Choisir une boîte' }}</button>
          }
          @if (auth.aPermission('ARCHIVE_MOUVEMENT')) {
            @if (x.dossier.statut === 'SORTI') { <button class="btn petit primaire" (click)="retour()"><i class="bi bi-box-arrow-in-left"></i> Enregistrer le retour</button> }
            @else if (x.emplacement) { <button class="btn petit" (click)="sortieOuverte.set(true)"><i class="bi bi-box-arrow-up-right"></i> Sortie du dossier</button> }
          }
        </div>
        @if (x.dossier.statut === 'SORTI') {
          <div class="bandeau-sortie" [class.retard]="x.dossier.enRetard">
            <i class="bi bi-person-badge"></i>
            Sorti le {{ x.dateSortie | date: 'dd/MM/yyyy à HH:mm' }} pour <b>{{ x.dossier.emprunteur }}</b>{{ x.serviceEmprunteur ? ' (' + x.serviceEmprunteur + ')' : '' }}
            · {{ x.motifSortie }}
            @if (x.dossier.retourPrevu) { · retour prévu le <b>{{ x.dossier.retourPrevu | date: 'dd/MM/yyyy' }}</b> }
            @if (x.dossier.enRetard) { <span class="badge danger">En retard</span> }
          </div>
        }
        @if (planVisible() && etagere()) {
          <div class="plan"><app-plan-etagere [etagere]="etagere()" [boiteActive]="x.emplacement?.boiteId ?? null" /></div>
        }
      </div>

      <!-- Documents | visionneuse | indexation -->
      <div class="trois">
        <aside class="carte pieces">
          <div class="carte-titre"><i class="bi bi-folder2-open"></i> Documents du dossier</div>
          @if (x.documentsNonArchives.length && auth.aPermission('ARCHIVE_DOCUMENT_ADD')) {
            <button class="alerte-versement" (click)="selection.set(true)"><i class="bi bi-exclamation-circle"></i>
              {{ x.documentsNonArchives.length }} document(s) du titre pas encore dans l'archive · <u>Verser</u></button>
          }
          @for (g of groupes(); track g.type) {
            <div class="groupe">
              <div class="groupe-titre"><i class="bi" [class]="'bi ' + icone(g.type)"></i> {{ libelle(g.type) }}</div>
              @for (p of g.pieces; track p.id) {
                <div class="piece" [class.actif]="courante()?.id === p.id" (click)="afficher(p)">
                  <i class="bi" [class.bi-file-earmark-pdf]="estPdf(p)" [class.bi-file-earmark-image]="!estPdf(p)"></i>
                  <span class="t"><span class="n" [title]="p.nomOriginal">{{ p.nomOriginal }}</span>
                    <small>{{ p.pages }} p. · {{ taille(p.taille) }} · versé le {{ p.verseLe | date: 'dd/MM/yy' }}</small></span>
                  @if (auth.aPermission('ARCHIVE_DOCUMENT_REMOVE')) {
                    <button class="btn icone lien petit" title="Retirer de l'archive" (click)="$event.stopPropagation(); retirer(p)"><i class="bi bi-x-circle"></i></button>
                  }
                </div>
              }
            </div>
          } @empty { <div class="vide">Aucun document archivé.</div> }
          @if (auth.aPermission('ARCHIVE_DOCUMENT_ADD')) {
            <div class="ajout">
              <select [(ngModel)]="typeAjout">@for (t of types; track t.code) { <option [value]="t.code">{{ t.libelle }}</option> }</select>
              <label class="btn petit"><i class="bi bi-upload"></i> Scanner / ajouter un fichier
                <input type="file" hidden accept=".pdf,.tif,.tiff,.jpg,.jpeg,.png" (change)="televerser($event)" /></label>
            </div>
          }
        </aside>

        <section class="carte lecteur" #lecteur>
          @if (courante(); as p) {
            <div class="outils">
              <div class="titre-doc"><b>{{ libelle(p.typeDocument) }}</b><span class="doux">{{ p.nomOriginal }}</span></div>
              <div class="commandes">
                <button class="btn petit" [disabled]="page() <= 1" (click)="allerPage(page() - 1)"><i class="bi bi-chevron-left"></i></button>
                <span class="num">{{ page() }} / {{ p.pages }}</span>
                <button class="btn petit" [disabled]="page() >= p.pages" (click)="allerPage(page() + 1)"><i class="bi bi-chevron-right"></i></button>
                <button class="btn petit" (click)="zoom.set(zoom() > 40 ? zoom() - 20 : zoom())"><i class="bi bi-zoom-out"></i></button>
                <button class="btn petit z" (click)="zoom.set(100)">{{ zoom() }} %</button>
                <button class="btn petit" (click)="zoom.set(zoom() < 400 ? zoom() + 20 : zoom())"><i class="bi bi-zoom-in"></i></button>
                <button class="btn petit" (click)="rotation.set((rotation() + 90) % 360)"><i class="bi bi-arrow-clockwise"></i></button>
                <button class="btn petit" (click)="pleinEcran()"><i class="bi bi-arrows-fullscreen"></i></button>
                @if (auth.aPermission('ARCHIVE_DOWNLOAD')) { <button class="btn petit" (click)="telechargerPiece(p)"><i class="bi bi-download"></i></button> }
              </div>
            </div>
            <div class="zone">
              @if (chargement()) { <div class="spinner"></div> }
              @if (image()) { <img [src]="image()" alt="Document" [style.width.%]="zoom()" [style.transform]="'rotate(' + rotation() + 'deg)'" /> }
            </div>
            <div class="infos"><span><i class="bi bi-link-45deg"></i> <span class="mono">{{ p.lien }}</span></span>
              <span><i class="bi bi-person"></i> scanné par {{ p.scannePar }} le {{ p.scanneLe | date: 'dd/MM/yyyy' }}</span>
              <span><i class="bi bi-shield-check"></i> {{ p.checksumSha256.substring(0, 12) }}…</span></div>
          } @else {
            <div class="vide-lecteur"><i class="bi bi-file-earmark-richtext"></i>Choisissez un document à gauche.</div>
          }
        </section>

        <aside class="carte fiche">
          <div class="onglets">
            <button [class.actif]="onglet() === 'indexation'" (click)="onglet.set('indexation')"><i class="bi bi-card-checklist"></i> Indexation</button>
            <button [class.actif]="onglet() === 'historique'" (click)="onglet.set('historique')"><i class="bi bi-clock-history"></i> Historique</button>
          </div>
          @if (onglet() === 'indexation') {
            @if (x.titre; as t) {
              <div class="bloc"><h4>Titre foncier</h4>
                <dl><dt>N° de dossier</dt><dd class="mono">{{ t.numeroDossier }}</dd>
                  <dt>Statut</dt><dd>{{ t.statutLibelle }}</dd>
                  <dt>Situation</dt><dd>{{ t.natureLibelle }}</dd>
                  @if (t.nature === 'REMPLACEMENT') { <dt>Ancien titre</dt><dd>Vol. {{ t.remplaceVolume }} f° {{ t.remplaceFolio }} · {{ t.remplaceEtatLibelle }}</dd> }
                  <dt>Livre foncier</dt><dd>Vol. <b>{{ t.volume }}</b> folio <b>{{ t.folio }}</b></dd>
                  <dt>Commune</dt><dd>{{ t.communeNom }} ({{ t.provinceNom }})</dd></dl>
              </div>
              <div class="bloc"><h4>Propriétaire{{ t.proprietaires.length > 1 ? 's' : '' }}</h4>
                @for (p of t.proprietaires; track $index) {
                  <div class="prop"><b>{{ p.nom }} {{ p.prenom }}</b>
                    @if (p.nomPere || p.nomMere) { <small>fils/fille de {{ p.nomPere }} et de {{ p.nomMere }}</small> }
                    @if (p.numeroPiece) { <small>{{ p.typePiece }} n° {{ p.numeroPiece }}{{ p.lieuDelivrancePiece ? ', ' + p.lieuDelivrancePiece : '' }}</small> }</div>
                }
              </div>
              <div class="bloc"><h4>Immeuble</h4>
                <dl><dt>N° cadastral</dt><dd class="mono"><b>{{ t.numeroCadastral || '—' }}</b></dd>
                  <dt>Localité</dt><dd>{{ t.localite }}</dd>
                  <dt>Usage</dt><dd>{{ t.usageParcelle }}</dd>
                  <dt>Superficie</dt><dd>{{ t.superficieLettres }} ({{ t.superficieChiffres }})</dd>
                  <dt>PV de bornage</dt><dd>n° {{ t.numeroPv }} du {{ t.datePv | date: 'dd/MM/yyyy' }}</dd>
                  @if (t.geometre) { <dt>Géomètre</dt><dd>{{ t.geometre }}</dd> }</dl>
              </div>
              <div class="bloc"><h4>Croquis et bornes</h4>
                @if (croquisUrl()) { <img class="croquis" [src]="croquisUrl()" alt="Croquis" /> }
                <table class="bornes"><thead><tr><th>Borne</th><th>X (m)</th><th>Y (m)</th></tr></thead>
                  <tbody>@for (b of t.bornes; track $index) { <tr><td>{{ b.numero }}</td><td class="mono">{{ b.x | number: '1.2-2' }}</td><td class="mono">{{ b.y | number: '1.2-2' }}</td></tr> }</tbody></table>
              </div>
              <div class="bloc"><h4>Délivrance</h4>
                <dl><dt>Lieu et date</dt><dd>{{ t.lieuDelivrance }}, {{ t.dateDelivranceLettres }}</dd>
                  <dt>Conservateur</dt><dd>{{ t.conservateurNom }}</dd>
                  <dt>Validé</dt><dd>{{ t.validePar || '—' }} {{ t.valideLe ? '· ' + (t.valideLe | date: 'dd/MM/yyyy') : '' }}</dd></dl>
              </div>
              <div class="bloc"><h4>Observations de l'archive</h4>
                @if (auth.aPermission('ARCHIVE_UPDATE')) {
                  <textarea rows="3" [(ngModel)]="observations" placeholder="État matériel, remarques…"></textarea>
                  <button class="btn petit mt-s" (click)="enregistrerObservations()"><i class="bi bi-save"></i> Enregistrer</button>
                } @else { <p>{{ x.observations || '—' }}</p> }
              </div>
            }
          } @else {
            <ul class="historique">
              @for (m of x.mouvements; track m.id) {
                <li [class]="'m-' + m.type.toLowerCase()"><span class="point"></span>
                  <div><b>{{ m.typeLibelle }}</b><small>{{ m.effectueLe | date: 'dd/MM/yyyy HH:mm' }} · {{ m.effectuePar }}</small><p>{{ m.description }}</p></div></li>
              }
            </ul>
          }
        </aside>
      </div>

      <!-- Versement / ajout de documents -->
      @if (selection()) {
        <app-selection-documents [documents]="x.documentsNonArchives" titre="Ajouter des documents au dossier d'archive"
          explication="Cochez les documents scannés du titre à mettre dans l'archive, ou prenez tout le dossier. Vous pourrez retirer un document plus tard."
          [dejaTout]="true" [occupe]="occupe()" (valider)="ajouter($event)" (annuler)="selection.set(false)" />
      }

      <!-- Classement : choix de la boîte sur le plan -->
      @if (classementOuvert()) {
        <div class="voile">
          <div class="modale large">
            <div class="modale-entete"><h2><i class="bi bi-arrows-move"></i> {{ x.emplacement ? 'Déplacer le dossier' : 'Classer le dossier' }}</h2>
              <button class="btn icone lien" (click)="classementOuvert.set(false)"><i class="bi bi-x-lg"></i></button></div>
            <div class="modale-corps">
              <div class="grille g3">
                <div class="champ"><label>Dépôt</label>
                  <select [(ngModel)]="choixDepot" (ngModelChange)="choixEtagere = null">
                    @for (dp of depots(); track dp.id) { <option [ngValue]="dp.id">{{ dp.code }} – {{ dp.libelle }}</option> }</select></div>
                <div class="champ"><label>Étagère</label>
                  <select [(ngModel)]="choixEtagere">
                    <option [ngValue]="null">— Choisir —</option>
                    @for (e of etageresDuDepot(); track e.id) { <option [ngValue]="e.id">{{ e.code }} ({{ e.nombreDossiers }}/{{ e.capacite }})</option> }</select></div>
                <div class="champ"><label>Motif (facultatif)</label><input [(ngModel)]="motifClassement" placeholder="ex. réorganisation" /></div>
              </div>
              <p class="aide"><i class="bi bi-hand-index"></i> Cliquez sur la boîte où ranger le dossier. Les boîtes pleines sont grisées.</p>
              @if (etagereChoisie(); as e) {
                <app-plan-etagere [etagere]="e" [selection]="true" [boiteActive]="boiteChoisie()" (boiteChoisie)="boiteChoisie.set($event.id)" />
              }
            </div>
            <div class="modale-pied">
              <button class="btn" (click)="classementOuvert.set(false)">Annuler</button>
              <button class="btn primaire" [disabled]="!boiteChoisie() || occupe()" (click)="classer()"><i class="bi bi-check2"></i> Ranger dans cette boîte</button>
            </div>
          </div>
        </div>
      }

      <!-- Sortie du dossier -->
      @if (sortieOuverte()) {
        <div class="voile">
          <div class="modale">
            <div class="modale-entete"><h2><i class="bi bi-box-arrow-up-right"></i> Sortie du dossier</h2>
              <button class="btn icone lien" (click)="sortieOuverte.set(false)"><i class="bi bi-x-lg"></i></button></div>
            <div class="modale-corps">
              <div class="champ"><label>Remis à <span class="requis">*</span></label><input [(ngModel)]="sortie.emprunteur" placeholder="Nom de la personne" /></div>
              <div class="champ"><label>Service</label><input [(ngModel)]="sortie.service" placeholder="ex. Service de la conservation" /></div>
              <div class="champ"><label>Motif <span class="requis">*</span></label><input [(ngModel)]="sortie.motif" placeholder="ex. consultation, contentieux, mutation…" /></div>
              <div class="champ"><label>Retour prévu le</label><input type="date" [(ngModel)]="sortie.retourPrevu" /></div>
            </div>
            <div class="modale-pied">
              <button class="btn" (click)="sortieOuverte.set(false)">Annuler</button>
              <button class="btn primaire" [disabled]="!sortie.emprunteur.trim() || !sortie.motif.trim() || occupe()" (click)="enregistrerSortie()">Enregistrer la sortie</button>
            </div>
          </div>
        </div>
      }
    } @else {
      <div class="centre pad"><div class="spinner"></div></div>
    }`,
  styles: [`
    .entete { display:flex; gap:1.1rem; align-items:center; padding:1rem 1.2rem; margin-bottom:.8rem; flex-wrap:wrap; }
    .identite { flex:1; min-width:280px; }
    .retour { font-size:.78rem; display:inline-flex; gap:.3rem; margin-bottom:.15rem; }
    h1 { font-size:1.45rem; margin:0 0 .35rem; .sep { color:#94a3b8; font-weight:400; } .cad { color:var(--primaire); } }
    .meta { display:flex; flex-wrap:wrap; gap:.4rem 1rem; align-items:center; font-size:.8rem; color:var(--texte-doux); }
    .cote { background:#f1f5f9; padding:.1rem .45rem; border-radius:6px; color:var(--texte); }
    .actions { display:flex; gap:.4rem; flex-wrap:wrap; }
    .emplacement { padding:.8rem 1.1rem; margin-bottom:.8rem; border-left:5px solid #84cc16; }
    .emplacement.sorti { border-left-color:#f59e0b; } .emplacement.nonclasse { border-left-color:#94a3b8; }
    .question { font-weight:700; color:var(--primaire-fonce); display:flex; gap:.4rem; align-items:center; margin-bottom:.5rem; i { color:#dc2626; } }
    .chemin { display:flex; align-items:stretch; gap:.4rem; flex-wrap:wrap; > i { align-self:center; color:#94a3b8; } }
    .etape { display:flex; flex-direction:column; background:#f8fafc; border:1px solid var(--bord); border-radius:10px; padding:.35rem .7rem; min-width:105px;
      small { font-size:.65rem; text-transform:uppercase; letter-spacing:.05em; color:var(--texte-doux); } b { font-size:1.05rem; color:var(--primaire-fonce); }
      em { font-style:normal; font-size:.7rem; color:var(--texte-doux); } }
    .etape.fort { background:#fef3c7; border-color:#f59e0b; }
    .boutons { display:flex; gap:.4rem; flex-wrap:wrap; margin-top:.7rem; }
    .bandeau-sortie { margin-top:.7rem; background:#fff7ed; border:1px solid #fed7aa; color:#9a3412; border-radius:8px; padding:.5rem .7rem; font-size:.82rem; }
    .bandeau-sortie.retard { background:#fef2f2; border-color:#fecaca; color:#991b1b; }
    .plan { margin-top:.8rem; max-width:900px; }
    .trois { display:grid; grid-template-columns: 290px minmax(0, 1fr) 360px; gap:.8rem; align-items:start; }
    .pieces, .fiche { padding:.8rem; max-height:calc(100vh - 2rem); overflow:auto; position:sticky; top:1rem; }
    .alerte-versement { width:100%; text-align:left; background:#fff7ed; border:1px dashed #f59e0b; color:#9a3412; border-radius:8px; padding:.45rem .6rem;
      font-size:.76rem; cursor:pointer; margin-bottom:.5rem; font-family:inherit; }
    .groupe { margin-bottom:.6rem; }
    .groupe-titre { font-size:.7rem; font-weight:700; text-transform:uppercase; letter-spacing:.04em; color:#475569; margin:.4rem 0 .25rem; display:flex; gap:.35rem; }
    .piece { display:grid; grid-template-columns:auto 1fr auto; gap:.5rem; align-items:center; padding:.4rem .45rem; border-radius:8px; cursor:pointer; border:1px solid transparent;
      &:hover { background:#f1f5f9; } &.actif { background:#eef6e2; border-color:#b5d77a; }
      > i { font-size:1.25rem; color:#b91c1c; } .bi-file-earmark-image { color:#1d4ed8; }
      .t { display:flex; flex-direction:column; min-width:0; } .n { font-size:.8rem; font-weight:500; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      small { font-size:.68rem; color:var(--texte-doux); } }
    .ajout { display:flex; flex-direction:column; gap:.35rem; border-top:1px solid var(--bord); padding-top:.6rem; margin-top:.4rem; label { justify-content:center; cursor:pointer; } }
    .vide { font-size:.8rem; color:var(--texte-doux); padding:.5rem 0; }
    .lecteur { padding:.7rem; display:flex; flex-direction:column; gap:.45rem; min-height:640px; background:#fff; }
    .lecteur:fullscreen { padding:1rem; }
    .outils { display:flex; justify-content:space-between; flex-wrap:wrap; gap:.4rem; align-items:center; }
    .titre-doc { display:flex; flex-direction:column; font-size:.84rem; min-width:0; span { font-size:.72rem; } }
    .commandes { display:flex; gap:.25rem; align-items:center; flex-wrap:wrap; } .num { font-size:.78rem; min-width:3rem; text-align:center; } .z { min-width:3.5rem; font-size:.74rem; }
    .zone { flex:1; background:#525659; border-radius:8px; overflow:auto; text-align:center; padding:.7rem; min-height:560px;
      img { box-shadow:0 2px 12px rgba(0,0,0,.45); background:#fff; transition:transform .2s; transform-origin:center top; } }
    .infos { display:flex; flex-wrap:wrap; gap:.3rem 1rem; font-size:.72rem; color:var(--texte-doux); .mono { font-size:.7rem; } }
    .vide-lecteur { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:.4rem; color:var(--texte-doux); i { font-size:2.4rem; color:#cbd5e1; } }
    .onglets { display:flex; gap:.3rem; border-bottom:1px solid var(--bord); margin-bottom:.6rem;
      button { flex:1; border:none; background:none; padding:.5rem; cursor:pointer; font-family:inherit; font-size:.82rem; color:var(--texte-doux); border-bottom:2px solid transparent; }
      button.actif { color:var(--primaire); border-bottom-color:var(--primaire); font-weight:600; } }
    .bloc { border-bottom:1px solid #f1f5f9; padding:.35rem 0 .6rem; h4 { font-size:.72rem; text-transform:uppercase; letter-spacing:.05em; color:#64748b; margin:.2rem 0 .35rem; } }
    dl { display:grid; grid-template-columns: 105px 1fr; gap:.2rem .5rem; margin:0; font-size:.8rem; dt { color:var(--texte-doux); } dd { margin:0; } }
    .prop { display:flex; flex-direction:column; font-size:.82rem; margin-bottom:.35rem; small { color:var(--texte-doux); font-size:.72rem; } }
    .croquis { width:100%; border:1px solid #222; padding:3px; background:#fff; margin-bottom:.4rem; }
    .bornes { width:100%; font-size:.74rem; border-collapse:collapse; th, td { border:1px solid var(--bord); padding:.15rem .35rem; } th { background:#f8fafc; } }
    textarea { width:100%; }
    .historique { list-style:none; margin:0; padding:0; li { display:grid; grid-template-columns:14px 1fr; gap:.5rem; padding-bottom:.7rem; position:relative; }
      li:not(:last-child)::before { content:''; position:absolute; left:6px; top:14px; bottom:0; width:2px; background:#e2e8f0; }
      .point { width:12px; height:12px; border-radius:50%; background:var(--primaire); margin-top:3px; }
      .m-sortie .point { background:#f59e0b; } .m-retour .point { background:#16a34a; } .m-classement .point, .m-deplacement .point { background:#84cc16; }
      .m-retrait_piece .point { background:#dc2626; }
      b { font-size:.82rem; } small { display:block; font-size:.7rem; color:var(--texte-doux); } p { margin:.15rem 0 0; font-size:.78rem; } }
    .pad { padding:3rem; }
    @media (max-width: 1400px) { .trois { grid-template-columns: 260px minmax(0,1fr); } .fiche { grid-column: 1 / -1; position:static; max-height:none; } }
    @media (max-width: 900px) { .trois { grid-template-columns: 1fr; } .pieces { position:static; max-height:none; } }
  `]
})
export class ArchiveDossierComponent implements OnInit, OnDestroy {
  auth = inject(AuthService);
  private service = inject(ArchiveService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);
  private dialogue = inject(DialogueService);
  @ViewChild('lecteur') lecteur?: ElementRef<HTMLElement>;

  types = TYPES_DOCUMENT.filter(t => t.code !== 'DUPLICATA_TITRE');
  typeAjout = 'AUTRE';
  d = signal<DossierArchiveDetail | null>(null);
  courante = signal<PieceArchive | null>(null);
  page = signal(1);
  zoom = signal(100);
  rotation = signal(0);
  image = signal<string | null>(null);
  croquisUrl = signal<string | null>(null);
  chargement = signal(false);
  occupe = signal(false);
  onglet = signal<'indexation' | 'historique'>('indexation');
  selection = signal(false);
  planVisible = signal(false);
  depots = signal<DepotNoeud[]>([]);
  classementOuvert = signal(false);
  sortieOuverte = signal(false);
  boiteChoisie = signal<number | null>(null);
  choixDepot: number | null = null;
  choixEtagere: number | null = null;
  motifClassement = '';
  observations = '';
  sortie = { emprunteur: '', service: '', motif: '', retourPrevu: null as string | null };

  groupes = computed(() => {
    const p = this.d()?.pieces ?? [];
    return TYPES_DOCUMENT.map(t => ({ type: t.code as string, pieces: p.filter(x => x.typeDocument === t.code) })).filter(g => g.pieces.length);
  });

  etagere = computed<EtagereNoeud | null>(() => {
    const id = this.d()?.emplacement?.etagereId;
    return id ? this.depots().flatMap(dp => dp.etageres).find(e => e.id === id) ?? null : null;
  });

  etageresDuDepot(): EtagereNoeud[] { return this.depots().find(dp => dp.id === this.choixDepot)?.etageres ?? []; }
  etagereChoisie(): EtagereNoeud | null { return this.etageresDuDepot().find(e => e.id === this.choixEtagere) ?? null; }

  ngOnInit(): void {
    this.route.paramMap.subscribe(p => this.charger(Number(p.get('id'))));
  }

  ngOnDestroy(): void {
    this.liberer();
    const c = this.croquisUrl();
    if (c) URL.revokeObjectURL(c);
  }

  private charger(id: number, garderPiece = false): void {
    this.service.detail(id).subscribe({
      next: x => this.appliquer(x, garderPiece),
      error: async e => { this.toast.erreur(await messageErreur(e)); this.router.navigate(['/archives']); }
    });
  }

  private appliquer(x: DossierArchiveDetail, garderPiece = true): void {
    const avant = this.courante();
    this.d.set(x);
    this.observations = x.observations ?? '';
    const p = (garderPiece && avant ? x.pieces.find(q => q.id === avant.id) : null) ?? x.pieces[0] ?? null;
    if (p && p.id !== avant?.id) this.afficher(p); else if (!p) { this.courante.set(null); this.liberer(); }
    if (x.titre?.croquisImage && !this.croquisUrl()) this.service.croquis(x.dossier.id).subscribe(b => this.croquisUrl.set(URL.createObjectURL(b)));
    if (this.planVisible() || this.classementOuvert()) this.chargerEmplacements();
  }

  afficher(p: PieceArchive): void {
    this.courante.set(p);
    this.zoom.set(100);
    this.rotation.set(0);
    this.allerPage(1);
  }

  allerPage(n: number): void {
    const p = this.courante();
    if (!p) return;
    this.page.set(n);
    this.chargement.set(true);
    this.service.page(p.id, n).subscribe({
      next: b => { this.liberer(); this.image.set(URL.createObjectURL(b)); this.chargement.set(false); },
      error: async e => { this.chargement.set(false); this.toast.erreur(await messageErreur(e)); }
    });
  }

  pleinEcran(): void {
    const el = this.lecteur?.nativeElement;
    if (document.fullscreenElement) document.exitFullscreen(); else el?.requestFullscreen?.();
  }

  telechargerPiece(p: PieceArchive): void {
    this.service.fichier(p.id).subscribe(r => telecharger(r, p.nomOriginal));
  }

  basculerPlan(): void {
    this.planVisible.set(!this.planVisible());
    if (this.planVisible()) this.chargerEmplacements();
  }

  private chargerEmplacements(): void {
    this.service.emplacements().subscribe(dp => this.depots.set(dp));
  }

  // ---- Versement de documents
  ajouter(ids: number[]): void {
    const x = this.d()!;
    this.occupe.set(true);
    this.service.ajouterPieces(x.dossier.id, ids).subscribe({
      next: r => { this.occupe.set(false); this.selection.set(false); this.appliquer(r); this.toast.succes(`${ids.length} document(s) versé(s) dans l'archive`); },
      error: async e => { this.occupe.set(false); this.toast.erreur(await messageErreur(e)); }
    });
  }

  televerser(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    this.service.televerser(this.d()!.dossier.id, this.typeAjout, f).subscribe({
      next: r => { this.appliquer(r); this.toast.succes('Document ajouté au dossier et au titre'); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  async retirer(p: PieceArchive): Promise<void> {
    const motif = await this.dialogue.motif('Retirer de l\'archive',
      `« ${p.nomOriginal} » sera retiré du dossier d'archive (le scan reste dans le titre et pourra être reversé).`, 'Retirer');
    if (!motif) return;
    this.service.retirerPiece(p.id, motif).subscribe({
      next: r => { this.appliquer(r, false); this.toast.succes('Document retiré du dossier d\'archive'); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  // ---- Emplacement
  ouvrirClassement(): void {
    const e = this.d()?.emplacement;
    this.boiteChoisie.set(e?.boiteId ?? null);
    this.motifClassement = '';
    this.service.emplacements().subscribe(dp => {
      this.depots.set(dp);
      this.choixDepot = e?.depotId ?? dp[0]?.id ?? null;
      this.choixEtagere = e?.etagereId ?? this.etageresDuDepot()[0]?.id ?? null;
      this.classementOuvert.set(true);
    });
  }

  classer(): void {
    const x = this.d()!;
    this.occupe.set(true);
    this.service.classer(x.dossier.id, this.boiteChoisie()!, null, this.motifClassement || null).subscribe({
      next: r => { this.occupe.set(false); this.classementOuvert.set(false); this.appliquer(r); this.toast.succes('Dossier rangé : ' + (r.emplacement?.texte ?? '')); },
      error: async e => { this.occupe.set(false); this.toast.erreur(await messageErreur(e)); }
    });
  }

  classerAuto(): void {
    this.service.classerAuto(this.d()!.dossier.id).subscribe({
      next: r => { this.appliquer(r); this.planVisible.set(true); this.chargerEmplacements(); this.toast.succes('Dossier rangé : ' + (r.emplacement?.texte ?? '')); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  enregistrerSortie(): void {
    this.occupe.set(true);
    this.service.sortie(this.d()!.dossier.id, { ...this.sortie, retourPrevu: this.sortie.retourPrevu || null }).subscribe({
      next: r => { this.occupe.set(false); this.sortieOuverte.set(false); this.appliquer(r); this.toast.succes('Sortie enregistrée'); },
      error: async e => { this.occupe.set(false); this.toast.erreur(await messageErreur(e)); }
    });
  }

  async retour(): Promise<void> {
    const x = this.d()!;
    const obs = await this.dialogue.saisie('Retour du dossier', `Le dossier revient de chez ${x.dossier.emprunteur}. Remettez-le à sa place : ${x.emplacement?.texte ?? ''}.`,
      'Observations (état, pièces manquantes…)', 'Enregistrer le retour');
    if (obs === null) return;
    this.service.retour(x.dossier.id, obs).subscribe({
      next: r => { this.appliquer(r); this.toast.succes('Retour enregistré'); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  enregistrerObservations(): void {
    this.service.observations(this.d()!.dossier.id, this.observations).subscribe({
      next: r => { this.appliquer(r); this.toast.succes('Observations enregistrées'); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  async supprimer(): Promise<void> {
    const x = this.d()!;
    const motif = await this.dialogue.motif('Supprimer le dossier d\'archive', `Le dossier ${x.dossier.cote} sera envoyé à la corbeille (les documents scannés restent dans le titre).`, 'Supprimer');
    if (!motif) return;
    this.service.supprimer(x.dossier.id, motif).subscribe({
      next: () => { this.toast.succes('Dossier envoyé à la corbeille'); this.router.navigate(['/archives']); },
      error: async e => this.toast.erreur(await messageErreur(e))
    });
  }

  libelle(t: string): string { return libelleTypeDocument(t); }
  icone(t: string): string { return iconeTypeDocument(t); }
  estPdf(p: PieceArchive): boolean { return /\.pdf$/i.test(p.nomOriginal); }
  taille(o: number): string { return tailleLisible(o); }

  private liberer(): void {
    const u = this.image();
    if (u) URL.revokeObjectURL(u);
    this.image.set(null);
  }
}
