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
2. Kies bij **Locatie** een punt op de kaart; de standaard is Thuis uit Home
   Assistant. Laat je de kaart leeg, dan volgt de app Thuis. Wil je liever
   exacte coördinaten, vul dan de breedte- en lengtegraad in — die gaan boven
   de kaart.
3. Maak de kaart op een pagina groter naar wens: de tijden schalen mee.

Vereist ReToon met app-API 17 of hoger (ReToon 1.98 of later), voor de
kaartinstelling voor de locatie.

## Getest

Getest op een Toon 1 met ReToon 1.106.
