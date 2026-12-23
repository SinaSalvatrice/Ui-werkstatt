# Ui-werkstatt

## UI-Werkstatt – Android

Eine eigenständige Android-App auf Basis der UI-Werkstatt **mit eigenständigen Ansichten**. Der ursprüngliche HTML-Editor läuft lokal in Android System WebView. Entwürfe werden im privaten App-Speicher gespeichert; es gibt keine Cloud-Anmeldung, kein Internet-Recht und keine eingebundenen Projektdateien.

## APK direkt auf GitHub erstellen

1. Inhalt dieses ZIPs in die Wurzel des neuen GitHub-Repositories entpacken (auch `.github/` übernehmen).
2. Auf `main` committen und pushen.
3. Unter **Actions → Android APK** den Build öffnen. Er läuft automatisch nach jedem Push, oder manuell über **Run workflow**.
4. Nach erfolgreichem Build unter **Artifacts → UI-Werkstatt-Android-APK** herunterladen und entpacken. `app-debug.apk` ist die installierbare APK. Android kann einmalig die Installation aus der betreffenden Quelle verlangen.

Das ZIP enthält den App-Quellcode, nicht eine vorgebaute APK. Der Workflow ist auf Android SDK 35, Java 17, Android Gradle Plugin 8.9.2 und Gradle 8.11.1 festgelegt. Android 8 (API 26) oder neuer mit aktuellem Android System WebView wird unterstützt. Es werden keine privaten Signaturschlüssel oder Zugangs-/Projektdaten im Repository benötigt. Die APK ist **debug-signiert**, nicht Google-Play-release-signiert. Bei unabhängigen CI-Builds kann Android wegen verschiedener Debug-Schlüssel eine bestehende APK nicht aktualisieren; vor einer eventuell nötigen Deinstallation den Entwurf als `.ui.json` sichern. Für dauerhafte Updates lässt sich später eine eigene Signierung hinzufügen.

## Bedienung

- **Elemente** öffnet die Elementpalette auf dem Handy, **Arbeitsfläche** zeigt die Canvas; **Eigenschaften / Ebenen** öffnet die vorhandene Werkzeugleiste. Auf größeren Displays bleibt das Desktop-Layout nutzbar.
- Tippen fügt ein Element ein; Ziehen bewegt es auf der Canvas. **Mehrfachwahl** ersetzt die Umschalttaste, **Verschieben (Ansicht)** erlaubt das Verschieben der vergrößerten Canvas. Die vorhandenen Zoom- und Einpassen-Tasten bleiben erhalten.
- Ansichten haben getrennte Elemente und Canvas-Einstellungen. Alte JSON-Entwürfe können weiter geöffnet werden.
- **Öffnen** verwendet die Android-Dateiauswahl. **Speichern** und **HTML exportieren** öffnen die Android-Speicherauswahl, damit die Datei in dem gewünschten Ordner landet.
- Der aktuelle Entwurf wird lokal automatisch gespeichert. Drehung des Geräts lädt das Projekt nicht neu. Android-Zurück schließt zunächst einen Dialog, eine Seitenleiste oder die Vorschau; danach kann die App geschlossen werden.

## Lokal bauen

Mit JDK 17, Android SDK 35 / Build Tools 35.0.0, `ANDROID_HOME` und Gradle 8.11.1:

```sh
gradle --no-daemon :app:assembleDebug
```

Ausgabe: `app/build/outputs/apk/debug/app-debug.apk`.

## Prüfungen

```sh
node tests/editor-core.cjs
```

Der Test prüft JavaScript-Syntax, unabhängige Ansichten, lokale Speicherung und tatsächliche JSON-/HTML-Exports über die Android-Schnittstelle. Mit installiertem Playwright und Chromium ist zusätzlich `node tests/editor-smoke.cjs` möglich (`CHROMIUM` auf den Pfad zur Browserdatei setzen). Ein Gerätetest der Android-Dateiauswahl und der WebView ist nach dem ersten APK-Build sinnvoll. Der Cloud-Rechner hatte bei der Zusammenstellung kein Android SDK und keinen ausführbaren Chromium-Browser; eine lokale APK-Build- oder Gerätetestbestätigung liegt deshalb noch nicht vor.

Quellbasis: UI-Werkstatt – eigenständige Ansichten, ohne Daten aus dem CircuitCurios Studio. Die Android-Anpassungen befinden sich ausschließlich im App-Projekt.

## Version 1.0.1

Im Querformat werden die vorhandenen Projekt- und Bearbeitungswerkzeuge in zwei kompakte, horizontal scrollbar gehaltene Zeilen umsortiert. Mehr Platz für die Arbeitsfläche; Hochformat und Entwürfe bleiben unverändert.

## Version 1.0.2

Im Querformat bleiben die beiden Windows-typischen Seitenleisten links (Elemente) und rechts (Eigenschaften/Ebenen) dauerhaft neben der Arbeitsfläche angedockt und unabhängig scrollbar. Das Hochformat behält seine umschaltbaren Panels. Der zusätzliche Workflow Browser Layout prüft die tatsächliche Ansicht unabhängig vom APK-Build und speichert Layout-Screenshots.

## Version 1.0.3

Echter Vollbildmodus mit ausgeblendeten Android-Status- und Navigationsleisten; per Wisch vom Bildschirmrand lassen sie sich vorübergehend einblenden. Der native WebView-Container berücksichtigt Displayaussparungen, sichtbare Systemleisten und die Tastatur. Die vorhandenen Seitenleisten im Querformat, Projektdateien und Hochformatfunktionen bleiben erhalten.
