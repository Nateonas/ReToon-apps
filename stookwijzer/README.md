# Stookwijzer (ReToon-app)

Het stookadvies van de RIVM Stookwijzer voor je eigen postcode. Op de kaart
staat een houtvuurtje in de kleur van het advies dat nu geldt, met de code
("Code rood"), het advies ("Stook geen hout") en tot hoe laat het geldt.
Verandert het advies in het volgende tijdsblok, dan staat dat er ook bij
("tot 16:00, daarna oranje"). Daaronder staat het postcodegebied. Is de kaart lager, dan vervalt eerst de
regel met "tot ...", daarna het postcodegebied.

Tik je op de kaart, dan opent het volledige scherm met:

- **Gebied:** het postcodegebied (4 cijfers) waarvoor het advies geldt, met
  plaats en gemeente;
- **Geldig:** het tijdsblok van zes uur waarin je nu zit, en of het advies
  definitief is of nog een verwachting;
- **Waarom:** waarom deze code geldt, door te weinig wind of door de
  luchtkwaliteit;
- **Weer:** windkracht (Beaufort en m/s) en de luchtkwaliteitsindex;
- de **vier tijdsblokken** van de komende 24 uur, elk met een vuurtje in de
  kleur van het advies; het blok dat nu geldt heeft een gekleurde rand.

Vereist ReToon met app-API 9 of hoger (ReToon 1.40).

## De kleuren

| Stookwijzer | Vuurtje | Betekenis |
|---|---|---|
| Code rood | rood | Stook geen hout |
| Code oranje | oranje | Het is beter geen hout te stoken |
| Code geel | groen (of geel, zie Instellen) | Geen advies om niet te stoken, maar stoken geeft altijd overlast en luchtverontreiniging |

Een **code groen bestaat niet** in de Stookwijzer: ook bij code geel geeft
stoken volgens het RIVM overlast. Het groene vuurtje betekent dus "geen
stookwaarschuwing", niet "stoken is prima". Sommige gemeenten (zoals
Amersfoort) verbieden stoken bij code oranje of rood; dan is het advies daar
een verbod.

## Installeren

Open in de ReToon-webinterface **Apps**, zoek **Stookwijzer** in de lijst en
kies **Install**.

## Instellen

1. Open in de ReToon-webinterface **Apps > Stookwijzer**.
2. Vul bij **Postcode** je postcode in, bijvoorbeeld `3881AA`, `3881 aa` of
   alleen `3881`. Spaties en kleine letters mogen.
3. **Kleur van het vuurtje bij code geel:** standaard groen. Kies "Geel, zoals
   de Stookwijzer" als je dezelfde kleur wilt als op stookwijzer.nu.
4. **Hele kaart inkleuren bij code oranje en rood** (standaard uit): de
   achtergrond van de kaart wordt dan donkerrood of donkeroranje, zodat je het
   advies ook van een afstand ziet.
5. Voeg een App-kaart toe aan een pagina:

```json
{"type":"custom:retoon-app","app":"stookwijzer","height":150}
```

Is de kaart smaller dan ongeveer 230 pixels of lager dan 80, dan toont hij
alleen het vuurtje.

## Hoe het werkt

- De postcode wordt één keer omgezet naar coördinaten (Rijksdriehoekstelsel)
  via de PDOK Locatieserver van het Kadaster. Bij alleen 4 cijfers neemt de
  app een adres in dat postcodegebied.
- Elke 20 minuten vraagt de app het advies op die plek op bij de kaartdienst
  van het RIVM (`data.rivm.nl/geo/alo/wms`, laag `stookwijzer_v2`): hetzelfde
  adres dat stookwijzer.nu en de Stookwijzer-integratie van Home Assistant
  gebruiken. Dat is geen officiële, gedocumenteerde API: verandert het RIVM
  hem, dan toont de kaart een foutmelding.
- Het RIVM geeft een advies per postcodegebied voor vier tijdsblokken van zes
  uur (04-10, 10-16, 16-22 en 22-04 uur), met per blok of het definitief is.
- De tijden van het RIVM zijn Nederlandse tijd. De app rekent zelf de
  zomer- en wintertijd uit, zodat het ook klopt als de Toon op UTC staat.
- Elke minuut kijkt de app of er een nieuw tijdsblok is begonnen en tekent de
  kaart dan opnieuw, ook zonder nieuwe gegevens.
- Lukt het ophalen niet, dan blijft het laatste advies staan zolang het nog
  geldt; de kaart meldt dan "oude gegevens". Is het laatste advies verlopen,
  dan toont de kaart de foutmelding. De volgende poging is na 20 minuten, of
  meteen als je de instellingen opslaat.

De gegevens komen van de Stookwijzer van het RIVM
(atlasleefomgeving.nl/stookwijzer) en van PDOK.

## Uitproberen vóór publicatie (via SSH)

Zolang de app nog niet in de catalogus staat, kun je hem met de hand op de
Toon zetten. Vanuit een kopie van
https://github.com/ToonSoftwareCollective/ReToon-apps:

```sh
tools/push-app.sh <ip-van-de-toon> pad/naar/stookwijzer
```

Of met de hand:

```sh
scp -O -r stookwijzer root@<ip-van-de-toon>:/tmp/
ssh root@<ip-van-de-toon>
mount -o remount,rw /mnt/data
rm -rf /mnt/data/toon-os/apps/stookwijzer
mv /tmp/stookwijzer /mnt/data/toon-os/apps/stookwijzer
mount -o remount,ro /mnt/data
/etc/init.d/S50toon-ui restart
```

Het root-wachtwoord stel je in de webinterface in onder Instellingen > Systeem.
