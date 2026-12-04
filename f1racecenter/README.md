# F1 Race Center

Een onafhankelijk Formule 1-dashboard voor ReToon en Home Assistant.

## Installatie

1. Installeer de **F1 Sensor**-integratie (getest met versie 6.3.2) via de Home Assistant Marketplace. Controleer of de F1-sensoren beschikbaar zijn, waaronder `sensor.f1_next_race` en `sensor.f1_current_season`.
2. Verbind ReToon met Home Assistant via **Verbindingen**.
3. Na opname in de ReToon-appstore: kies **Apps → Beschikbaar → F1 Race Center → Installeren**.
4. Maak onder **Scherm → Pagina’s** een pagina F1 Race Center. Vink **Zonder navigatiebalk (het hele scherm)** aan. Laat de optie om de pagina te verbergen uitgevinkt. Voeg de app toe als kaart van 12 × 8 en klik op **Naar ReToon sturen**.
5. Aanbevolen: schakel onder **Scherm → Overig → Gedrag van de pagina’s** het automatisch terugkeren naar de startpagina uit en klik op Opslaan. Dit geldt voor alle pagina’s. Veeg om van pagina te wisselen.

Geen extra YAML of F1 TV-account nodig bij de geteste standaardconfiguratie. De app verwacht de standaard F1-sensornamen; een aantal entiteiten is instelbaar per kaart.

## Functies

Programma en countdown, live posities en rondetijden, banden en vlagstatus, kalender met circuitdetails, race-uitslagen en WK-stand.

## Compatibiliteit en beperkingen

- Toon 2: getest op een fysiek toestel; live timing getest tijdens FP2 in Abu Dhabi met eerdere builds. Versie 1.0.29 is visueel getest, maar live timing na de laatste herstart moet nog tijdens een actieve sessie worden bevestigd.
- Toon 1: nog niet getest.
- Livegegevens zijn afhankelijk van de integratie en kunnen buiten sessies of na een herstart ontbreken. Geen live sessieklok. De gegevens kunnen voorlopen op de televisie.
- API-niveau 14 volgens het manifest; het minimale vereiste niveau is nog niet onafhankelijk gevalideerd.
- Circuitcontouren zijn vereenvoudigd; niet alle circuits zijn individueel geverifieerd.

## Credits

Auteur: eppo2001. Circuitgegevens afgeleid van [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits), MIT-licentie: zie TRACKS-LICENSE.md. Onafhankelijk communityproject, niet verbonden aan Formula 1.

## English

Install the F1 Sensor integration in Home Assistant and connect ReToon to Home Assistant. Once accepted into the app store, install F1 Race Center from Apps → Available. Create a full-screen page without the navigation bar and add a 12 × 8 app card. Disable automatic return to the home page if desired (global setting). Swipe to leave the page. No additional YAML or F1 TV account is required in the tested default setup.

Tested on physical Toon 2; Toon 1 not tested. Live timing was tested in earlier builds; live timing in 1.0.29 after restart remains to be confirmed during an active session. Live data may be absent between sessions or after restart. Circuit outlines are simplified. See the included third-party licence.
