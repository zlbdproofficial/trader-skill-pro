TRADER SKILL PRO — application smartphone (PWA), SIMULATION UNIQUEMENT
=====================================================================
Les 11 compétences : Copycat, Actualités, Budget, Pelosi, Analyste, Screener,
Risque, Broker, Fiscalité, Alertes, Rééquilibrage. Circuit : Budget -> Risque -> Broker.
Aucun ordre réel n'est envoyé. Chaque ordre simulé demande de taper OUI.
Ce n'est pas un conseil financier.

INSTALLER SUR LE TÉLÉPHONE
1. Mettre tous les fichiers du dossier sur GitHub Pages (ou tout hébergement HTTPS).
   (Settings > Pages > branche main > / root).
2. Ouvrir l'adresse sur le téléphone > menu du navigateur > "Ajouter à l'écran d'accueil".
   Sans hébergement : ouvrir index.html sur PC (marche, mais pas d'installation téléphone).

DONNÉES RÉELLES (Menu > Données)
- Crypto : Binance public, sans clé.
- Actions/indices : clé Twelve Data gratuite (8 appels/min). La clé reste sur l'appareil, jamais exportée.
- Désactiver "Mode démo" pour passer en réel. En démo, les prix sont fictifs (badge DÉMO).

DONNÉES AUTOMATIQUES (v1.2, sans clé)
- Chaque jour (06:30 UTC) GitHub Actions lit les sources officielles et écrit data/*.json :
  Copycat = SEC EDGAR 13F-HR de 10 gérants (scripts/gerants.json, modifiable) ;
  Analyste = SEC XBRL, CA / résultat net / BPA des 8 derniers trimestres (scripts/tickers.json) ;
  Pelosi = Clerk de la Chambre, déclarations PTR des 45 derniers jours.
- Chaque écran affiche "Source : ... — mis à jour le ...". Si le fichier manque, échoue
  ou a plus de 3 jours : avertissement, et la saisie manuelle reste disponible.
- Lancer à la main : GitHub > Actions > data > Run workflow.
  Actualités (v1.4) = flux officiels (Fed, BCE, BEA, EIA, salles de presse des sociétés ; scripts/sources_actus.json,
  modifiable) + dépôts 8-K de la SEC. Titre, lien, source et date seulement.
- Accès à la SEC : elle demande une adresse de contact. La mettre dans GitHub > Settings > Secrets and variables >
  Actions > New repository secret, nom SEC_CONTACT. Elle est envoyée à sec.gov seulement, jamais écrite dans les fichiers.
- Restent manuels : prévisions d'analystes, PDF scannés du Congrès, Sénat.

OPPORTUNITÉS (v1.3)
- Ouvrir depuis la carte de l'Accueil ou depuis Menu. Trois sections : Actions, Cryptos, Idées de commerce.
- Ajouter, modifier ou retirer des fiches ; elles restent sur le téléphone (et dans Menu > Sauvegarde).
- Une fiche sans adresse de source est marquée « exemple ». Ce sont des sujets à étudier, pas des conseils d'achat.

LIMITES
- Alertes : seulement pendant que la page est ouverte (pas de serveur).
- Calendrier NYSE calculé localement (jours fériés, séances écourtées).
- Sauvegarde : Menu > Exporter JSON.
Implémentation indépendante inspirée de github.com/Jakeschincariol/trader-skill (MIT).
