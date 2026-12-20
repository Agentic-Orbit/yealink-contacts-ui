import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "vite";

// Bundle only the converter. A single classic script also works from file://,
// where browsers can block module imports and external fonts.
const [bundle] = await build({
  configFile: false,
  envDir: false,
  publicDir: false,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    lib: { entry: "src/converter/main.tsx", name: "YealinkConverter", formats: ["iife"] },
    write: false,
  },
});
const script = bundle.output.find(file => file.type === "chunk").code;
const css = bundle.output.find(file => file.fileName.endsWith(".css")).source;
if (bundle.output.length !== 2 || /<\/script/i.test(script) || /<\/style/i.test(css)) {
  throw new Error("Expected one inline script and stylesheet.");
}

const hash = text => "'sha256-" + createHash("sha256").update(text).digest("base64") + "'";
const licenses = await Promise.all(["@fontsource-variable/manrope", "react", "react-dom", "scheduler"]
  .map(name => readFile(`node_modules/${name}/LICENSE`, "utf8")));
const html = `<!doctype html>
<html lang="de" translate="no">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="x-dns-prefetch-control" content="off">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${hash(script)}; style-src ${hash(css)}; font-src data:; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
  <title>Yealink Telefonbuch – CSV in XML umwandeln | Agentic Orbit</title>
  <link rel="icon" href="data:,">
  <style>${css}</style>
</head>
<body>
  <div id="root"></div>
  <noscript>Bitte aktivieren Sie JavaScript für die lokale Umwandlung der CSV-Datei.</noscript>
  <script>${script}</script>
  <template id="licenses">${licenses.join("\n").replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</template>
</body>
</html>`;
const output = "build/tools/yealink-telefonbuch";
await mkdir(output, { recursive: true });
await writeFile(`${output}/index.html`, html);
console.log(`Built ${output}/index.html`);
