# Gastwifi

## Static guest Wi-Fi QR

In **Apps → Gastwifi**, enter the guest Wi-Fi network name and WPA password,
then save. ReToon draws the QR code locally. To replace it, enter the new
password and save. Clear the network name to return to the voucher mode below.

All Gastwifi cards on that Toon use the same static network settings. A card's
**Title** can override the network name shown above the QR code. Static mode
does not require Home Assistant or Hotspot Manager. The password is stored in
the app's secret setting. Treat the displayed QR and backups of the app settings
as credentials. Requires ReToon app API 16.

## Own fixed code and QR content

Under **Apps → Gastwifi** you can decide yourself what the card shows:

- **Fixed code on the card**: the code shown by the **Code** button under
  the QR code.
- **Fixed QR content**: text the Toon turns into a QR code itself (`el.qr`),
  for example `WIFI:T:WPA;S:network;P:password;;` for a Wi-Fi network, or a
  web address. At most 1024 bytes. Left empty, the app builds the QR code
  from the network name and password above, when those are set.

When either is set, it **overrides the voucher and the static QR above**:
every Gastwifi card on that Toon shows your own QR code with the **Code**
button, and without the Update and New voucher buttons. Clear both fields to
go back. The title comes from the card's **Title**, else the network name
above, else "Gastwifi".

The code is not shown on the card by itself: tap **Code** and the button
shows the code for 30 seconds; tap again to hide it sooner. Both fields are
secret settings, so the web interface and setting exports do not show them in
plain text. Anyone who can see the card can still scan the QR code.

## UniFi voucher mode

De gastwifi-voucher uit de Home Assistant-integratie **UniFi Hotspot Manager**
([ufozone/ha-unifi-voucher](https://github.com/ufozone/ha-unifi-voucher)) op een
ReToon-kaart: netwerknaam, QR-code, vouchercode en geldigheid, met twee knoppen:

- **Bijwerken**: drukt op `button.<id>_update`; de integratie haalt de voucher
  direct bij de UniFi-controller op.
- **Nieuwe voucher**: drukt op `button.<id>_create` en daarna op bijwerken.

Tik op de kaart voor hetzelfde op het volledige scherm, met een grotere QR-code.
Alles gaat via de eigen Home Assistant-verbinding van de Toon: geen token.
Vereist ReToon app-API 16 voor Gastwifi 1.0.3.

## Wat je nodig hebt

In het kort: een UniFi-gastnetwerk met vouchers, de integratie UniFi Hotspot
Manager in Home Assistant, en ReToon met app-API 16 die met Home Assistant
verbonden is. Op de kaart vul je daarna één entiteit in: de voucher-sensor.

### 1. UniFi

- Een UniFi Network-controller (bijvoorbeeld Cloud Key 2, UDM of UDM Pro).
- Een gastnetwerk (WLAN) met een **hotspot-portaal waarop vouchers als
  inlogmethode** aanstaan.
- Een **lokale gebruiker** op de controller voor Home Assistant. Een account
  dat via de Ubiquiti-cloud inlogt werkt niet. De gebruiker heeft de rol
  super admin, site admin of hotspot nodig om vouchers te mogen beheren.

### 2. Home Assistant

- Home Assistant 2026.3.0 of nieuwer.
- De integratie **UniFi Hotspot Manager**
  ([ufozone/ha-unifi-voucher](https://github.com/ufozone/ha-unifi-voucher)),
  te installeren via de Marketplace (HACS) en daarna toe te voegen onder
  Instellingen > Apparaten en diensten. Gebruik daarbij de lokale gebruiker
  uit stap 1.
- Vul bij de integratie de **naam van het gastnetwerk** in. Zonder die naam
  maakt de integratie geen QR-code.
- Zet de entiteit **`image.<id>_qr_code`** aan: die staat standaard uit
  (Instellingen > Apparaten en diensten > UniFi Hotspot Manager > entiteiten).
- Geldigheid en aantal apparaten per voucher stel je in de integratie in, of
  met `number.<id>_voucher_duration` en `number.<id>_voucher_quota` (quota 0 =
  meerdere apparaten, 1 = eenmalig).

### 3. ReToon

- ReToon met **app-API 16**, verbonden met Home Assistant via
  Instellingen in de webinterface.

### Welke entiteit op de kaart

Alle entiteiten van de integratie beginnen met hetzelfde id (`<id>`, het
configuratie-id, een lange reeks letters en cijfers). Op de kaart kies je
alleen de **voucher-sensor**:

```
sensor.<id>_voucher
```

De app leidt de rest daaruit af:

| Entiteit | Waarvoor |
|---|---|
| `sensor.<id>_voucher` | Vouchercode (de status) en geldigheid, netwerknaam, aantal apparaten (attributen) |
| `image.<id>_qr_code` | De QR-code |
| `button.<id>_update` | Knop **Bijwerken** |
| `button.<id>_create` | Knop **Nieuwe voucher** |

Heet de QR-entiteit anders (bijvoorbeeld omdat je hem hernoemd hebt), vul hem
dan apart in bij **QR-code**. De knoppen moeten hun oorspronkelijke naam
houden.

## Instellen

Voeg een **App**-kaart toe en kies Gastwifi. In de instellingen van de kaart:

| Instelling | Wat het doet |
|---|---|
| Voucher-sensor | `sensor.<id>_voucher`. De QR-code en de knoppen worden daaruit afgeleid |
| QR-code | Alleen invullen als de QR-entiteit anders heet |
| Titel | Leeg = de netwerknaam uit de integratie |
| QR-code verversen na minuten | Hoe vaak de QR-code opnieuw wordt opgehaald (standaard 15). Na een druk op een knop en bij een nieuwe QR-code in Home Assistant gebeurt dat meteen |
| Knoppen tonen | Uit voor een kaart die alleen toont |

## Rechten

De app vraagt `button.press` (voor de twee knoppen) en `image.*` (voor de
QR-code). Hij drukt alleen op de knoppen `_update` en `_create` van de gekozen
voucher.

## Installeren vóór publicatie (via SSH)

```sh
scp -O -r gastwifi root@<ip-van-de-toon>:/tmp/
ssh root@<ip-van-de-toon>
mount -o remount,rw /mnt/data
rm -rf /mnt/data/toon-os/apps/gastwifi
mv /tmp/gastwifi /mnt/data/toon-os/apps/gastwifi
mount -o remount,ro /mnt/data
/etc/init.d/S50toon-ui restart
```

Of vanuit een kopie van ReToon-apps: `tools/push-app.sh <ip-van-de-toon> pad/naar/gastwifi`.

## Beperkingen

- Een QR-code wordt opnieuw opgehaald door het beeld met een pixel van formaat
  te laten wisselen (ReToon bewaart een beeld per adres en formaat).
- De image-functie geeft geen laad- of foutmelding terug: blijft het witte vlak
  leeg, controleer dan of de QR-entiteit aanstaat en een afbeelding heeft.

## Licentie

GPL-2.0-or-later.
