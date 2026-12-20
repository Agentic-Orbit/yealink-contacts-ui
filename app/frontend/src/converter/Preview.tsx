import { useRef, useState, type KeyboardEvent } from "react";
import { de } from "./de";
import type { Contact, Directory } from "./directory";
import { Icon } from "./Icon";

function ContactRow({ row }: { row: Contact }) {
  return (
    <tr>
      <td><span className="mobile">{de.line} </span>{row.line}</td>
      <td>{row.name || <span className="muted">{de.empty}</span>}</td>
      <td>{row.phone || <span className="muted">{de.empty}</span>}</td>
      <td>
        <span className={row.error ? "warn" : "ok"}>
          <Icon name={row.error ? "warning" : "check"} />
          {row.error ?? de.included}
        </span>
        {row.warning && <span className="notice">{row.warning}</span>}
      </td>
    </tr>
  );
}

const pageSize = 50;

function Contacts({ rows, toStart }: { rows: Contact[]; toStart: () => void }) {
  const [offset, setOffset] = useState(0);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const visible = onlyErrors ? rows.filter(row => row.error) : rows;
  const last = Math.min(offset + pageSize, visible.length);
  const hasWarnings = rows.some(row => row.warning);
  function move(next: number) {
    setOffset(next);
    toStart();
  }
  return (
    <>
      {rows.length > 5 && rows.some(row => row.error) &&
        <button className="filter" onClick={() => { setOnlyErrors(!onlyErrors); move(0); }}>
          {onlyErrors ? de.all : de.excluded}
        </button>}
      <table aria-label={de.contacts}>
        <thead><tr><th>{de.line}</th><th>Name</th><th>{de.phone}</th><th>{de.result}</th></tr></thead>
        <tbody>
          {visible.slice(offset, last).map(row => <ContactRow key={row.line} row={row} />)}
        </tbody>
      </table>
      {visible.length > pageSize &&
        <div className="pages">
          <button disabled={!offset} onClick={() => move(offset - pageSize)}>{de.previous}</button>
          <span role="status">{offset + 1}–{last} / {visible.length}</span>
          <button disabled={last === visible.length} onClick={() => move(last)}>{de.next}</button>
        </div>}
      <p className="footnote">{hasWarnings ? de.repeats : de.leading}</p>
    </>
  );
}

export function Preview({ result }: { result: Directory | null }) {
  const [xml, setXml] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  function toStart() {
    if (!panel.current) return;
    panel.current.scrollTop = 0;
    panel.current.focus();
  }
  function changeTab(event: KeyboardEvent<HTMLButtonElement>) {
    if (!result?.count || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? false : event.key === "End" ? true : !xml;
    setXml(next);
    document.getElementById(next ? "xml" : "contacts")?.focus();
  }
  return (
    <section className="preview">
      <div className="row">
        <h2>{de.preview}</h2>
        <div role="tablist" aria-label={de.preview}>
          {[false, true].map(isXml => (
            <button key={String(isXml)} role="tab" aria-selected={xml === isXml}
              id={isXml ? "xml" : "contacts"} aria-controls="content" tabIndex={xml === isXml ? 0 : -1}
              disabled={isXml && !result?.count} onClick={() => setXml(isXml)} onKeyDown={changeTab}>
              {isXml ? "XML" : de.contacts}
            </button>
          ))}
        </div>
      </div>
      <div ref={panel} key={String(xml)} role="tabpanel" id="content" aria-labelledby={xml ? "xml" : "contacts"} tabIndex={0}>
        {!result ? <p className="warn"><Icon name="warning" />{de.mapping}</p>
          : xml ? <pre>{result.xml}</pre> : <Contacts rows={result.rows} toStart={toStart} />}
      </div>
    </section>
  );
}
