import { describe, expect, it, vi } from "vitest";

import { limits, parseCsv, readCsv, sample } from "./csv";
import { convert, guessColumns } from "./directory";

function preview(input: string) {
  const csv = parseCsv(input);
  return convert(csv, guessColumns(csv.headers))!;
}

function tree(xml: string) {
  const root = new DOMParser().parseFromString(xml, "application/xml").documentElement;
  return [root.tagName, ...Array.from(root.children, (node) => [node.tagName,
    ...(node.children.length
      ? Array.from(node.children, (child) => [child.tagName, child.textContent])
      : [node.textContent]),
  ])];
}

describe("one-time phonebook", () => {
  it("matches the existing YealinkOutputAdapter structure and keeps physical line 5 out", () => {
    const result = preview(sample);
    expect(result.count).toBe(4);
    expect(result.rows.filter(row => row.error)).toEqual([
      expect.objectContaining({ line: 5, name: "Werkstatt", error: "Rufnummer fehlt" }),
    ]);
    // Captured with title Telefonbuch and raw work numbers from the Python renderer.
    const expected = `<?xml version='1.0' encoding='utf-8'?>
<YealinkIPPhoneDirectory><Title>Telefonbuch</Title><Prompt>Yealink Contacts Sync</Prompt><DirectoryEntry><Name>Anna Kühn</Name><Telephone>0112</Telephone></DirectoryEntry><DirectoryEntry><Name>Empfang</Name><Telephone>0100</Telephone></DirectoryEntry><DirectoryEntry><Name>Lager &amp; Versand</Name><Telephone>0215</Telephone></DirectoryEntry><DirectoryEntry><Name>Service</Name><Telephone>0114</Telephone></DirectoryEntry></YealinkIPPhoneDirectory>`;
    expect(tree(result.xml)).toEqual(tree(expected));
    expect(result.xml).toContain("Lager &amp; Versand");
    expect(result.xml).toMatch(/^<\?xml version="1.0" encoding="utf-8"\?>/);
  });

  it.each([",", ";", "\t"])("keeps quoted fields, prefixes and source lines with %j", (delimiter) => {
    const csv = [
      ["Name", "Telefon", '"Ort, Stadt; Bezirk"'],
      ['"Ä ""A""; B, C\r\nD"', "+49 (30) 01-23", "Berlin"],
      [""], ["Team", "", "Köln"], ["Büro", "0049 11", "Bonn"], ["  "], [""],
    ].map(row => row.join(delimiter)).join("\r\n");
    const result = preview("\uFEFF" + csv);
    expect(result.rows.map(row => row.line)).toEqual([2, 5, 6]);
    expect(result.rows[0].name).toBe('Ä "A"; B, C D');
    expect(result.xml).toContain("+49 (30) 01-23");
    expect(result.xml).toContain("0049 11");
  });

  it.each(["", "Name", "Name;Telefon", ";Tel\nA;1", "Anna;0112\nBen;02", "Name; name \nA;2",
    "Name;Telefon,Tel\nA;1,2", 'Name;Telefon\n"Anna;2', 'Name;Telefon\n"A"b;1',
    'Name;Telefon\nA"b;1', "Name;Tel\u0000\nA;2"])("rejects malformed or headerless CSV %j", input => {
      expect(() => parseCsv(input)).toThrow();
    });

  it("requires explicit, distinct mappings for unknown or competing headings", () => {
    const csv = parseCsv("Person;Telefon;Mobil\nA;0100;0111");
    expect(guessColumns(csv.headers)).toEqual({ name: "", phone: "" });
    expect(guessColumns(["Name", "Anzeigename", "Phone"])).toEqual({ name: "", phone: "Phone" });
    for (const phone of ["", "Person", "Unknown"]) {
      expect(convert(csv, { name: "Person", phone })).toBeNull();
    }
    expect(convert(csv, { name: "Person", phone: "Mobil" })?.xml).toContain("0111");
  });

  it("reports all rejected rows and excludes them even if the remaining values look usable", () => {
    const result = preview("Name,Phone\n,1\nA,\nB\nC,1,2\nD\u0000,01\nE,ABC\nF,0\u000b2\nG,+\nH,001");
    expect(result.rows.filter(row => row.error).map(row => row.line)).toEqual([2,3,4,5,6,7,8,9]);
    expect(result.count).toBe(1);
    expect(result.xml).toContain("<Name>H</Name>");
    expect(preview("Name;Tel\nA;").xml).toBe("");
  });

  it("escapes markup and preserves valid Unicode", () => {
    const result = preview("Name;Telefon\n<img src=x> & ]]> 🔔;01\nX\uffff;2");
    expect(result.xml).not.toContain("<img");
    expect(result.count).toBe(1);
    expect(new DOMParser().parseFromString(result.xml, "application/xml").querySelector("Name")?.textContent)
      .toBe("<img src=x> & ]]> 🔔");
  });

  it("flags duplicates separately from shared numbers and keeps each person", () => {
    const result = preview("Name;Telefon\nA;0100\nA;0100\nB;01 00\nC;0101");
    expect(result.count).toBe(4);
    expect(result.rows[0].warning).toContain("Doppelt");
    expect(result.rows[1].warning).toContain("Doppelt");
    expect(result.rows[2].warning).toContain("Geteilt");
    expect(result.rows[3].warning).toBeUndefined();
    expect(result.xml).toContain("01 00");
  });
});

describe("input bounds", () => {
  it("checks size before reading and rejects invalid UTF-8", async () => {
    const arrayBuffer = vi.fn().mockResolvedValue(new Uint8Array([0xc3, 0x28]).buffer);
    await expect(readCsv({ size: limits.bytes + 1, arrayBuffer })).rejects.toThrow(/MiB/);
    expect(arrayBuffer).not.toHaveBeenCalled();
    await expect(readCsv({ size: 2, arrayBuffer })).rejects.toThrow(/UTF-8/);
    arrayBuffer.mockRejectedValue(new Error("sensitive path"));
    await expect(readCsv({ size: 2, arrayBuffer })).rejects.toThrow(/gelesen/);
    arrayBuffer.mockResolvedValue(new TextEncoder().encode("\ufeff" + sample).buffer);
    expect(await readCsv({ size: 110, arrayBuffer })).toEqual(parseCsv(sample));
  });

  it("bounds columns, fields and data rows before rendering", () => {
    expect(() => parseCsv("Name;Tel\n" + ";".repeat(limits.columns))).toThrow(/Spalten/);
    expect(() => parseCsv("Name;Tel\n" + "A".repeat(limits.field + 1) + ";1")).toThrow(/Zeichen/);
    const max = "Name;Tel\n" + "A;01\n".repeat(limits.rows);
    expect(parseCsv(max).rows).toHaveLength(limits.rows);
    expect(() => parseCsv(max + "B;2")).toThrow(/Zeilen/);
  });
});

it("reports both warnings when different people share repeated entries", () => {
  const result = preview("Name;Telefon\nA;01\nA;01\nB;01\nB;01");
  expect(result.count).toBe(4);
  for (const row of result.rows) {
    expect(row.warning).toContain("Doppelt");
    expect(row.warning).toMatch(/geteilt/i);
  }
});
