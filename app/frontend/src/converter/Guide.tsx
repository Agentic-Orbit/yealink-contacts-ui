import { de } from "./de";
import { Icon } from "./Icon";

export function Guide({ downloaded }: { downloaded: boolean }) {
  return (
    <details key={String(downloaded)} open={downloaded}>
      <summary>
        <span>
          <strong>{de.guide}</strong>
          <span>{downloaded ? de.started : de.explain}</span>
        </span>
        <span className="guide-toggle">{de.instructions}<Icon name="down" /></span>
      </summary>
      <div className="instructions">
        <ol>
          <li><strong>Datei prüfen.</strong> Öffnen Sie die heruntergeladene XML-Datei lokal.
            Prüfen Sie Namen, Rufnummern sowie die Größen- und Eintragsgrenzen für Ihr Modell und Ihre Firmware.</li>
          <li><strong>Intern bereitstellen.</strong> Speichern Sie die Datei auf einem geschützten
            Webserver im lokalen Netz. Das Telefon braucht Zugriff auf die interne URL. Verwenden Sie
            nach Möglichkeit HTTPS und eine Anmeldung. Veröffentlichen Sie keine Kontaktdaten im Internet.</li>
          <li><strong>Telefon einrichten.</strong> Öffnen Sie die Weboberfläche des Telefons.
            Tragen Sie unter <strong>Directory → Remote Phonebook</strong> die URL und einen Namen ein,
            sofern Ihr Modell diese Funktion unterstützt. Speichern Sie die Einstellungen und
            aktualisieren Sie das externe Telefonbuch am Gerät.</li>
        </ol>
        <h3>Funktion am Telefon prüfen</h3>
        <p>Verwenden Sie ein separates Testtelefonbuch. Notieren Sie Modell und Firmware.
          Prüfen Sie mit einer eigenen Testrufnummer, ob „Orbit Test A“ in der XML-Datei steht,
          ob das Telefon die Datei abruft und ob der Eintrag am Gerät erscheint.</p>
        <p>Ändern Sie den Namen in „Orbit Test B“, erzeugen und ersetzen Sie die Datei und aktualisieren
          Sie das Telefonbuch erneut. Prüfen Sie die Anzeige und optional die Anruferkennung getrennt.
          Wiederholen Sie den Test nach sieben Tagen und entfernen Sie anschließend die Testdaten.</p>
        <h3>Regelmäßig aktualisieren</h3>
        <p>Für Google- und CardDAV-Kontakte können Sie
          {" "}<a href={de.community} target="_blank" rel="noopener noreferrer">Yealink Contacts Sync auf GitHub</a>
          {" "}im eigenen Netz betreiben. In Version 0.2.8 starten Sie jeden Import manuell.</p>
        <p>Zurücksetzen leert die Vorschau. Bereits heruntergeladene Dateien bleiben auf Ihrem Gerät.</p>
      </div>
    </details>
  );
}
