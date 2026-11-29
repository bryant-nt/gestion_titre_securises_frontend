import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { BlocNoeud, ClasseurNoeud, ContenuClasseur, DivisionArchive, EtagereNoeud, MagasinNoeud, VocationMagasin } from '../../core/models/api.models';
import { ArchiveService } from '../../core/services/archive.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { VOCATIONS, element as infoElement, vocation as infoVocation } from '../../core/utils/archives';
import { messageErreur } from '../../core/utils/erreurs';
import { DialogueService } from '../../shared/components/dialogue.service';
import { PageEnteteComponent } from '../../shared/components/page-entete.component';
import { PlanEtagereComponent } from '../../shared/components/plan-etagere.component';

type Edition =
  | { type: 'bloc'; id: number | null; code: string; libelle: string; localisation: string; description: string; actif: boolean }
  | { type: 'magasin'; id: number | null; blocId: number; code: string; libelle: string; vocation: VocationMagasin; description: string; actif: boolean }
  | { type: 'etagere'; id: number | null; magasinId: number; code: string; libelle: string; nombreNiveaux: number; description: string; actif: boolean }
  | { type: 'classeur'; id: number | null; etagereId: number; code: string; niveau: number; rang: number; capacite: number; libelle: string; divisionId: number | null; actif: boolean }
  | { type: 'generer'; etagereId: number; classeursParNiveau: number; capacite: number }
  | { type: 'division'; id: number | null; code: string; libelle: string; description: string; actif: boolean };

/** Organisation physique des archives : Bloc › Magasin › Étagère (niveaux) › Classeur, et divisions des fiches parcellaires. */
@Component({
  selector: 'app-emplacements',
  standalone: true,
  imports: [FormsModule, RouterLink, PageEnteteComponent, PlanEtagereComponent],
  template: `
    <app-page-entete titre="Emplacements des archives" sousTitre="Blocs, magasins, étagères et classeurs : le logiciel indique où se trouve chaque dossier, duplicata et fiche" icone="bookshelf">
      <a class="btn" routerLink="/archives"><i class="bi bi-arrow-left"></i> Répertoire</a>
      @if (gestion) {
        @if (vue() === 'emplacements') { <button class="btn primaire" (click)="nouveauBloc()"><i class="bi bi-plus-lg"></i> Nouveau bloc</button> }
        @else { <button class="btn primaire" (click)="nouvelleDivision()"><i class="bi bi-plus-lg"></i> Nouvelle division</button> }
      }
    </app-page-entete>

    <div class="guide carte">
      <div><span class="n">1</span><b>Bloc</b> Bloc 1, Bloc 2…</div><i class="bi bi-chevron-right"></i>
      <div><span class="n">2</span><b>Magasin</b> la salle, avec ce qu'on y range</div><i class="bi bi-chevron-right"></i>
      <div><span class="n">3</span><b>Étagère</b> et ses niveaux (1 = en haut)</div><i class="bi bi-chevron-right"></i>
      <div><span class="n">4</span><b>Classeurs</b> créés d'un clic sur chaque niveau</div><i class="bi bi-chevron-right"></i>
      <div><span class="n">5</span><b>Rangement</b> dossiers par folio · fiches par nom ou par division</div>
    </div>

    <div class="onglets-page">
      <button [class.actif]="vue() === 'emplacements'" (click)="vue.set('emplacements')"><i class="bi bi-building"></i> Blocs et magasins</button>
      <button [class.actif]="vue() === 'divisions'" (click)="vue.set('divisions'); chargerDivisions()"><i class="bi bi-signpost-split"></i> Divisions (fiches parcellaires)
        <span class="compte">{{ divisions().length }}</span></button>
    </div>

    @if (vue() === 'emplacements') {
      <div class="corps">
        <aside>
          @if (blocs().length > 1) {
            <div class="plier">
              <button class="btn petit lien" (click)="toutOuvrir()"><i class="bi bi-arrows-expand"></i> Tout déplier</button>
              <button class="btn petit lien" (click)="toutReplier()"><i class="bi bi-arrows-collapse"></i> Tout replier</button>
            </div>
          }
          @for (b of blocs(); track b.id) {
            <div class="carte bloc" [class.inactif]="!b.actif" [class.ouvert]="estOuvert('b' + b.id)">
              <div class="bloc-entete cliquable" (click)="basculer('b' + b.id)" [title]="estOuvert('b' + b.id) ? 'Replier' : 'Voir les magasins'">
                <i class="bi fleche" [class.bi-chevron-down]="estOuvert('b' + b.id)" [class.bi-chevron-right]="!estOuvert('b' + b.id)"></i>
                <i class="bi bi-building"></i>
                <div><b>Bloc {{ b.code }}</b><small>{{ b.libelle }}{{ b.localisation ? ' · ' + b.localisation : '' }}</small></div>
                @if (gestion) {
                  <button class="btn icone lien petit" title="Modifier" (click)="$event.stopPropagation(); modifierBloc(b)"><i class="bi bi-pencil"></i></button>
                  <button class="btn icone lien petit" title="Supprimer" (click)="$event.stopPropagation(); supprimerBloc(b)"><i class="bi bi-trash"></i></button>
                }
              </div>
              <div class="jauge"><span [style.width.%]="taux(b.nombreDossiers, b.capacite)"></span></div>
              <small class="doux">{{ b.magasins.length }} magasin(s) · {{ b.nombreDossiers }} rangés · capacité {{ b.capacite }}</small>

              @if (estOuvert('b' + b.id)) {
                @for (m of b.magasins; track m.id) {
                  <div class="magasin" [class.inactif]="!m.actif">
                    <div class="magasin-entete cliquable" (click)="basculer('m' + m.id)" [title]="estOuvert('m' + m.id) ? 'Replier' : 'Voir les étagères'">
                      <i class="bi fleche" [class.bi-chevron-down]="estOuvert('m' + m.id)" [class.bi-chevron-right]="!estOuvert('m' + m.id)"></i>
                      <i class="bi" [class]="'bi ' + iconeVocation(m.vocation)"></i>
                      <div><b>Magasin {{ m.code }}</b><small>{{ m.etageres.length }} étagère(s) · {{ m.nombreDossiers }}/{{ m.capacite }}</small></div>
                      <span class="vocation" [class]="'v-' + m.vocation.toLowerCase()">{{ m.vocationLibelle }}</span>
                      @if (gestion) {
                        <button class="btn icone lien petit" title="Modifier" (click)="$event.stopPropagation(); modifierMagasin(b, m)"><i class="bi bi-pencil"></i></button>
                        <button class="btn icone lien petit" title="Supprimer" (click)="$event.stopPropagation(); supprimerMagasin(m)"><i class="bi bi-trash"></i></button>
                      }
                    </div>
                    @if (estOuvert('m' + m.id)) {
                      @for (e of m.etageres; track e.id) {
                        <button class="etagere" [class.actif]="etagereId() === e.id" (click)="choisirEtagere(e.id)">
                          <i class="bi bi-bookshelf"></i> Étagère {{ e.code }} <small>{{ e.nombreNiveaux }} niv. · {{ e.classeurs.length }} classeurs</small>
                          <span class="compte">{{ e.nombreDossiers }}/{{ e.capacite }}</span>
                        </button>
                      } @empty { <small class="doux">Aucune étagère.</small> }
                      @if (gestion) { <button class="btn petit lien ajout" (click)="nouvelleEtagere(m)"><i class="bi bi-plus-circle"></i> Étagère</button> }
                    }
                  </div>
                } @empty { <small class="doux">Aucun magasin.</small> }
                @if (gestion) { <button class="btn petit ajout-magasin" (click)="nouveauMagasin(b)"><i class="bi bi-door-open"></i> Ajouter un magasin</button> }
              }
            </div>
          } @empty {
            <div class="carte vide"><i class="bi bi-building-add"></i> Aucun bloc. Commencez par créer le Bloc 1.</div>
          }
        </aside>

        <section>
          @if (etagereCourante(); as e) {
            <div class="carte">
              <div class="ligne entre mb">
                <div><h3 class="sans-marge">Étagère {{ e.code }} {{ e.libelle ? '– ' + e.libelle : '' }}</h3>
                  <small class="doux">{{ cheminEtagere() }} · {{ e.nombreNiveaux }} niveaux · {{ e.classeurs.length }} classeurs · {{ e.nombreDossiers }} rangés sur {{ e.capacite }} places{{ e.description ? ' · ' + e.description : '' }}</small></div>
                @if (gestion) {
                  <div class="ligne">
                    <button class="btn petit primaire" (click)="generer(e)"><i class="bi bi-grid-3x2-gap"></i> Créer les classeurs</button>
                    <button class="btn petit" (click)="nouveauClasseur(e)"><i class="bi bi-plus-lg"></i> Classeur</button>
                    <button class="btn petit" (click)="modifierEtagere(e)"><i class="bi bi-pencil"></i></button>
                    <button class="btn petit" (click)="supprimerEtagere(e)"><i class="bi bi-trash"></i></button>
                  </div>
                }
              </div>
              <app-plan-etagere [etagere]="e" [selection]="true" [bloquerPleins]="false" [chemin]="cheminEtagere()" [classeurActif]="classeur()?.id ?? null" (classeurChoisi)="choisirClasseur($event)" />
              <p class="aide mt-s"><i class="bi bi-hand-index"></i> Cliquez sur un classeur pour voir ce qu'il contient, dans l'ordre de rangement.</p>
            </div>

            @if (classeur(); as c) {
              <div class="carte mt">
                <div class="ligne entre mb">
                  <div><h3 class="sans-marge"><i class="bi bi-journal-bookmark"></i> Classeur {{ c.code }}</h3>
                    <small class="doux">Niveau {{ c.niveau }}, {{ c.rang }}<sup>e</sup> en partant de la gauche · {{ c.nombreDossiers }} / {{ c.capacite }}{{ c.libelle ? ' · ' + c.libelle : '' }}{{ c.divisionCode ? ' · Division ' + c.divisionCode : '' }}</small></div>
                  @if (gestion) {
                    <div class="ligne">
                      <button class="btn petit" (click)="modifierClasseur(e, c)"><i class="bi bi-pencil"></i> Modifier</button>
                      <button class="btn petit" (click)="supprimerClasseur(c)"><i class="bi bi-trash"></i></button>
                    </div>
                  }
                </div>
                @if (gestion) {
                  <div class="dos">
                    <label><i class="bi bi-tag"></i> Repère écrit au dos</label>
                    <input [(ngModel)]="repere" placeholder="ex. Folios 1 à 50 · A – C · Division A" (keyup.enter)="enregistrerRepere(e, c)" />
                    <button class="btn petit primaire" [disabled]="repere.trim() === (c.libelle ?? '')" (click)="enregistrerRepere(e, c)"><i class="bi bi-check2"></i> Enregistrer</button>
                  </div>
                }
                <div class="contenu">
                  @for (x of contenu(); track x.ordre) {
                    <a class="ligne-contenu" [routerLink]="['/archives/dossiers', x.dossierId]">
                      <span class="ordre">{{ x.ordre }}</span>
                      <span class="nature" [class]="'n-' + x.nature.toLowerCase()"><i class="bi" [class]="'bi ' + iconeNature(x.nature)"></i> {{ x.natureLibelle }}</span>
                      <span><b>{{ x.proprietaire }}</b> / <span class="mono">{{ x.numeroCadastral || '—' }}</span></span>
                      <span class="repere mono">{{ x.nature === 'DOSSIER' ? 'f° ' + x.folio : (x.division ? 'Div. ' + x.division : '') }}</span>
                      <span class="doux mono">{{ x.cote }}</span>
                      @if (x.statut === 'SORTI') { <span class="badge alerte">Sorti</span> } @else { <span></span> }
                    </a>
                  } @empty { <div class="doux">Classeur vide.</div> }
                </div>
              </div>
            }
          } @else {
            <div class="carte vide grand"><i class="bi bi-bookshelf"></i> Choisissez une étagère à gauche pour voir son plan.</div>
          }
        </section>
      </div>
    } @else {
      <div class="carte sans-pad">
        <p class="aide pad-s"><i class="bi bi-info-circle"></i> Les fiches parcellaires sont rangées par division. Créez ici les divisions utilisées par les archivistes ;
          on choisit la division au moment de ranger chaque fiche. Un classeur peut aussi être réservé à une division.</p>
        <table class="tableau">
          <thead><tr><th>Code</th><th>Libellé</th><th>Description</th><th class="droite">Fiches</th><th>État</th><th></th></tr></thead>
          <tbody>
            @for (dv of divisions(); track dv.id) {
              <tr><td class="mono"><b>{{ dv.code }}</b></td><td>{{ dv.libelle }}</td><td class="doux">{{ dv.description }}</td>
                <td class="droite">{{ dv.nombreFiches }}</td>
                <td>@if (dv.actif) { <span class="badge succes">Active</span> } @else { <span class="badge">Désactivée</span> }</td>
                <td class="droite">@if (gestion) {
                  <button class="btn icone lien petit" (click)="modifierDivision(dv)"><i class="bi bi-pencil"></i></button>
                  <button class="btn icone lien petit" (click)="supprimerDivision(dv)"><i class="bi bi-trash"></i></button> }</td></tr>
            } @empty { <tr><td colspan="6" class="doux centre">Aucune division. Exemple : A – Division A.</td></tr> }
          </tbody>
        </table>
      </div>
    }

    @if (edition(); as ed) {
      <div class="voile">
        <div class="modale">
          <div class="modale-entete"><h2>{{ titreEdition() }}</h2>
            <button class="btn icone lien" (click)="edition.set(null)"><i class="bi bi-x-lg"></i></button></div>
          <div class="modale-corps">
            @switch (ed.type) {
              @case ('bloc') {
                <div class="grille g2">
                  <div class="champ"><label>Numéro du bloc <span class="requis">*</span></label><input [(ngModel)]="$any(ed).code" class="mono" placeholder="1" /></div>
                  <div class="champ"><label>Libellé <span class="requis">*</span></label><input [(ngModel)]="$any(ed).libelle" placeholder="Bloc 1" /></div>
                  <div class="champ span2"><label>Localisation</label><input [(ngModel)]="$any(ed).localisation" placeholder="Bâtiment principal, aile gauche" /></div>
                  <div class="champ span2"><label>Description</label><input [(ngModel)]="$any(ed).description" /></div>
                  <label class="case"><input type="checkbox" [(ngModel)]="$any(ed).actif" /> Actif</label>
                </div>
              }
              @case ('magasin') {
                <div class="grille g2">
                  <div class="champ"><label>Bloc</label><select [(ngModel)]="$any(ed).blocId">@for (b of blocs(); track b.id) { <option [ngValue]="b.id">Bloc {{ b.code }} – {{ b.libelle }}</option> }</select></div>
                  <div class="champ"><label>Numéro du magasin <span class="requis">*</span></label><input [(ngModel)]="$any(ed).code" class="mono" placeholder="1" /></div>
                  <div class="champ span2"><label>Ce qu'on y range</label>
                    <div class="vocations">
                      @for (v of vocations; track v.code) {
                        <button type="button" class="voc" [class.choisie]="$any(ed).vocation === v.code" (click)="$any(ed).vocation = v.code"><i class="bi" [class]="'bi ' + v.icone"></i> {{ v.libelle }}</button>
                      }
                    </div>
                    <small class="doux">Indicatif : le logiciel conseille ce magasin au moment du rangement, l'archiviste reste libre.</small></div>
                  <div class="champ span2"><label>Libellé</label><input [(ngModel)]="$any(ed).libelle" placeholder="ex. Magasin des duplicatas" /></div>
                  <div class="champ span2"><label>Description</label><input [(ngModel)]="$any(ed).description" /></div>
                  <label class="case"><input type="checkbox" [(ngModel)]="$any(ed).actif" /> Actif</label>
                </div>
              }
              @case ('etagere') {
                <div class="grille g2">
                  <div class="champ span2"><label>Magasin</label><select [(ngModel)]="$any(ed).magasinId">
                    @for (m of tousMagasins(); track m.m.id) { <option [ngValue]="m.m.id">Bloc {{ m.b.code }} › Magasin {{ m.m.code }} ({{ m.m.vocationLibelle }})</option> }</select></div>
                  <div class="champ"><label>Code <span class="requis">*</span></label><input [(ngModel)]="$any(ed).code" class="mono" placeholder="E01" /></div>
                  <div class="champ"><label>Nombre de niveaux <span class="requis">*</span></label><input type="number" min="1" max="20" [(ngModel)]="$any(ed).nombreNiveaux" /></div>
                  <div class="champ span2"><label>Libellé</label><input [(ngModel)]="$any(ed).libelle" placeholder="ex. Vol. E DXLVI" /></div>
                  <div class="champ span2"><label>Description</label><input [(ngModel)]="$any(ed).description" /></div>
                  <label class="case"><input type="checkbox" [(ngModel)]="$any(ed).actif" /> Active</label>
                </div>
              }
              @case ('classeur') {
                <div class="grille g2">
                  <div class="champ"><label>Code <span class="requis">*</span></label><input [(ngModel)]="$any(ed).code" class="mono" /></div>
                  <div class="champ"><label>Capacité <span class="requis">*</span></label><input type="number" min="1" [(ngModel)]="$any(ed).capacite" /></div>
                  <div class="champ"><label>Niveau <span class="requis">*</span></label><input type="number" min="1" [(ngModel)]="$any(ed).niveau" /></div>
                  <div class="champ"><label>Rang sur le niveau <span class="requis">*</span></label><input type="number" min="1" [(ngModel)]="$any(ed).rang" /></div>
                  <div class="champ span2"><label>Repère écrit au dos</label><input [(ngModel)]="$any(ed).libelle" placeholder="ex. Folios 1 à 50 · A – C" /></div>
                  <div class="champ span2"><label>Réservé à une division (fiches parcellaires)</label>
                    <select [(ngModel)]="$any(ed).divisionId"><option [ngValue]="null">— Aucune —</option>
                      @for (dv of divisions(); track dv.id) { <option [ngValue]="dv.id">{{ dv.code }} – {{ dv.libelle }}</option> }</select></div>
                  <label class="case"><input type="checkbox" [(ngModel)]="$any(ed).actif" /> Actif</label>
                </div>
              }
              @case ('generer') {
                <p class="doux">Crée les classeurs manquants sur <b>chaque niveau</b> de l'étagère. Codes : <span class="mono">BLOC-MAGASIN-ÉTAGÈRE-N(niveau)-C(rang)</span>,
                  ex. <span class="mono">1-2-E01-N2-C04</span>. Les classeurs existants ne sont pas modifiés.</p>
                <div class="grille g2">
                  <div class="champ"><label>Classeurs par niveau</label><input type="number" min="1" max="50" [(ngModel)]="$any(ed).classeursParNiveau" /></div>
                  <div class="champ"><label>Capacité de chaque classeur</label><input type="number" min="1" [(ngModel)]="$any(ed).capacite" /></div>
                </div>
              }
              @case ('division') {
                <div class="grille g2">
                  <div class="champ"><label>Code <span class="requis">*</span></label><input [(ngModel)]="$any(ed).code" class="mono" placeholder="A" /></div>
                  <div class="champ"><label>Libellé <span class="requis">*</span></label><input [(ngModel)]="$any(ed).libelle" placeholder="Division A" /></div>
                  <div class="champ span2"><label>Description</label><input [(ngModel)]="$any(ed).description" placeholder="ex. communes, quartiers couverts" /></div>
                  <label class="case"><input type="checkbox" [(ngModel)]="$any(ed).actif" /> Active</label>
                </div>
              }
            }
          </div>
          <div class="modale-pied">
            <button class="btn" (click)="edition.set(null)">Annuler</button>
            <button class="btn primaire" (click)="enregistrer()">Enregistrer</button>
          </div>
        </div>
      </div>
    }`,
  styles: [`
    .guide { display:flex; align-items:center; gap:.6rem; flex-wrap:wrap; padding:.7rem 1rem; margin-bottom:.8rem; font-size:.8rem; color:var(--texte-doux);
      > div { display:flex; gap:.4rem; align-items:center; } b { color:var(--texte); } > i { color:#cbd5e1; }
      .n { width:20px; height:20px; border-radius:50%; background:var(--primaire); color:#fff; display:inline-flex; align-items:center; justify-content:center; font-size:.7rem; } }
    .onglets-page { display:flex; gap:.3rem; margin-bottom:.8rem; border-bottom:1px solid var(--bord);
      button { border:none; background:none; padding:.55rem .9rem; cursor:pointer; font-family:inherit; font-size:.86rem; color:var(--texte-doux); border-bottom:2px solid transparent; display:flex; gap:.4rem; align-items:center; }
      button.actif { color:var(--primaire); border-bottom-color:var(--primaire); font-weight:600; } }
    .corps { display:grid; grid-template-columns: 360px 1fr; gap:1rem; align-items:start; }
    .bloc { padding:.8rem; margin-bottom:.8rem; display:flex; flex-direction:column; gap:.35rem; &.inactif { opacity:.6; } }
    .plier { display:flex; gap:.3rem; justify-content:flex-end; margin-bottom:.4rem; }
    .cliquable { cursor:pointer; border-radius:8px; &:hover { background:#f1f5f9; } }
    .fleche { font-size:.8rem !important; color:#94a3b8 !important; width:14px; }
    .bloc-entete { display:flex; gap:.6rem; align-items:center; > i { font-size:1.4rem; color:var(--primaire); } > div { flex:1; display:flex; flex-direction:column; } small { color:var(--texte-doux); font-size:.75rem; } }
    .jauge { height:6px; background:#e2e8f0; border-radius:3px; overflow:hidden; span { display:block; height:100%; background:#84cc16; } }
    .magasin { border:1px solid var(--bord); border-radius:10px; padding:.5rem; margin-top:.35rem; display:flex; flex-direction:column; gap:.3rem; background:#fafbfc; &.inactif { opacity:.6; } }
    .magasin-entete { display:flex; gap:.45rem; align-items:center; > i { font-size:1.1rem; color:#2f6aa6; } > div { flex:1; display:flex; flex-direction:column; line-height:1.15; }
      b { font-size:.86rem; } small { font-size:.7rem; color:var(--texte-doux); } }
    .vocation { font-size:.64rem; border-radius:10px; padding:.05rem .45rem; background:#e2e8f0; color:#334155; white-space:nowrap; }
    .v-dossiers { background:#dcfce7; color:#166534; } .v-duplicatas { background:#fee2e2; color:#991b1b; } .v-fiches_parcellaires { background:#e0f2fe; color:#075985; }
    .v-fiches_propriete { background:#ede9fe; color:#5b21b6; } .v-fiches_facturier { background:#fef3c7; color:#92400e; }
    .etagere { display:flex; align-items:center; gap:.45rem; border:1px solid var(--bord); background:#fff; border-radius:8px; padding:.4rem .55rem; cursor:pointer;
      font-family:inherit; font-size:.82rem; text-align:left; small { color:var(--texte-doux); font-size:.7rem; }
      &:hover { background:#f8fafc; } &.actif { border-color:var(--primaire); background:var(--primaire-clair); } }
    .compte { margin-left:auto; font-size:.7rem; background:#e2e8f0; border-radius:10px; padding:0 .45rem; }
    .ajout { align-self:flex-start; } .ajout-magasin { align-self:flex-start; margin-top:.3rem; }
    .vide { padding:1.5rem; color:var(--texte-doux); text-align:center; display:flex; flex-direction:column; gap:.5rem; align-items:center; i { font-size:2rem; color:#cbd5e1; } }
    .vide.grand { padding:4rem 1rem; }
    .mb { margin-bottom:.7rem; } .mt { margin-top:1rem; } .pad-s { padding:.8rem 1rem 0; } .sans-pad { padding:0; overflow:auto; }
    .contenu { display:flex; flex-direction:column; gap:.15rem; max-height:420px; overflow:auto; }
    .ligne-contenu { display:grid; grid-template-columns: 34px 170px 1fr 80px auto 60px; gap:.5rem; align-items:center; padding:.32rem .4rem; border-radius:6px; color:var(--texte); font-size:.83rem;
      &:hover { background:#f1f5f9; } .ordre { font-family:ui-monospace,monospace; color:var(--texte-doux); font-size:.75rem; text-align:right; }
      .repere { font-size:.76rem; color:var(--primaire); font-weight:600; } }
    .nature { justify-self:start; font-size:.72rem; border-radius:10px; padding:.05rem .5rem; background:#dcfce7; color:#166534; white-space:nowrap; }
    .n-duplicata { background:#fee2e2; color:#991b1b; } .n-fiche_parcellaire { background:#e0f2fe; color:#075985; }
    .n-fiche_propriete { background:#ede9fe; color:#5b21b6; } .n-fiche_facturier { background:#fef3c7; color:#92400e; }
    .dos { display:flex; gap:.5rem; align-items:center; background:#f8fafc; border:1px solid var(--bord); border-radius:8px; padding:.5rem .7rem; margin-bottom:.7rem;
      label { font-size:.8rem; font-weight:600; white-space:nowrap; color:var(--primaire-fonce); } input { flex:1; } }
    .vocations { display:flex; flex-wrap:wrap; gap:.35rem; margin-bottom:.2rem; }
    .voc { border:1px solid var(--bord); background:#fff; border-radius:16px; padding:.3rem .65rem; font-family:inherit; font-size:.78rem; cursor:pointer; display:flex; gap:.3rem; align-items:center;
      &.choisie { border-color:var(--primaire); background:var(--primaire-clair); color:var(--primaire); font-weight:600; } }
    .case { display:flex; gap:.4rem; align-items:center; }
    @media (max-width: 1000px) { .corps { grid-template-columns: 1fr; } }
  `]
})
export class EmplacementsComponent implements OnInit {
  private service = inject(ArchiveService);
  private toast = inject(ToastService);
  private dialogue = inject(DialogueService);
  gestion = inject(AuthService).aPermission('ARCHIVE_EMPLACEMENT_MANAGE');
  vocations = VOCATIONS;

  vue = signal<'emplacements' | 'divisions'>('emplacements');
  blocs = signal<BlocNoeud[]>([]);
  divisions = signal<DivisionArchive[]>([]);
  etagereId = signal<number | null>(null);
  classeur = signal<ClasseurNoeud | null>(null);
  contenu = signal<ContenuClasseur[]>([]);
  edition = signal<Edition | null>(null);

  private toutesEtageres = computed(() => this.blocs().flatMap(b => b.magasins.flatMap(m => m.etageres.map(e => ({ b, m, e })))));
  etagereCourante = computed(() => this.toutesEtageres().find(x => x.e.id === this.etagereId())?.e ?? null);
  cheminEtagere = computed(() => { const x = this.toutesEtageres().find(y => y.e.id === this.etagereId()); return x ? `Bloc ${x.b.code} › Magasin ${x.m.code}` : ''; });
  tousMagasins = computed(() => this.blocs().flatMap(b => b.magasins.map(m => ({ b, m }))));

  /** Blocs et magasins dépliés (« b12 », « m7 »), retenus d'une visite à l'autre. */
  ouverts = signal<Set<string>>(lireOuverts());

  ngOnInit(): void { this.charger(); this.chargerDivisions(); }

  estOuvert(cle: string): boolean { return this.ouverts().has(cle); }

  basculer(cle: string): void {
    const s = new Set(this.ouverts());
    if (s.has(cle)) s.delete(cle); else s.add(cle);
    this.memoriser(s);
  }

  toutOuvrir(): void { this.memoriser(new Set(this.blocs().flatMap(b => ['b' + b.id, ...b.magasins.map(m => 'm' + m.id)]))); }
  toutReplier(): void { this.memoriser(new Set()); }

  private memoriser(s: Set<string>): void {
    this.ouverts.set(s);
    try { localStorage.setItem('emplacements.ouverts', JSON.stringify([...s])); } catch { /* stockage indisponible */ }
  }

  charger(): void {
    this.service.emplacements().subscribe(d => {
      this.blocs.set(d);
      const c = this.classeur();
      if (c) {
        const n = this.toutesEtageres().flatMap(x => x.e.classeurs).find(x => x.id === c.id) ?? null;
        this.classeur.set(n);
        if (n) this.service.contenuClasseur(n.id).subscribe(l => this.contenu.set(l));
      }
    });
  }

  chargerDivisions(): void { this.service.divisions().subscribe(d => this.divisions.set(d)); }

  choisirEtagere(id: number): void { this.etagereId.set(id); this.classeur.set(null); }

  repere = '';

  /** Modifie seulement le repère au dos du classeur sélectionné. */
  enregistrerRepere(e: EtagereNoeud, c: ClasseurNoeud): void {
    this.service.enregistrerClasseur(c.id, { etagereId: e.id, code: c.code, niveau: c.niveau, rang: c.rang, capacite: c.capacite,
      libelle: this.repere.trim(), divisionId: c.divisionId, actif: c.actif }).subscribe({
      next: () => { this.toast.succes(`Repère du classeur ${c.code} enregistré`); this.charger(); },
      error: async x => this.toast.erreur(await messageErreur(x))
    });
  }

  choisirClasseur(c: ClasseurNoeud): void {
    this.repere = c.libelle ?? '';
    this.classeur.set(c);
    this.service.contenuClasseur(c.id).subscribe(l => this.contenu.set(l));
  }

  taux(n: number, c: number): number { return c ? Math.min(100, Math.round(n / c * 100)) : 0; }
  iconeVocation(v: string): string { return infoVocation(v)?.icone ?? 'bi-door-closed'; }
  iconeNature(n: string): string { return n === 'DOSSIER' ? 'bi-folder2' : infoElement(n)?.icone ?? 'bi-file-earmark'; }

  titreEdition(): string {
    const e = this.edition();
    if (!e) return '';
    if (e.type === 'generer') return 'Créer les classeurs de l\'étagère';
    const noms = { bloc: ['Nouveau bloc', 'Modifier le bloc'], magasin: ['Nouveau magasin', 'Modifier le magasin'], etagere: ['Nouvelle étagère', 'Modifier l\'étagère'],
      classeur: ['Nouveau classeur', 'Modifier le classeur'], division: ['Nouvelle division', 'Modifier la division'] };
    return noms[e.type][e.id ? 1 : 0];
  }

  nouveauBloc(): void {
    const n = this.blocs().length + 1;
    this.edition.set({ type: 'bloc', id: null, code: String(n), libelle: 'Bloc ' + n, localisation: '', description: '', actif: true });
  }
  modifierBloc(b: BlocNoeud): void {
    this.edition.set({ type: 'bloc', id: b.id, code: b.code, libelle: b.libelle, localisation: b.localisation ?? '', description: b.description ?? '', actif: b.actif });
  }
  nouveauMagasin(b: BlocNoeud): void {
    this.edition.set({ type: 'magasin', id: null, blocId: b.id, code: String(b.magasins.length + 1), libelle: '', vocation: 'DOSSIERS', description: '', actif: true });
  }
  modifierMagasin(b: BlocNoeud, m: MagasinNoeud): void {
    this.edition.set({ type: 'magasin', id: m.id, blocId: b.id, code: m.code, libelle: m.libelle ?? '', vocation: m.vocation, description: m.description ?? '', actif: m.actif });
  }
  nouvelleEtagere(m: MagasinNoeud): void {
    this.edition.set({ type: 'etagere', id: null, magasinId: m.id, code: 'E' + String(m.etageres.length + 1).padStart(2, '0'), libelle: '', nombreNiveaux: 5, description: '', actif: true });
  }
  modifierEtagere(e: EtagereNoeud): void {
    const x = this.toutesEtageres().find(y => y.e.id === e.id)!;
    this.edition.set({ type: 'etagere', id: e.id, magasinId: x.m.id, code: e.code, libelle: e.libelle ?? '', nombreNiveaux: e.nombreNiveaux, description: e.description ?? '', actif: e.actif });
  }
  nouveauClasseur(e: EtagereNoeud): void {
    const x = this.toutesEtageres().find(y => y.e.id === e.id)!;
    const rang = Math.max(0, ...e.classeurs.filter(c => c.niveau === 1).map(c => c.rang)) + 1;
    this.edition.set({ type: 'classeur', id: null, etagereId: e.id, code: `${x.b.code}-${x.m.code}-${e.code}-N1-C${String(rang).padStart(2, '0')}`,
      niveau: 1, rang, capacite: 50, libelle: '', divisionId: null, actif: true });
  }
  modifierClasseur(e: EtagereNoeud, c: ClasseurNoeud): void {
    this.edition.set({ type: 'classeur', id: c.id, etagereId: e.id, code: c.code, niveau: c.niveau, rang: c.rang, capacite: c.capacite, libelle: c.libelle ?? '', divisionId: c.divisionId, actif: c.actif });
  }
  generer(e: EtagereNoeud): void { this.edition.set({ type: 'generer', etagereId: e.id, classeursParNiveau: 6, capacite: 50 }); }
  nouvelleDivision(): void {
    const lettre = String.fromCharCode(65 + Math.min(25, this.divisions().length));
    this.edition.set({ type: 'division', id: null, code: lettre, libelle: 'Division ' + lettre, description: '', actif: true });
  }
  modifierDivision(d: DivisionArchive): void {
    this.edition.set({ type: 'division', id: d.id, code: d.code, libelle: d.libelle, description: d.description ?? '', actif: d.actif });
  }

  enregistrer(): void {
    const e = this.edition()!;
    const fin = { next: (r: { message: string }) => { this.toast.succes(r.message); this.edition.set(null); this.charger(); this.chargerDivisions(); },
                  error: async (x: unknown) => this.toast.erreur(await messageErreur(x)) };
    switch (e.type) {
      case 'bloc': this.service.enregistrerBloc(e.id, e).subscribe(fin); break;
      case 'magasin': this.service.enregistrerMagasin(e.id, e).subscribe(fin); break;
      case 'etagere': this.service.enregistrerEtagere(e.id, e).subscribe(fin); break;
      case 'classeur': this.service.enregistrerClasseur(e.id, e).subscribe(fin); break;
      case 'generer': this.service.genererClasseurs(e.etagereId, e.classeursParNiveau, e.capacite).subscribe(fin); break;
      case 'division': this.service.enregistrerDivision(e.id, e).subscribe(fin); break;
    }
  }

  private async supprimerAvec(titre: string, texte: string, appel: () => ReturnType<ArchiveService['supprimerBloc']>, apres?: () => void): Promise<void> {
    if (!await this.dialogue.confirmer(titre, texte, 'Supprimer', true)) return;
    appel().subscribe({ next: r => { this.toast.succes(r.message); apres?.(); this.charger(); this.chargerDivisions(); }, error: async x => this.toast.erreur(await messageErreur(x)) });
  }
  supprimerBloc(b: BlocNoeud): void { this.supprimerAvec('Supprimer le bloc', `Supprimer le Bloc ${b.code} ? Il doit être sans magasin.`, () => this.service.supprimerBloc(b.id)); }
  supprimerMagasin(m: MagasinNoeud): void { this.supprimerAvec('Supprimer le magasin', `Supprimer le Magasin ${m.code} ? Il doit être sans étagère.`, () => this.service.supprimerMagasin(m.id)); }
  supprimerEtagere(e: EtagereNoeud): void {
    this.supprimerAvec('Supprimer l\'étagère', `Supprimer l'étagère ${e.code} ? Elle doit être sans classeur.`, () => this.service.supprimerEtagere(e.id), () => this.etagereId.set(null));
  }
  supprimerClasseur(c: ClasseurNoeud): void {
    this.supprimerAvec('Supprimer le classeur', `Supprimer le classeur ${c.code} ? Il doit être vide.`, () => this.service.supprimerClasseur(c.id), () => this.classeur.set(null));
  }
  supprimerDivision(d: DivisionArchive): void {
    this.supprimerAvec('Supprimer la division', `Supprimer la division ${d.code} ? Si des fiches l'utilisent, désactivez-la plutôt.`, () => this.service.supprimerDivision(d.id));
  }
}

function lireOuverts(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem('emplacements.ouverts') ?? '[]')); } catch { return new Set(); }
}
