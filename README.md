# HF-Scroll

Chrome extensie om handsfree te scrollen op webpagina's via je webcam. Alles draait lokaal in je browser met MediaPipe Face Landmarker.

Gemaakt door Jarne Dupon.

## Waarom ik dit gemaakt heb

Als ik gitaar speel gebruik ik vaak Ultimate Guitar voor akkoorden. Elke keer ik onderaan de pagina kwam moest ik even stoppen met spelen om te scrollen, wat irritant was omdat het nummer dan telkens onderbroken werd.

Daarom heb ik dit gemaakt zodat ik gewoon kan scrollen zonder mijn muis of toetsenbord aan te raken. Het werkt op elke website, niet enkel op Ultimate Guitar.

## Gebaren

* **Wenkbrauw**: wenkbrauwen kort optrekken om naar beneden te scrollen
* **Hoofd**: hoofd kort naar rechts kantelen (omlaag) of naar links (omhoog)
* **Knipoog**: knipogen met rechts (omlaag) of links (omhoog). Gewoon knipperen triggert niet

## Installeren in Chrome

1. Download of clone deze repo.
2. Ga naar `chrome://extensions` in Chrome.
3. Zet rechtsboven **Ontwikkelaarsmodus** (Developer mode) aan.
4. Klik op **Uitgepakte extensie laden** (Load unpacked) en kies deze map.
5. Open een website, klik op het HF-Scroll icoon en klik op **Start camera**.

## Privacy

Alles wordt lokaal op je pc verwerkt via WebAssembly (MediaPipe). Er wordt geen enkel camerabeeld doorgestuurd.
