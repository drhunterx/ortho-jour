// Choix de la fiche de chaque jour. Aucun accès réseau : tout se calcule dans le téléphone.
export const cle = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const plusJours = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);

// plan = { "2026-12-26": "id-fiche" }. Le passé et aujourd'hui ne bougent jamais ; le futur est recalculé.
export function planifier(base, ancien, maintenant, nbJours) {
  const ids = new Set(base.fiches.map(f => f.id));
  const auj = cle(maintenant);
  const plan = {}, derniere = {};
  for (const [d, id] of Object.entries(ancien || {}).sort()) {
    if (d <= auj && ids.has(id)) { plan[d] = id; derniere[id] = d; }
  }
  for (let i = 0; i <= nbJours; i++) {
    const date = plusJours(maintenant, i), d = cle(date);
    if (plan[d]) continue;
    const themes = base.themes.filter(t => t.jour === date.getDay()).map(t => t.id);
    const duTheme = base.fiches.filter(f => themes.includes(f.theme));
    const nouvelle = duTheme.find(f => !derniere[f.id]) || base.fiches.find(f => !derniere[f.id]);
    const plusAncienne = l => [...l].sort((a, b) => derniere[a.id] < derniere[b.id] ? -1 : 1)[0];
    const choix = nouvelle || plusAncienne(duTheme.length ? duTheme : base.fiches);
    plan[d] = choix.id; derniere[choix.id] = d;
  }
  return plan;
}

// Refuse un fichier abîmé plutôt que d'écraser le stock du téléphone.
export function verifier(b) {
  const err = m => { throw new Error(m); };
  if (!b || !Number.isInteger(b.version)) err('numéro de version absent');
  if (!Array.isArray(b.themes) || !b.themes.length) err('thèmes absents');
  if (!Array.isArray(b.fiches) || !b.fiches.length) err('aucune fiche');
  const th = new Set(b.themes.map(t => t.id)), vus = new Set();
  for (const f of b.fiches) {
    for (const k of ['id', 'theme', 'titre', 'essentiel', 'piege', 'question', 'reponse', 'source'])
      if (typeof f[k] !== 'string' || !f[k].trim()) err(`champ « ${k} » manquant (${f.id || '?'})`);
    if (!Array.isArray(f.points) || !f.points.every(p => typeof p === 'string')) err(`points invalides (${f.id})`);
    if (!th.has(f.theme)) err(`thème inconnu (${f.id})`);
    if (vus.has(f.id)) err(`identifiant en double (${f.id})`);
    vus.add(f.id);
  }
  return b;
}
