import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { App } from '@capacitor/app';
import { cle, plusJours, planifier, verifier, apprendre, noter, aReviser, prochaineRevision, suivante } from './plan.js';

const HORIZON = 60; // jours de notifications programmés d'avance
const natif = Capacitor.isNativePlatform();
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* stockage indisponible */ } };

let base, etat = Object.assign({ plan: {}, lues: [], favoris: [], revisions: {}, heure: '07:30', notif: false, sync: null }, lire('etat', {}));
let filtre = '', cherche = '', message = '', avis = '';
const sauver = () => ecrire('etat', etat);
const $ = id => document.getElementById(id);
const el = (tag, attr = {}, ...enf) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : v === true ? e.setAttribute(k, '') : v !== false && v != null && e.setAttribute(k, v);
  e.append(...enf.flat().filter(x => x != null && x !== false));
  return e;
};
const fiche = id => base.fiches.find(f => f.id === id);
const theme = f => base.themes.find(t => t.id === f.theme).nom;
const bascule = (liste, id) => { const i = etat[liste].indexOf(id); i < 0 ? etat[liste].push(id) : etat[liste].splice(i, 1); sauver(); };

// ---------- Vues
const ids = () => base.fiches.map(f => f.id);
const aRevoir = () => aReviser(etat.revisions, ids(), new Date());
const jourLong = d => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }).format(d);

// « Marquer comme lu » : la fiche entre en révision, puis on passe à la suivante non lue.
function marquer(f, ordre) {
  if (!etat.lues.includes(f.id)) etat.lues.push(f.id);
  etat.revisions = apprendre(etat.revisions, f.id, new Date());
  sauver();
  allerSuivante(f, ordre);
}
function allerSuivante(f, ordre) {
  const s = suivante(ordre, f.id, etat.lues);
  if (!s || etat.lues.includes(s)) avis = 'Toutes les fiches de la liste sont lues. Le mode Révision les ramènera au bon moment.';
  if (s) location.hash = '#/fiche/' + s; else afficher();
}
function oublier(f) {
  bascule('lues', f.id);
  const { [f.id]: _, ...reste } = etat.revisions; etat.revisions = reste;
  sauver(); afficher();
}

// mode : { ordre } pour la lecture, { revision: true } pour le mode révision.
function carte(f, surtitre, mode = { ordre: ids() }) {
  const fav = etat.favoris.includes(f.id);
  const lue = etat.lues.includes(f.id);
  const reponse = el('p', { class: 'reponse', hidden: true }, f.reponse);
  const bouton = el('button', { class: 'plein', onclick: () => { reponse.hidden = false; bouton.remove(); } }, 'Voir la réponse');
  const etoile = el('button', { class: 'etoile', 'aria-pressed': String(fav), 'aria-label': 'Favori', onclick: () => {
    bascule('favoris', f.id); etoile.setAttribute('aria-pressed', String(etat.favoris.includes(f.id)));
    etoile.textContent = etat.favoris.includes(f.id) ? '★' : '☆';
  } }, fav ? '★' : '☆');
  const actions = mode.revision
    ? el('section', { class: 'actions' }, el('h2', {}, 'Vous vous en souveniez ?'),
        el('div', { class: 'deux' },
          el('button', { class: 'plein second', onclick: () => noterFiche(f, false) }, 'À revoir'),
          el('button', { class: 'plein', onclick: () => noterFiche(f, true) }, 'Je savais')))
    : el('section', { class: 'actions' },
        lue ? el('button', { class: 'plein', onclick: () => allerSuivante(f, mode.ordre) }, 'Fiche suivante →')
            : el('button', { class: 'plein', onclick: () => marquer(f, mode.ordre) }, 'Marquer comme lu'),
        lue && el('p', { class: 'note' }, 'Lue. ', el('button', { class: 'lien', onclick: () => oublier(f) }, 'Remettre en non lue')));
  return el('article', {},
    el('div', { class: 'tete' }, el('p', { class: 'theme' }, surtitre || theme(f)), etoile),
    el('h1', {}, f.titre),
    el('p', { class: 'essentiel' }, f.essentiel),
    el('ul', { class: 'points' }, f.points.map(p => el('li', {}, p))),
    el('section', { class: 'piege' }, el('h2', {}, 'Piège'), el('p', {}, f.piege)),
    el('section', { class: 'question' }, el('h2', {}, lue && !mode.revision ? 'Question (déjà vue)' : 'Question'), el('p', {}, f.question), bouton, reponse),
    actions,
    el('footer', {}, el('p', {}, 'Source : ' + f.source),
      f.recherche && el('a', { href: 'https://pubmed.ncbi.nlm.nih.gov/?term=' + encodeURIComponent(f.recherche), target: '_blank', rel: 'noopener' }, 'Vérifier sur PubMed'),
      !f.relue && el('p', { class: 'arelire' }, 'Fiche rédigée avec une IA, pas encore relue par un médecin.')));
}
function noterFiche(f, su) {
  etat.revisions = noter(etat.revisions, f.id, su, new Date());
  if (!etat.lues.includes(f.id)) etat.lues.push(f.id);
  sauver(); afficher();
}
function semaine() {
  const auj = new Date(), dim = plusJours(auj, -auj.getDay());
  return el('ol', { class: 'rachis', id: 'rachis', 'aria-label': 'Fiches de la semaine' }, [...'DLMMJVS'].map((l, i) => {
    const d = cle(plusJours(dim, i)), id = etat.plan[d], passe = d <= cle(auj);
    const etatJ = passe && id && etat.lues.includes(id) ? 'lu' : '';
    return el('li', { class: etatJ, 'aria-current': d === cle(auj) ? 'date' : null },
      passe && id ? el('a', { href: '#/fiche/' + id, 'aria-label': cle(plusJours(dim, i)) + (etatJ ? ', lue' : ', à lire') }, l) : el('span', {}, l));
  }));
}
const majSemaine = () => $('rachis')?.replaceWith(semaine());

const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const filtrees = () => base.fiches.filter(f => (!filtre || (filtre === 'favoris' ? etat.favoris.includes(f.id) : f.theme === filtre))
  && norm([f.titre, f.essentiel, ...f.points, f.piege].join(' ')).includes(norm(cherche)));

const vues = {
  jour() {
    const f = fiche(etat.plan[cle(new Date())]);
    const n = aRevoir().length;
    return [semaine(), !etat.notif && natif && el('button', { class: 'invite', onclick: activer }, `Recevoir la fiche chaque jour à ${etat.heure}`),
      n > 0 && el('a', { class: 'invite', href: '#/revision' }, n > 1 ? `${n} fiches à réviser aujourd'hui` : '1 fiche à réviser aujourd\'hui'),
      avis && el('p', { role: 'status', class: 'note' }, avis),
      carte(f, `${jourLong(new Date())} · ${theme(f)}`)];
  },
  fiche(id) {
    const f = fiche(id);
    if (!f) return [el('p', {}, 'Cette fiche n\'existe plus.')];
    // La suivante suit la liste affichée (thème, favoris, recherche) quand la fiche en fait partie.
    const liste = filtrees().map(x => x.id), ordre = liste.includes(id) ? liste : ids();
    return [el('a', { class: 'retour', href: '#/fiches' }, '← Toutes les fiches'), avis && el('p', { role: 'status', class: 'note' }, avis), carte(f, null, { ordre })];
  },
  revision() {
    const dues = aRevoir();
    if (dues.length) {
      const f = fiche(dues[0]);
      return [el('h1', {}, 'Révision'),
        el('p', { class: 'note' }, dues.length > 1 ? `Encore ${dues.length} fiches aujourd'hui.` : 'Dernière fiche pour aujourd\'hui.'),
        carte(f, theme(f), { revision: true })];
    }
    const pro = prochaineRevision(etat.revisions, ids(), new Date());
    return [el('h1', {}, 'Révision'),
      el('section', { class: 'bloc' },
        el('h2', {}, 'Rien à revoir aujourd\'hui'),
        el('p', {}, pro ? `Prochaine révision le ${jourLong(new Date(pro.d + 'T12:00'))} (${pro.n > 1 ? pro.n + ' fiches' : '1 fiche'}).`
          : 'Marquez des fiches comme lues : elles reviendront ici pour les retenir.')),
      el('p', { class: 'note' }, 'Une fiche lue revient 3 jours plus tard. Chaque « Je savais » l\'espace davantage (7, 14, 30 puis 60 jours). « À revoir » la ramène le lendemain.')];
  },
  fiches() {
    const liste = el('ul', { class: 'liste' });
    const remplir = () => {
      const r = filtrees();
      liste.replaceChildren(...(r.length ? r.map(f => el('li', {}, el('a', { href: '#/fiche/' + f.id }, el('strong', {}, f.titre),
        el('span', {}, theme(f) + (etat.lues.includes(f.id) ? ' · lue' : '') + (etat.favoris.includes(f.id) ? ' · ★' : ''))))) : [el('li', { class: 'vide' }, 'Aucune fiche ne correspond.')]));
    };
    const choix = el('select', { 'aria-label': 'Thème', onchange: e => { filtre = e.target.value; remplir(); } },
      el('option', { value: '' }, 'Tous les thèmes'), el('option', { value: 'favoris' }, 'Mes favoris'), base.themes.map(t => el('option', { value: t.id }, t.nom)));
    choix.value = filtre;
    remplir();
    return [el('h1', {}, `${base.fiches.length} fiches`), el('div', { class: 'outils' },
      el('input', { type: 'search', placeholder: 'Rechercher', 'aria-label': 'Rechercher', value: cherche, oninput: e => { cherche = e.target.value; remplir(); } }), choix), liste];
  },
  reglages() {
    const vues = new Set(Object.entries(etat.plan).filter(([d]) => d <= cle(new Date())).map(([, id]) => id));
    const reste = base.fiches.filter(f => !vues.has(f.id)).length;
    return [el('h1', {}, 'Réglages'),
      el('section', { class: 'bloc' }, el('h2', {}, 'Notification quotidienne'),
        el('label', {}, 'Heure', el('input', { type: 'time', value: etat.heure, onchange: e => { if (e.target.value) { etat.heure = e.target.value; sauver(); programmer(); } } })),
        natif ? el('button', { class: 'plein', onclick: () => etat.notif ? desactiver() : activer() }, etat.notif ? 'Désactiver' : 'Activer') : el('p', {}, 'Disponible dans l\'application installée.')),
      el('section', { class: 'bloc' }, el('h2', {}, 'Nouvelles fiches'),
        el('p', {}, `Version ${base.version} du ${base.maj}. ${reste ? `Encore ${reste} fiches jamais envoyées.` : 'Toutes les fiches ont été envoyées : révision en cours.'}`),
        el('p', {}, etat.sync ? 'Dernière vérification : ' + new Date(etat.sync).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : 'Jamais vérifié en ligne.'),
        el('button', { class: 'plein', onclick: () => synchroniser(true) }, 'Chercher maintenant'),
        el('p', { role: 'status', id: 'message' }, message)),
      el('p', { class: 'note' }, 'Outil de révision. Il ne remplace ni les recommandations en vigueur, ni l\'avis d\'un senior, ni les protocoles de votre service.')];
  }
};
function afficher() {
  const [, vue = 'jour', arg] = (location.hash || '#/jour').split('/');
  const v = vues[vue] ? vue : 'jour';
  $('contenu').replaceChildren(...vues[v](arg && decodeURIComponent(arg)).filter(Boolean));
  avis = '';
  const n = aRevoir().length, lienRev = document.querySelector('nav [data-vue="revision"]');
  if (lienRev) { lienRev.textContent = n ? `Révision (${n})` : 'Révision'; lienRev.setAttribute('aria-label', n ? `Révision, ${n} à revoir` : 'Révision'); }
  document.querySelectorAll('nav a').forEach(a => a.dataset.vue === (v === 'fiche' ? 'fiches' : v) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  scrollTo(0, 0);
}
const dire = m => { message = m; if ($('message')) $('message').textContent = m; };

// ---------- Notifications (programmées dans le téléphone, sans internet)
async function programmer() {
  if (!natif || !etat.notif) return;
  try {
    const deja = await LocalNotifications.getPending();
    if (deja.notifications.length) await LocalNotifications.cancel({ notifications: deja.notifications.map(n => ({ id: n.id })) });
    const [h, m] = etat.heure.split(':').map(Number), notifications = [];
    for (let i = 0; i <= HORIZON; i++) {
      const j = plusJours(new Date(), i), d = cle(j), f = fiche(etat.plan[d]);
      const at = new Date(j.getFullYear(), j.getMonth(), j.getDate(), h, m);
      if (f && at > new Date()) notifications.push({ id: Number(d.replaceAll('-', '')), title: f.titre, body: f.essentiel, channelId: 'fiche', schedule: { at, allowWhileIdle: true }, extra: { fiche: f.id } });
    }
    await LocalNotifications.schedule({ notifications });
  } catch (e) { dire('Notifications non programmées : ' + e.message); }
}
async function activer() {
  const p = await LocalNotifications.requestPermissions();
  if (p.display !== 'granted') { dire('Autorisez les notifications dans les réglages Android, puis réessayez.'); location.hash = '#/reglages'; return afficher(); }
  etat.notif = true; sauver(); await programmer(); afficher();
}
async function desactiver() {
  etat.notif = false; sauver();
  const p = await LocalNotifications.getPending();
  if (p.notifications.length) await LocalNotifications.cancel({ notifications: p.notifications.map(n => ({ id: n.id })) });
  afficher();
}

// ---------- Synchronisation (quand il y a du réseau)
async function synchroniser(manuel) {
  const url = window.ORTHO_CONFIG?.url;
  if (!url) { if (manuel) dire('Adresse des mises à jour non configurée dans cette version.'); return; }
  if (manuel) dire('Recherche…');
  const stop = new AbortController(), minuterie = setTimeout(() => stop.abort(), 15000);
  try {
    const r = await fetch(url, { cache: 'no-store', signal: stop.signal });
    if (!r.ok) throw new Error('réponse ' + r.status);
    const nv = verifier(await r.json()), neuf = nv.version > base.version;
    etat.sync = Date.now();
    if (neuf) { base = nv; ecrire('base', nv); replanifier(); await programmer(); }
    sauver();
    message = neuf ? 'Fiches mises à jour.' : 'Vous avez déjà la dernière version.';
    // Ne pas interrompre une lecture en cours : seul l'écran Réglages est redessiné.
    if (location.hash === '#/reglages') afficher();
  } catch (e) {
    if (manuel) dire(e instanceof TypeError || e.name === 'AbortError' ? 'Pas de connexion. Vos fiches restent disponibles.' : 'Mise à jour refusée, vos fiches sont conservées : ' + e.message);
  } finally { clearTimeout(minuterie); }
}
const replanifier = () => { etat.plan = planifier(base, etat.plan, new Date(), HORIZON); sauver(); };

// ---------- Démarrage
async function demarrer() {
  base = verifier(await (await fetch('fiches.json')).json());
  try { const s = verifier(lire('base', null)); if (s.version >= base.version) base = s; } catch { /* pas encore de version téléchargée */ }
  replanifier();
  // Fiches lues avant cette version : elles entrent en révision à partir d'aujourd'hui.
  for (const id of etat.lues) etat.revisions = apprendre(etat.revisions, id, new Date());
  sauver();
  if (natif) {
    await LocalNotifications.createChannel({ id: 'fiche', name: 'Fiche du jour', importance: 4 }).catch(() => {});
    LocalNotifications.addListener('localNotificationActionPerformed', a => { const id = a.notification.extra?.fiche; if (id) location.hash = '#/fiche/' + id; });
    let jour = cle(new Date());
    App.addListener('resume', () => { if (cle(new Date()) !== jour) { jour = cle(new Date()); replanifier(); programmer(); afficher(); } synchroniser(); });
  }
  addEventListener('hashchange', afficher);
  afficher(); programmer(); synchroniser();
}
demarrer().catch(e => { $('contenu').textContent = 'Impossible de démarrer : ' + e.message; });
