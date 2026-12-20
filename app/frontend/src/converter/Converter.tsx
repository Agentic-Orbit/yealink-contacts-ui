import { useMemo, useRef, useState, type DragEvent } from "react";

import { CsvError, parseCsv, readCsv, sample, type Csv } from "./csv";
import { de, fileInfo, summary } from "./de";
import { convert, guessColumns, type Mapping } from "./directory";
import { Guide } from "./Guide";
import { Icon } from "./Icon";
import { Preview } from "./Preview";

type Source = { filename: string; csv: Csv };
type State = { reading?: boolean; error?: string; source?: Source };

function Header() {
  return (
    <header>
      <div className="bar row">
        <div className="brand">
          <svg width="37" height="24" viewBox="0 0 37 24" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
            <path d="M1 22 10 2l9 20M5 14h10" /><circle cx="26" cy="12" r="9.5" />
          </svg>
          Agentic Orbit<span>{de.tools}</span>
        </div>
        <span className="ok"><Icon name="lock" />{de.private}</span>
      </div>
    </header>
  );
}

type PickerProps = {
  onFiles: (files: FileList) => void;
  onSample: () => void;
  error?: string;
};

function Picker({ onFiles, onSample, error }: PickerProps) {
  const input = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState(false);
  function drop(event: DragEvent) {
    event.preventDefault();
    setActive(false);
    onFiles(event.dataTransfer.files);
  }
  return (
    <>
      {error && <p className="warn" role="alert"><Icon name="warning" />{error}</p>}
      <div className="panel picker">
        <div data-dropzone="" className={active ? "drop active" : "drop"}
          onDragOver={event => { event.preventDefault(); setActive(true); }}
          onDragLeave={() => setActive(false)} onDrop={drop}>
          <Icon name="upload" />
          <h2>{de.drop}</h2>
          <span>{de.limits}</span>
          <input ref={input} hidden type="file" accept=".csv,.tsv,text/csv,text/tab-separated-values"
            aria-label={de.choose} onChange={event => {
              if (event.target.files?.length) onFiles(event.target.files);
              event.target.value = "";
            }} />
          <button id="choose" className="primary" onClick={() => input.current?.click()}>{de.choose}</button>
        </div>
        <section className="example">
          <h2>{de.format}</h2>
          <p>{de.columns} {de.fields}</p>
          <table>
            <thead><tr><th>Name</th><th>Telefon geschäftlich</th></tr></thead>
            <tbody><tr><td>Empfang</td><td>0100</td></tr><tr><td>Service</td><td>0114</td></tr></tbody>
          </table>
          <button onClick={onSample}>{de.sample}<Icon name="arrow" /></button>
        </section>
      </div>
    </>
  );
}

function download(xml: string) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(new Blob([xml], { type: "application/xml;charset=utf-8" }));
  try {
    link.href = url;
    link.download = "telefonbuch.xml";
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}

function Workspace({ source, reset }: { source: Source; reset: () => void }) {
  const { filename, csv } = source;
  const [mapping, setMapping] = useState(() => guessColumns(csv.headers));
  const result = useMemo(() => convert(csv, mapping), [csv, mapping]);
  const [status, setStatus] = useState<"idle" | "started" | "failed">("idle");
  function save() {
    if (!result?.xml) return;
    try {
      download(result.xml);
      setStatus("started");
    } catch {
      setStatus("failed");
    }
  }
  function change(next: Mapping) {
    setMapping(next);
    setStatus("idle");
  }
  return (
    <>
      <div className="panel work">
        <section className="controls">
          <div className="row"><h2>{de.file}</h2><button onClick={reset}>{de.reset}</button></div>
          <div className="filename">
            <Icon name="file" />
            <div><strong>{filename}</strong><span>{fileInfo(csv.rows.length, csv.delimiter)}</span></div>
          </div>
          {(["name", "phone"] as const).map(key =>
            <label key={key}>
              {de[key]}
              <select value={mapping[key]} onChange={e => change({ ...mapping, [key]: e.target.value })}>
                <option value="">{de.select}</option>
                {csv.headers.map(header => <option key={header} value={header}>{header}</option>)}
              </select>
              <Icon name="down" />
            </label>)}
        </section>
        <Preview key={JSON.stringify(mapping)} result={result} />
        <div className="actions">
          <button className="primary" disabled={!result?.xml} onClick={save}>
            <Icon name="download" />{de.download}
          </button>
          <div role="status">
            {result && <p>{summary(result.count, result.rows.length - result.count)}</p>}
            {result?.count === 0 && <p className="warn">{de.none}</p>}
            {status === "started" && <span className="sr">{de.started}</span>}
            {status === "failed" && <p className="warn">{de.failed}</p>}
          </div>
        </div>
      </div>
      <Guide downloaded={status === "started"} />
    </>
  );
}

export function Converter() {
  const [state, setState] = useState<State>({});
  const pending = useRef<File | null>(null);
  function reset() {
    pending.current = null;
    setState({});
    requestAnimationFrame(() => document.getElementById("choose")?.focus());
  }
  async function load(files: FileList) {
    if (files.length !== 1) return setState({ error: de.onlyOne });
    const file = files[0];
    pending.current = file;
    setState({ reading: true });
    try {
      const csv = await readCsv(file);
      if (pending.current === file) setState({ source: { filename: file.name, csv } });
    } catch (error) {
      if (pending.current === file) setState({ error: error instanceof CsvError ? error.message : de.unreadable });
    } finally {
      if (pending.current === file) pending.current = null;
    }
  }
  function example() {
    setState({ source: { filename: "team-beispiel.csv", csv: parseCsv(sample) } });
  }
  return (
    <div className="app" onDragOver={e => e.preventDefault()} onDrop={e => e.preventDefault()}>
      <Header />
      <main>
        <h1>{de.title}</h1>
        <p className="intro">{de.intro}</p>
        {state.source ? <Workspace source={state.source} reset={reset} /> : <>
          {state.reading ? <div className="panel row loading">
            <span role="status">{de.loading}</span><button onClick={reset}>{de.reset}</button>
          </div> : <Picker onFiles={load} onSample={example} error={state.error} />}
          <Guide downloaded={false} />
        </>}
      </main>
    </div>
  );
}
