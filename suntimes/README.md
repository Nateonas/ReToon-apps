# SunTimes (ReToon-app)

Zonsopgang en zonsondergang gecentreerd op de kaart, met daartussen de vaste
tekst "Zon op / onder". Op een kaart van één regelhoogte staan de tijden
naast elkaar (`8:42 – 16:15`), op een flinke kaart komt ook de dagduur erbij.
De tijden worden door de app zelf berekend uit de locatie (NOAA-benadering,
ongeveer ±1 minuut nauwkeurig), dus de kaart heeft zelf geen netwerk nodig.
Bij polaire dag of nacht staat er een endash (–).

Tik op de kaart voor het detailscherm: een wereldkaart met de dag- en
nachtzone, met daarop een stipje bij de eigen woonplaats. Onderaan staan de
tijden, de dag- en nachtduur en de actuele zonnestand (hoogte van de zon boven
de horizon, 's nachts negatief). De bronvermelding staat linksonder op de
kaart zelf.

## De wereldkaart

De kaart komt van de [World Sunlight Map van die.net](https://www.die.net/earth/),
die hem elk half uur opnieuw genereert uit NASA-dagbeelden, stadslichten en
het dagelijkse satellietbeeld van het wolkendek. Op verzoek van die.net wordt
de kaart enkele minuten ná het halve uur opgehaald om de serverbelasting te
minimaliseren. Als de kaart niet geladen kan worden, dan blijven de tijden
gewoon werken: die zijn los van de kaart berekend.

## Installeren

Open in de ReToon-webinterface **Apps**, zoek **SunTimes** in de lijst en
kies **Install**.

## Instellen

1. Open in de ReToon-webinterface **Apps > SunTimes**.
2. Vul bij **Locatie** een plaats, adres of postcode in, bijvoorbeeld `Putten`
   of `3881 AA`. De app zoekt de coördinaten op via de PDOK Locatieserver van
   het Kadaster; vindt die niets (zoals bij een Belgische plaats), dan probeert
   de app Open-Meteo. Laat je het veld leeg, dan gebruikt de app de breedte- en
   lengtegraad als die zijn ingevuld, en anders zone Thuis uit Home Assistant.
   Functionaliteit is hetzelfde als bij Regenradar, met dank aan j0o5t.
3. Maak de kaart op een pagina groter naar wens: de tijden schalen mee.

Vereist ReToon met app-API 7 of hoger (ReToon 1.36 of later); ReToon 1.39 of
later wordt aanbevolen, omdat oudere versies geen progressieve JPEG's tonen.

## Getest

Getest op een Toon 1 met ReToon 1.106.
