# HF-Scroll

Een Chrome-extensie om **handsfree** te scrollen op elke webpagina met gezichts- of hoofdgebaren via je webcam — 100% lokaal in je browser met MediaPipe Face Landmarker.

Gemaakt door **Jarne Dupon**.

## Gebaren

- **Wenkbrauw** — trek je wenkbrauwen kort op om omlaag te scrollen
- **Hoofd** — kantel je hoofd kort naar rechts (omlaag) of naar links (omhoog)
- **Knipoog** — knipoog met je rechteroog (omlaag) of linkeroog (omhoog); gewoon knipperen triggert niet

## Installeren in Chrome

1. Download of clone deze repository.
2. Open `chrome://extensions` in Google Chrome.
3. Zet rechtsboven **Ontwikkelaarsmodus** (*Developer mode*) aan.
4. Klik op **Uitgepakte extensie laden** (*Load unpacked*) en kies deze projectmap.
5. Open een webpagina, klik op het **HF-Scroll**-icoon in je Chrome-balk en klik op **Start camera**.

## Privacy

Alle beeldverwerking gebeurt volledig lokaal in je browser via WebAssembly (MediaPipe). Er worden geen camerabeelden of gegevens verstuurd.
