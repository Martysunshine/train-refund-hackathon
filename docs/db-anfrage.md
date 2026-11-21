# Anfrage an die DB: Übermittlung von Fahrgastrechte-Anträgen

Entwurf zum Versand über einen offiziellen Geschäftskanal an die DB Fernverkehr AG / das Servicecenter Fahrgastrechte oder an einen von der DB autorisierten Partner. Platzhalter in eckigen Klammern ersetzen. Die Fragen folgen `trainrefund_reference.md`, Abschnitt 3.

---

**Betreff:** Anfrage: autorisierter Übermittlungsweg für Entschädigungsanträge nach Art. 19 VO (EU) 2021/782

Sehr geehrte Damen und Herren,

wir sind [Firma, Rechtsform, Anschrift] und betreiben unter [Domain] einen unabhängigen, kostenlosen Rechner für die Verspätungsentschädigung im DB-Fernverkehr. Fahrgäste prüfen dort ihre voraussichtliche Entschädigung und werden anschließend zum offiziellen Antrag bei der DB weitergeleitet. Wir übermitteln derzeit keine Anträge und speichern keine Fahrgastdaten.

Wir prüfen, ob wir Fahrgästen künftig anbieten können, einen geprüften Antrag mit ihrer ausdrücklichen Beauftragung direkt an die DB zu übermitteln. Bevor wir das umsetzen, möchten wir klären, ob und wie das mit Ihrer Zustimmung möglich ist. Wir bitten um eine schriftliche Rückmeldung zu folgenden Punkten:

**1. Zugang**
- Gibt es eine unterstützte Schnittstelle (API) oder einen anderen freigegebenen automatisierten Kanal für Dritte zur Einreichung von Anträgen nach Art. 19?
- Wer erteilt die Freigabe, und wer ist für das kommerzielle und technische Onboarding zuständig?

**2. Umfang**
- Welche Fahrkarten, Beförderer und Antragsarten werden über diesen Kanal angenommen?
- Welche Angaben belegen die Vollmacht des Fahrgasts, einen gültigen Fahrpreis und die Verspätung?

**3. Kanal**
- Ist ein automatisierter Absender zulässig?
- Nimmt die DB EU-Antragsformulare per E-Mail (EUAntragFGR@deutschebahn.com) auch von autorisierten Dritten mit automatisiertem Versand an?
- Kann die DB den Eingang einzelner Übermittlungen eindeutig bestätigen und einen Bearbeitungsstatus zurückmelden?

**4. Protokoll**
- Bitte stellen Sie uns, falls vorhanden, die API-Dokumentation oder eine schriftliche Annahmespezifikation zur Verfügung.
- Gibt es eine Testumgebung? Wie werden Anhänge übermittelt? Welche Kontingente, Antwortformate, Wiederholungsregeln und Idempotenz-Mechanismen gelten?
- Wie funktionieren Statusabfrage und Abgleich (z. B. nach Zeitüberschreitungen)?

**5. Auszahlung und Vereinbarungen**
- Wer zahlt an wen? Wir möchten, dass die Auszahlung direkt an den Fahrgast erfolgt.
- Welche Anforderungen gelten für Vollmacht und Unterschrift? Wie kann ein Fahrgast den Auftrag vor der Übermittlung widerrufen?
- Wer beantwortet Rückfragen der Fahrgäste?
- Welche Vereinbarungen zu Datenverarbeitung und Informationssicherheit sind erforderlich?

Wir würden uns freuen, die Möglichkeiten in einem kurzen Gespräch zu besprechen. Gern stellen wir Ihnen unseren aktuellen Prototyp vor, der ausschließlich mit synthetischen Testdaten arbeitet.

Mit freundlichen Grüßen

[Name]
[Funktion]
[Firma]
[E-Mail, Telefon]

---

**Hinweise für den Versand**

- Kanal: über die Geschäftskunden- bzw. Kooperationskontakte der DB Fernverkehr oder das Servicecenter Fahrgastrechte. Die öffentliche Seite https://www.bahn.de/service/informationen-buchung/fahrgastrechte nennt die Fahrgastkanäle; für Kooperationsanfragen einen Geschäftskontakt nutzen.
- Parallel bei einem autorisierten Dienstleister anfragen, der bereits im Auftrag von Fahrgästen Anträge stellt.
- Vor einem Angebot mit Vertretung, Gebühren oder Forderungsabtretung: Prüfung durch eine deutsche Kanzlei (RDG §§ 2, 3, 5, 10), siehe Referenz Abschnitt 4.
