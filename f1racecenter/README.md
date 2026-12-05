# F1 Race Center

Een onafhankelijk Formule 1-dashboard voor ReToon en Home Assistant.

## Installatie

1. Installeer de **F1 Sensor**-integratie (getest met versie 6.3.2) via de Home Assistant Marketplace. Schakel de live F1 API in voor het Live-tabblad. Controleer of de F1-sensoren beschikbaar zijn, waaronder `sensor.f1_next_race` en `sensor.f1_current_season`.
2. Verbind ReToon met Home Assistant via **Verbindingen**.
3. Kies zodra de app beschikbaar is in de ReToon-appstore: **Apps → Beschikbaar → F1 Race Center → Installeren**.
4. Maak onder **Scherm → Pagina’s** een pagina F1 Race Center. Vink **Zonder navigatiebalk (het hele scherm)** aan. Laat de optie om de pagina te verbergen uitgevinkt. Voeg de app toe als kaart van 12 × 8 en klik op **Naar ReToon sturen**.
5. Aanbevolen: schakel onder **Scherm → Overig → Gedrag van de pagina’s** het automatisch terugkeren naar de startpagina uit en klik op Opslaan. Dit geldt voor alle pagina’s. Veeg om van pagina te wisselen.

## Weergave-instellingen

De app is ontworpen voor kaarten over de volledige breedte (12 kolommen) en volgt het dag- en nachtthema van ReToon. Gebruik 12 × 8 voor schermvullende weergave of 12 × 7 met de gewone ReToon-navigatiebalk.

Per kaart zijn de volgende opties beschikbaar:

- **Kopbalk tonen** — schakel uit voor meer ruimte, bijvoorbeeld bij 12 × 7.
- **Informatiebalk Live bovenaan** — verplaats de Live-informatiebalk naar boven.
- **Informatiebalk Uitslagen onderaan** — verplaats de race-informatie naar onder.
- **App-navigatie bovenaan** — plaats de interne tabbladen bovenaan.

Geen extra YAML of F1 TV-account nodig bij de geteste standaardconfiguratie. De app verwacht de standaard F1-sensornamen; een aantal entiteiten is instelbaar per kaart.

## Functies

Programma en countdown, live posities en rondetijden, banden en vlagstatus, kalender met circuitdetails, race-uitslagen en WK-stand.

## Wijzigingen in v1.0.34 (sinds v1.0.29)

- Ondersteuning voor het dag- en nachtthema.
- Nederlandstalige kaartinstellingen en optionele kopbalk.
- Instelbare posities van app-navigatie en informatiebalken.
- Verbeterde indeling van racedetails en uitslagen.
- Verbeterde liveweergave en kwalificatie-indicatoren.
- Laatst beschikbare geldige coureursposities blijven tijdens dezelfde sessie in het geheugen beschikbaar wanneer de positiesensor geen geldige posities meer levert. Dit is geen permanente opslag.

## Compatibiliteit en beperkingen

- Toon 2: getest op een fysiek toestel. Live timing getest tijdens FP2 in Abu Dhabi met eerdere builds. Versie 1.0.34 is getest met handmatig ingestelde Home Assistant-sensorwaarden, inclusief vlagstatus, kwalificatie-indicatoren en beide kaartformaten. Een echte live sessie met deze versie moet nog worden bevestigd.
- Toon 1: versie 1.0.34 nog niet gevalideerd.
- Livegegevens zijn afhankelijk van de integratie en kunnen buiten sessies of na een herstart ontbreken. Geen live sessieklok. De gegevens kunnen voorlopen op de televisie.
- API-niveau 14 volgens het manifest; het minimale vereiste niveau is nog niet onafhankelijk gevalideerd.
- Circuitcontouren zijn vereenvoudigd; niet alle circuits zijn individueel geverifieerd.

## Credits

Auteur: eppo2001. Circuitgegevens afgeleid van [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits), MIT-licentie: zie TRACKS-LICENSE.md. Onafhankelijk communityproject, niet verbonden aan Formula 1.

## English

Install the F1 Sensor integration in Home Assistant and connect ReToon to Home Assistant. Once accepted into the app store, install F1 Race Center from Apps → Available. Create a full-screen page without the navigation bar and add a 12 × 8 app card. Disable automatic return to the home page if desired (global setting). Swipe to leave the page. No additional YAML or F1 TV account is required in the tested default setup.

The app is designed for full-width cards (12 columns). For the standard ReToon navigation bar, use a 12 × 7 card and optionally disable the app header. The app follows the ReToon Day and Night themes. The app header, Live information bar, Results information bar and internal navigation are configurable per card.

### Changes in v1.0.34 (since v1.0.29)

- Day and Night theme support and Dutch card setting labels.
- Optional app header and configurable navigation and information bar positions.
- Improved race details, results layout, live display and qualifying indicators.
- Last valid driver positions are retained in memory for the same session when valid positions become unavailable. This is not persistent storage.

### Compatibility and limitations

Tested on physical Toon 2. Live timing was tested in earlier builds during Abu Dhabi FP2. Version 1.0.34 was tested with manually set Home Assistant sensor values, including flag states, qualifying indicators and both card sizes. A real live session with this version remains to be confirmed. Toon 1 compatibility with v1.0.34 has not been validated. Live data may be absent between sessions or after restart. There is no live session clock, and data may be ahead of the TV broadcast. The manifest declares API level 14; the minimum required level has not been independently validated. Circuit outlines are simplified and not all have been individually verified. See the included third-party licence.
