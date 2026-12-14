# Entiteitstatus

Eén Home Assistant-entiteit per kaart, als icoon met een kleur die de status
volgt, zoals een tegelkaart in Home Assistant. Tik op de kaart voor een volledig
scherm. Bij een groep (`group.…` of een groepshelper zoals `binary_sensor.…_group`)
toont dat scherm de leden van de groep, met wat aandacht vraagt bovenaan: eerst
uitgevallen leden (oranje), dan actieve, dan inactieve. Bij een gewone entiteit
toont het de status en de attributen. Vereist ReToon 1.50 of hoger (app-API 10).

## Kaartinstellingen

Alles staat per kaart (in de editor van de kaart zelf), zodat je de app op
meerdere kaarten met verschillende entiteiten kunt zetten.

| Instelling | Wat het doet |
|---|---|
| Entiteit | De entiteit die de kaart toont |
| Titel | Leeg = de naam uit Home Assistant |
| Indeling | Icoon met naam en status · icoon boven, status onder · alleen icoon |
| Statuskleur op | Icoon, hele kaart, of beide (kaart gedempt, icoon in volle kleur) |
| Vast icoon | Bijv. `mdi:pump`. Leeg = het icoon dat in Home Assistant is ingesteld, anders een standaard per domein/device_class |
| Kleur actief / inactief | Leeg = standaard: amber bij aan/open/thuis, rood bij alarmen (rook, lekkage, probleem, open slot), grijs bij uit |
| Lampkleur overnemen | Een lamp die aan staat krijgt zijn eigen RGB-kleur |
| Groep oranje als een lid uitgevallen is | Standaard aan. Een groep negeert uitgevallen leden; met deze optie wordt de tegel oranje (en zegt hij hoeveel er uitgevallen zijn), behalve als de groep al actief is: dan blijft de actieve kleur |
| Regels | Zie hieronder |
| Zwarte achtergrond | Voor het dimscherm |

De kaart kleurt alleen mee bij een actieve status of een regel met kleur; bij
inactief alleen als je een eigen inactief-kleur kiest.

## Regels

Gescheiden door `;`, elk `voorwaarde=icoon,kleur,tekst`. De eerste regel die
past wint; een leeg veld houdt de standaard.

| Voorwaarde | Past bij |
|---|---|
| `on`, `open`, `home`… | Precies die status (hoofdletters maken niet uit) |
| `!off` | Alles behalve die status |
| `>25`, `>=25`, `<10`, `<=10` | Numerieke waarde |
| `18..22` | Numeriek, grenzen inbegrepen |
| `*` | Altijd (zet hem als laatste) |

Icoon met of zonder `mdi:`. Kleur: `#rrggbb`, een themanaam (`ok`, `warn`,
`bad`, `muted`) of een Home Assistant-kleurnaam (`red`, `teal`, `amber`…).
In de tekst wordt `{state}` vervangen door de normale statustekst.

Voorbeelden:

```
on=fan,teal,Draait; off=fan-off,,Stil
<10=snowflake,blue,Koud ({state}); >25=thermometer-high,red,Warm ({state}); *=,green,
unavailable=alert,red,Offline
```
