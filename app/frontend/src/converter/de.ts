export const de = {
  tools: "Werkzeuge",
  private: "Lokal im Browser",
  title: "CSV in ein Yealink-Telefonbuch umwandeln",
  intro: "Wählen Sie zwei Spalten und prüfen Sie die Einträge. Ihre Kontakte bleiben in diesem Browser.",
  file: "Ihre CSV-Datei",
  drop: "CSV-Datei hier ablegen",
  choose: "CSV auswählen",
  sample: "Mit Beispieldaten testen",
  format: "So sieht die CSV aus",
  columns: "Die erste Zeile enthält die Spaltennamen. Komma, Semikolon und Tabulator werden automatisch erkannt.",
  limits: "UTF-8 · Bis 2 MiB und 5.000 Datenzeilen",
  fields: "Maximal 64 Spalten und 1.024 Zeichen je Feld.",
  onlyOne: "Bitte wählen Sie genau eine CSV-Datei aus.",
  unreadable: "Die Datei konnte nicht gelesen werden. Bitte prüfen Sie das CSV-Format.",
  loading: "Datei wird gelesen …",
  reset: "Zurücksetzen",
  name: "Anzeigename",
  phone: "Rufnummer",
  select: "Spalte auswählen",
  mapping: "Wählen Sie für Anzeigename und Rufnummer zwei unterschiedliche Spalten aus.",
  download: "XML herunterladen",
  failed: "Der Download konnte nicht gestartet werden. Bitte prüfen Sie die Browser-Einstellungen.",
  none: "Keine gültigen Kontakte. Prüfen Sie die Spalten und die Hinweise in der Vorschau.",
  preview: "Vorschau",
  contacts: "Kontakte",
  line: "Zeile",
  result: "Ergebnis",
  empty: "Leer",
  included: "Enthalten",
  leading: "Führende Nullen und internationale Vorwahlen bleiben erhalten.",
  repeats: "Doppelte Einträge und geteilte Rufnummern bleiben im Telefonbuch.",
  excluded: "Nur ausgelassene Zeilen",
  all: "Alle Zeilen",
  next: "Weiter",
  previous: "Zurück",
  guide: "Wie kommt die Datei aufs Telefon?",
  explain: "Legen Sie die XML-Datei im internen Netz ab und tragen Sie ihre Adresse am Telefon ein.",
  instructions: "Anleitung",
  started: "Download gestartet. Das Telefonbuch muss noch am Telefon eingerichtet werden.",
  community: "https://github.com/Agentic-Orbit/yealink-contacts-ui",
};

export function fileInfo(rows: number, delimiter: string) {
  const label = delimiter === ";" ? "Semikolon" : delimiter === "," ? "Komma" : "Tabulator";
  return `${rows} ${rows === 1 ? "Zeile" : "Zeilen"} · UTF-8 · ${label}`;
}

export function summary(count: number, omitted: number) {
  return `${count} ${count === 1 ? "Kontakt" : "Kontakte"} · ${omitted} ${omitted === 1 ? "Zeile" : "Zeilen"} ausgelassen`;
}
