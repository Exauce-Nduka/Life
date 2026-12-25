# Ma vie de 2027 : application Android

## Obtenir l'APK sans rien installer (10 minutes)
1. Crée un compte gratuit sur github.com, puis un dépôt **privé** (bouton « New »).
2. Sur la page du dépôt : « uploading an existing file », glisse tout le contenu de ce dossier décompressé (y compris le dossier `.github`), puis « Commit changes ».
3. Onglet **Actions** : si GitHub le demande, autorise les workflows. Ouvre « Construire l'APK », clique **Run workflow**.
4. Attends 5 à 8 minutes. Ouvre l'exécution terminée, descends à **Artifacts** et télécharge `Ma-vie-2027-APK` (un zip qui contient `app-debug.apk`).
5. Envoie l'APK sur ton téléphone, ouvre-le et autorise « Installer des applications inconnues » pour l'application utilisée (Fichiers, Chrome…).

## Au premier lancement
Crée ton compte (nom + mot de passe), fais une sauvegarde dans Plus, Compte, puis active les rappels. Sur Android 12 et plus, autorise aussi « Alarmes et rappels » si l'application le propose, et désactive l'optimisation de batterie pour elle sur les téléphones qui tuent les applications en arrière-plan (Tecno, Infinix, Xiaomi, Samsung).

## Sécurité
- Données chiffrées sur le téléphone (AES-256-GCM, clé dérivée du mot de passe par PBKDF2 310 000 itérations). Le mot de passe n'est jamais stocké.
- Verrouillage automatique, blocage temporaire après 5 essais ratés.
- L'application n'a pas l'autorisation internet, interdit les captures d'écran et ne se sauvegarde pas dans le cloud Android.
- Mot de passe oublié = données perdues, sauf sauvegarde exportée.
