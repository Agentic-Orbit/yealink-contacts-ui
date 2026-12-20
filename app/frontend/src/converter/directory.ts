import { validXml, type Csv, type CsvRow } from "./csv";

export type Mapping = { name: string; phone: string };
export type Contact = {
  line: number;
  name: string;
  phone: string;
  error?: string;
  warning?: string;
};

function uniqueMatch(headers: string[], pattern: RegExp) {
  const matches = headers.filter(header => pattern.test(header));
  return matches.length === 1 ? matches[0] : "";
}

export function guessColumns(headers: string[]): Mapping {
  return {
    name: uniqueMatch(headers, /^(name|anzeigename|vollständiger name|display name|full name)$/i),
    phone: uniqueMatch(headers, /^(?:(?:work|business|home|mobile|geschäftlich|privat) )?(?:telefon(?:nummer)?|tel\.?|rufnummer|phone|mobile?|handy|nummer)(?:\s.*)?$/i),
  };
}

function rowError(correctWidth: boolean, name: string, phone: string) {
  if (!correctWidth) return "Spaltenzahl weicht ab";
  if (!validXml(name) || !validXml(phone)) return "Ungültiges XML-Zeichen";
  if (!name.trim()) return "Anzeigename fehlt";
  if (!phone.trim()) return "Rufnummer fehlt";
  if (!/^\+?[0-9 ()*#./-]+$/.test(phone.trim()) || !/\d/.test(phone)) return "Rufnummer ungültig";
}

function select(row: CsvRow, width: number, nameIndex: number, phoneIndex: number): Contact {
  const name = row.fields[nameIndex] ?? "";
  const phone = row.fields[phoneIndex] ?? "";
  return {
    line: row.line,
    name: name.trim().replace(/\s+/g, " "),
    phone: phone.trim(),
    error: rowError(row.fields.length === width, name, phone),
  };
}

// Ignore visual separators for warnings only. Never rewrite a dial string or merge contacts.
function flagRepeats(rows: Contact[]) {
  const frequency = new Map<string, number>();
  const numberKey = (row: Contact) => row.phone.replace(/[ ()./-]/g, "");
  const pairKey = (row: Contact) => numberKey(row) + "\n" + row.name.toLowerCase();
  for (const row of rows) {
    if (row.error) continue;
    for (const key of [numberKey(row), pairKey(row)]) {
      frequency.set(key, (frequency.get(key) ?? 0) + 1);
    }
  }
  return rows.map(row => {
    if (row.error || frequency.get(numberKey(row)) === 1) return row;
    const occurrences = frequency.get(pairKey(row)) ?? 0;
    const shared = (frequency.get(numberKey(row)) ?? 0) > occurrences;
    const warning = [
      occurrences > 1 && "Doppelt erfasst",
      shared && "Geteilte Rufnummer",
    ].filter(Boolean).join(" · ");
    return { ...row, warning };
  });
}

function escapeText(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function directoryXml(contacts: Contact[]) {
  if (!contacts.length) return "";
  const ordered = [...contacts].sort((a, b) => {
    const left = a.name.toLowerCase();
    const right = b.name.toLowerCase();
    return left === right ? a.line - b.line : left < right ? -1 : 1;
  });
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    "<YealinkIPPhoneDirectory>",
    "  <Title>Telefonbuch</Title>",
    "  <Prompt>Yealink Contacts Sync</Prompt>",
    ...ordered.flatMap(({ name, phone }) => [
      "  <DirectoryEntry>",
      `    <Name>${escapeText(name)}</Name>`,
      `    <Telephone>${escapeText(phone)}</Telephone>`,
      "  </DirectoryEntry>",
    ]),
    "</YealinkIPPhoneDirectory>",
  ].join("\n");
}

export function convert(csv: Csv, mapping: Mapping) {
  const name = csv.headers.indexOf(mapping.name);
  const phone = csv.headers.indexOf(mapping.phone);
  if (name < 0 || phone < 0 || name === phone) return null;
  const rows = flagRepeats(csv.rows.map(row => select(row, csv.headers.length, name, phone)));
  const contacts = rows.filter(row => !row.error);
  return { rows, count: contacts.length, xml: directoryXml(contacts) };
}

export type Directory = NonNullable<ReturnType<typeof convert>>;
