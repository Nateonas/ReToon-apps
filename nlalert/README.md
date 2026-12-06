# NL-Alert (ReToon-app)

Een NL-Alert voor jouw locatie verschijnt op het scherm van de Toon als
pop-up met het bekende alarmgeluid, zoals op een telefoon. De app hoeft niet
op een pagina te staan: installeren is genoeg, hij controleert elke minuut op
de achtergrond.

## Locatie

Standaard de thuislocatie van Home Assistant. Onder Apps staat een kaart:
tik op een andere plek of kies "Locatie van dit apparaat" (de browser vraagt
dan om toestemming), en sla op. Heeft Home Assistant geen thuislocatie en is
er nog niets gekozen, dan vraagt de pagina meteen om de locatie van het
apparaat. Zonder locatie toont de app niets; de kaart zegt dat dan.

## Wat je ziet

- **Pop-up:** de tekst van de NL-Alert (Nederlands, of Engels als je dat
  kiest) met het alarmgeluid. Elke melding komt een keer; een vervolgbericht
  ("de situatie is weer veilig") vervangt de vorige pop-up.
- **Kaart (optioneel):** een groen schild met "Geen NL-Alert" en de tijd van
  de laatste controle, of rood met de melding die nu geldt.
- **Volledig scherm:** de melding die nu geldt, de recente NL-Alerts in
  Nederland (de meldingen voor jouw locatie in rood) en de knop
  **Testmelding**, om de pop-up en het geluid te horen.

## Het geluid

`nl-alert.wav` is het waarschuwingssignaal van cell broadcast, zoals NL-Alert
het gebruikt: 853 Hz en 960 Hz tegelijk, 2 s aan, 0,5 s uit, 1 s aan, 0,5 s
uit, 1 s aan, 0,5 s uit, twee keer (11 s); 16 kHz, 8 bit. De tonen zijn naar
een blokgolf gestuurd, zodat de zoemer van de Toon 2 ze hard speelt. Op een
Toon 2 klinkt het op volume 100, op een Toon 1 (luidspreker) op 45.

## Bron

Elke minuut `https://api.public-warning.app/api/v1/providers/nl-alert/alerts`:
een openbare kopie van de uitgezonden NL-Alerts met hun gebied. Dit is geen
dienst van de overheid; als die stopt of verandert, werkt de app niet meer.

Nodig: ReToon met app-niveau 17 (eigen geluiden van een app, `retoon.model`).
