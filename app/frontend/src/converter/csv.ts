export const sample = `Name;Telefon geschäftlich
Empfang;0100
Anna Kühn;0112
Lager & Versand;0215
Werkstatt;
Service;0114`;

export const limits = { bytes: 2 * 1024 * 1024, rows: 5000, columns: 64, field: 1024 } as const;

export class CsvError extends Error {}

export type CsvRow = { line: number; fields: string[] };
export type Csv = { headers: string[]; delimiter: string; rows: CsvRow[] };

export async function readCsv(file: Pick<File, "size" | "arrayBuffer">): Promise<Csv> {
  if (file.size > limits.bytes) throw new CsvError("Die Datei ist größer als 2 MiB. Bitte teilen Sie die Datei auf.");
  let bytes: ArrayBuffer;
  try {
    bytes = await file.arrayBuffer();
  } catch {
    throw new CsvError("Die Datei konnte nicht gelesen werden. Bitte wählen Sie sie erneut aus.");
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new CsvError("Bitte speichern Sie die Datei als CSV mit UTF-8-Kodierung.");
  }
  return parseCsv(text);
}

export function validXml(text: string) {
  return /^[\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]*$/u.test(text);
}

const separators = [",", ";", "\t"];
const headerError = "Bitte verwenden Sie eine Kopfzeile mit mindestens zwei eindeutigen Spaltennamen.";

function invalidQuote(line: number) {
  return new CsvError(`Zeile ${line} enthält ungültige Anführungszeichen. Bitte korrigieren Sie die CSV-Datei.`);
}

// Only separators outside quotes determine the header dialect. Track physical
// lines independently of row numbers, including newlines inside quoted fields.
function readField(text: string, start: number, delimiter: string, line: number) {
  const quoted = text[start] === '"';
  let end = quoted ? start + 1 : start;
  while (end < text.length) {
    const char = text[end];
    if (quoted && char === '"') {
      if (text[end + 1] !== '"') break;
      end++;
    } else if (!quoted) {
      if (char === '"') throw invalidQuote(line);
      if (char === "\n" || (delimiter ? char === delimiter : separators.includes(char))) break;
    }
    end++;
  }
  if (quoted && end === text.length) throw invalidQuote(line);
  const next = quoted ? end + 1 : end;
  const value = quoted ? text.slice(start + 1, end).replaceAll('""', '"') : text.slice(start, end);
  if (value.length > limits.field) throw new CsvError(`Zeile ${line} enthält ein Feld mit mehr als ${limits.field} Zeichen.`);
  return { value, next };
}

function readRow(text: string, start: number, line: number, delimiter: string) {
  const fields: string[] = [];
  let pos = start;
  let nextLine = line + 1;
  let separator = delimiter;
  while (true) {
    if (fields.length === limits.columns) throw new CsvError(`Maximal ${limits.columns} Spalten sind möglich.`);
    const { value, next } = readField(text, pos, delimiter, line);
    fields.push(value);
    nextLine += value.match(/\n/g)?.length ?? 0;
    const boundary = text[next];
    pos = next + 1;
    if (boundary === undefined || boundary === "\n") break;
    if (!separator) separator = boundary;
    if (!separators.includes(boundary) || separator !== boundary) {
      if (delimiter) throw invalidQuote(line);
      throw new CsvError("Bitte verwenden Sie ein einheitliches Trennzeichen in der Kopfzeile.");
    }
  }
  return { fields, nextLine, pos, separator };
}

function checkHeaders(fields: string[]) {
  const headers = fields.map(field => field.trim());
  const distinct = new Set(headers.map(field => field.toLowerCase()));
  if (headers.length < 2 || distinct.size !== headers.length ||
      headers.some(name => !name || !validXml(name) || /^[+()\d .\-/#*]+$/.test(name))) {
    throw new CsvError(headerError);
  }
  return headers;
}

export function parseCsv(input: string): Csv {
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const header = readRow(text, 0, 1, "");
  const headers = checkHeaders(header.fields);
  const rows: CsvRow[] = [];
  let { pos, nextLine: line } = header;
  while (pos < text.length) {
    const row = readRow(text, pos, line, header.separator);
    if (row.fields.length > 1 || row.fields[0].trim() || text[pos] === '"') {
      if (rows.length === limits.rows) throw new CsvError("Maximal 5.000 Zeilen mit Kontaktdaten sind möglich. Bitte teilen Sie die Datei auf.");
      rows.push({ line, fields: row.fields });
    }
    pos = row.pos;
    line = row.nextLine;
  }
  if (!rows.length) throw new CsvError("Unter der Kopfzeile fehlen die Kontaktdaten.");
  return { headers, delimiter: header.separator, rows };
}
