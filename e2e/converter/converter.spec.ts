import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

async function openFile(page: Page, csv: string) {
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "CSV auswählen" }).press("Enter");
  await (await chooser).setFiles({
    name: "test-team.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });
}

async function downloadPreview(page: Page) {
  await page.getByRole("tab", { name: "XML" }).click();
  const preview = await page.locator("pre").evaluate((element) => element.textContent ?? "");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "XML herunterladen" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.xml$/i);
  expect(await readFile(await file.path())).toEqual(Buffer.from(preview, "utf8"));
  return preview;
}

test("exports the sample offline, explains the omission and opens the phone guide", async ({ page, context }) => {
  await page.goto("./");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Mit Beispieldaten testen" }).press("Enter");
  await expect(page.getByText("4 Kontakte · 1 Zeile ausgelassen")).toBeVisible();
  await expect(page.getByText(/Werkstatt/)).toBeVisible();
  await expect(page.getByText(/nummer fehlt/i)).toBeVisible();
  const xml = await downloadPreview(page);
  expect(xml).toContain("Lager &amp; Versand");
  const entries = await page.evaluate((text) => {
    const doc = new DOMParser().parseFromString(text, "application/xml");
    return [...doc.querySelectorAll("YealinkIPPhoneDirectory > DirectoryEntry")].map((row) => [
      row.querySelector("Name")?.textContent,
      row.querySelector("Telephone")?.textContent,
    ]);
  }, xml);
  expect(entries).toEqual([
    ["Anna Kühn", "0112"],
    ["Empfang", "0100"],
    ["Lager & Versand", "0215"],
    ["Service", "0114"],
  ]);
  await expect(page.getByText(/Remote Phonebook/)).toBeVisible();
  await page.getByRole("button", { name: "Zurücksetzen" }).click();
  await expect(page.getByRole("button", { name: "CSV auswählen" })).toBeVisible();
  await expect(page.getByText(/Anna Kühn|team-beispiel\.csv/)).toHaveCount(0);
  await expect(page.locator("input[type=file]")).toHaveValue("");
});

test("keeps file selection, remapping and downloads local even when online", async ({ page, context, baseURL }) => {
  const unexpected: string[] = [];
  let loading = true;
  await context.route("**/*", (route) => {
    const request = route.request();
    const url = request.url();
    if (loading && request.method() === "GET" && url.startsWith(baseURL!) && !new URL(url).search) {
      return route.continue();
    }
    unexpected.push(url);
    return route.abort();
  });
  await context.routeWebSocket("**/*", (socket) => {
    unexpected.push(socket.url());
    return socket.close();
  });
  page.on("console", (message) => unexpected.push(message.text()));
  page.on("pageerror", (error) => unexpected.push(error.message));
  await page.goto("./");
  await page.evaluate(async () => { await document.fonts.ready; });
  loading = false;
  await openFile(page, "\uFEFFName;Telefon;Alternativ\r\n<b>Hafen</b>;001234;+493055501\r\n");
  const phone = page.getByRole("combobox", { name: "Rufnummer" });
  await phone.selectOption({ label: "Telefon" });
  await expect(page.getByText("<b>Hafen</b>")).toBeVisible();
  expect(await downloadPreview(page)).toContain("<Telephone>001234</Telephone>");
  await phone.selectOption({ label: "Alternativ" });
  const remapped = await downloadPreview(page);
  expect(remapped).toContain("<Telephone>+493055501</Telephone>");
  expect(remapped).not.toContain("001234");
  expect(page.url()).toBe(baseURL);
  expect(await context.storageState({ indexedDB: true })).toEqual({ cookies: [], origins: [] });
  const stored = await page.evaluate(async () => ({
    sessionKeys: Object.keys(sessionStorage),
    caches: await caches.keys(),
    databases: await indexedDB.databases(),
  }));
  expect(stored).toEqual({ sessionKeys: [], caches: [], databases: [] });
  loading = true;
  await page.reload();
  await expect(page.getByRole("button", { name: "CSV auswählen" })).toBeVisible();
  await expect(page.getByText(/Hafen|test-team\.csv/)).toHaveCount(0);
  expect(unexpected).toEqual([]);
});

test("recovers from invalid CSV by dropping a file and resolving ambiguous columns", async ({ page }) => {
  await page.goto("./");
  await openFile(page, 'Name;Telefon\n"unclosed;0100');
  await expect(page.getByRole("alert")).toBeVisible();
  const download = page.getByRole("button", { name: "XML herunterladen" });
  await expect(page.getByRole("button", { name: "XML herunterladen", disabled: false })).toHaveCount(0);
  const dataTransfer = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    const csv = "Name\tTelefon\tMobil\nBüro\t0100\t0172";
    data.items.add(new File([csv], "buero.csv", { type: "text/csv" }));
    return data;
  });
  await page.locator("[data-dropzone]").dispatchEvent("drop", { dataTransfer });
  await expect(page.getByText("buero.csv")).toBeVisible();
  await expect(download).toBeDisabled();
  await page.getByRole("combobox", { name: "Rufnummer" }).selectOption({ label: "Mobil" });
  await expect(download).toBeEnabled();
  await expect(page.getByText("0172")).toBeVisible();
});

// 640 × 450 CSS pixels at 2× models a 1280 × 900 display at 200% zoom.
for (const [width, height, scale] of [[320, 640, 1], [390, 844, 1], [640, 450, 2], [1280, 900, 1]]) {
  test.describe(`layout at ${width} × ${height} (${scale}×)`, () => {
    test.use({ viewport: { width, height }, deviceScaleFactor: scale });
    test("keeps long contacts and XML inside the viewport", async ({ page }) => {
      await page.goto("./");
      const noOverflow = async () => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      };
      await noOverflow();
      const name = "Lager".repeat(12);
      await openFile(page, `Name,Telefon\n${name},0001`);
      await expect(page.getByText(name)).toBeVisible();
      await noOverflow();
      await page.getByRole("tab", { name: "XML" }).click();
      await expect(page.locator("pre")).toContainText(name);
      await noOverflow();
      await page.getByRole("tab", { name: "Kontakte" }).click();
      await expect(page.getByText(name)).toBeVisible();
    });
  });
}

test("the downloaded standalone tool opens from disk without a network", async ({ context, page }) => {
  await context.setOffline(true);
  const local = new URL("../../app/frontend/build/tools/yealink-telefonbuch/index.html", import.meta.url);
  const requests: string[] = [];
  page.on("request", request => requests.push(request.url()));
  await page.goto(local.href);
  await page.getByText("Mit Beispieldaten testen").click();
  expect(await downloadPreview(page)).toContain("Anna Kühn");
  expect(requests).toEqual([local.href]);
  await expect(page.getByRole("link", { name: /GitHub/ })).toHaveAttribute("href",
    "https://github.com/Agentic-Orbit/yealink-contacts-ui");
});

test("starts each page at the top and makes late errors easy to find", async ({ page }) => {
  await page.goto("./");
  await openFile(page, "Name;Tel\n" + "A;012\n".repeat(115) + "Ende;\n");
  const panel = page.getByRole("tabpanel");
  await page.getByRole("button", { name: "Weiter" }).click();
  await expect(panel.getByRole("cell", { name: "52", exact: true })).toBeInViewport();
  await expect(panel.getByText("Enthalten", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Nur ausgelassene Zeilen" }).click();
  await expect(panel.getByText("Ende")).toBeVisible();
  await expect(panel.getByText("117")).toBeVisible();
  await expect(panel.getByText("Rufnummer fehlt")).toBeVisible();
});
