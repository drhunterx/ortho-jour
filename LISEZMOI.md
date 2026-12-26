# Ortho du jour

Application Android : une fiche d'orthopédie-traumatologie par jour, hors ligne, avec notification.
Les nouvelles fiches sont téléchargées quand le téléphone a du réseau.

## Installer (une seule fois)

1. Sur github.com, créer un dépôt **public** nommé `ortho-jour`, branche `main`.
2. Y déposer tout le contenu de ce dossier, **y compris le dossier `.github`**.
3. Onglet **Actions** : « Fabriquer l'APK » démarre. S'il ne démarre pas : *Run workflow*.
4. Une fois terminé, ouvrir la page **Releases** du dépôt depuis le téléphone et télécharger `ortho-du-jour.apk`.
5. Ouvrir le fichier et accepter l'installation depuis cette source.
6. Dans l'app, toucher « Recevoir la fiche chaque jour ».

## Ajouter ou corriger des fiches

Modifier `www/fiches.json` :
- ajouter les fiches à la fin de `fiches`, avec un `id` jamais utilisé ;
- **augmenter `version` de 1** (sinon les téléphones ignorent le changement) et changer `maj` ;
- passer `relue` à `true` pour une fiche relue par un médecin : l'avertissement disparaît.

Les téléphones la récupèrent à la prochaine ouverture avec du réseau. Aucun nouvel APK n'est nécessaire.
Un fichier abîmé est refusé et le stock du téléphone est conservé.

Pour contrôler le fichier sur un ordinateur : `npm ci` puis `npm test`.

## Bon à savoir

- 60 jours de notifications sont programmés à chaque ouverture. Sans ouvrir l'app pendant 60 jours, elles s'arrêtent.
- Certains téléphones (Xiaomi, Huawei, Oppo, Samsung) retardent les notifications : mettre l'app en batterie « sans restriction ».
- `natif/debug.keystore` est une clé de test publique, prévue pour un usage personnel. Ne pas l'utiliser pour le Play Store.
- Le dépôt est public : n'y mettre aucune donnée de patient.
