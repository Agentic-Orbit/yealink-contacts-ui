import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { Converter } from "./Converter";
import { sample } from "./csv";

const button = (name: string) => screen.getByRole("button", { name });
const openSample = () => fireEvent.click(button("Mit Beispieldaten testen"));
const drop = (...files: unknown[]) => fireEvent.drop(document.querySelector("[data-dropzone]")!, {
  dataTransfer: { files },
});
const asFile = (contents: string, name = "demo.csv") => ({
  name, size: contents.length, arrayBuffer: async () => new TextEncoder().encode(contents).buffer,
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("shows omissions, supports tab keys and revokes each local download", async () => {
  const user = userEvent.setup();
  const revokeObjectURL = vi.fn();
  const createObjectURL = vi.fn(() => "blob:local");
  vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(<Converter />);
  openSample();
  expect(screen.getByText("Werkstatt")).toBeVisible();
  expect(screen.getByText("4 Kontakte · 1 Zeile ausgelassen")).toBeVisible();
  screen.getByRole("tab", { name: "Kontakte" }).focus();
  await user.keyboard("{ArrowRight}");
  expect(screen.getByRole("tab", { name: "XML" })).toHaveFocus();
  expect(screen.getByRole("tabpanel")).toHaveTextContent("Lager &amp; Versand");
  await user.keyboard("{Home}");
  expect(screen.getByRole("tab", { name: "Kontakte" })).toHaveFocus();
  await user.click(button("XML herunterladen"));
  expect(createObjectURL).toHaveBeenCalledOnce();
  await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith("blob:local"));
  expect(screen.getByText(/Remote Phonebook/)).toBeVisible();
  await user.selectOptions(screen.getByLabelText("Rufnummer"), "Name");
  expect(button("XML herunterladen")).toBeDisabled();
  expect(document.querySelector("details")).not.toHaveAttribute("open");
  await user.click(button("Zurücksetzen"));
  expect(screen.queryByText("Werkstatt")).toBeNull();
  expect(screen.queryByRole("combobox")).toBeNull();
  await waitFor(() => expect(button("CSV auswählen")).toHaveFocus());
});

it("rejects multiple files, recovers and blocks an empty result", async () => {
  render(<Converter />);
  drop(asFile(sample), asFile(sample));
  expect(await screen.findByRole("alert")).toBeVisible();
  drop(asFile("Name,Phone\nWerkstatt,"));
  expect(await screen.findByText("Werkstatt")).toBeVisible();
  expect(button("XML herunterladen")).toBeDisabled();
  expect(screen.getByRole("tab", { name: "XML" })).toBeDisabled();
});

it("discards a late file read after reset", async () => {
  let resolve!: (value: ArrayBuffer) => void;
  const promise = new Promise<ArrayBuffer>(done => { resolve = done; });
  render(<Converter />);
  drop({ name: "alt.csv", size: 40, arrayBuffer: () => promise });
  fireEvent.click(button("Zurücksetzen"));
  openSample();
  resolve(new TextEncoder().encode("Name;Telefon\nLate;0000").buffer);
  await promise;
  await waitFor(() => expect(screen.getByText("Werkstatt")).toBeVisible());
  expect(screen.queryByText("Late")).toBeNull();
});

it("can isolate a late omission from a long list and review shared numbers", async () => {
  render(<Converter />);
  drop(asFile("Name,Phone\n" + "Team,0112\n".repeat(75) + "Ende,\nZentrale,0112"));
  expect(await screen.findByText("76 Kontakte · 1 Zeile ausgelassen")).toBeVisible();
  fireEvent.click(button("Weiter"));
  expect(screen.getByText("Geteilte Rufnummer")).toBeVisible();
  fireEvent.click(button("Zurück"));
  fireEvent.click(button("Nur ausgelassene Zeilen"));
  expect(screen.getByText("Ende")).toBeVisible();
  expect(screen.getByText("77")).toBeVisible();
  expect(screen.queryByText("Team")).toBeNull();
});

it("lets a user retry the same file and clear an unreadable input", async () => {
  render(<Converter />);
  const input = screen.getByLabelText("CSV auswählen");
  const click = vi.spyOn(input, "click");
  fireEvent.click(button("CSV auswählen"));
  expect(click).toHaveBeenCalledOnce();
  const zone = document.querySelector("[data-dropzone]")!;
  fireEvent.dragOver(zone);
  expect(zone).toHaveClass("active");
  fireEvent.dragLeave(zone);
  expect(zone).not.toHaveClass("active");
  fireEvent.change(input, { target: { files: [asFile("not CSV")] } });
  expect(await screen.findByRole("alert")).toHaveTextContent("Kopfzeile");
  fireEvent.change(screen.getByLabelText("CSV auswählen"), { target: { files: [asFile("Name,Tel\nA,0")] } });
  expect(await screen.findByText("1 Kontakt · 0 Zeilen ausgelassen")).toBeVisible();
  expect(screen.getByText("1 Zeile · UTF-8 · Komma")).toBeVisible();
});

it("recovers from a blocked download without exposing the exception", () => {
  vi.stubGlobal("URL", { createObjectURL: () => { throw Error("secret details"); } });
  render(<Converter />);
  openSample();
  fireEvent.click(button("XML herunterladen"));
  expect(screen.getByRole("status")).toHaveTextContent("Download konnte nicht");
  expect(screen.queryByText(/secret details/)).toBeNull();
});
