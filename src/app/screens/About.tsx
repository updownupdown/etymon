import { useState } from "react";
import { SOURCES } from "../../core/sources";
import { exportData, importData, type ExportFile } from "../../core/storage";

export function About() {
  const [status, setStatus] = useState("");

  async function onExport() {
    const data = await exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `etymon-${data.exportedAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setStatus(`Exported ${data.cards.length} words and ${data.captures.length} captures.`);
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    try {
      await importData(JSON.parse(await file.text()) as ExportFile);
      setStatus("Imported. Your words and captures were replaced with the file's.");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Couldn't read that file.");
    }
  }

  return (
    <section>
      <h1>About Etymon</h1>
      <p>Learn English words through the roots they share.</p>

      <h2>Your data</h2>
      <p className="muted">
        Everything you learn is stored on this device only. Export a copy to keep it safe or move it
        to another device.
      </p>
      <div className="row">
        <button onClick={onExport}>Export</button>
        <label className="button secondary">
          Import
          <input
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => onImport(e.target.files?.[0])}
          />
        </label>
      </div>
      {status && <p role="status">{status}</p>}

      <h2>Sources and credits</h2>
      <ul className="sources">
        {Object.values(SOURCES)
          .filter((s) => s.url)
          .map((s) => (
            <li key={s.id}>
              <a href={s.url}>{s.name}</a>,{" "}
              {s.licenceUrl ? <a href={s.licenceUrl}>{s.licence}</a> : s.licence}
            </li>
          ))}
      </ul>
      <p className="muted">
        Definitions, etymologies and examples from Wiktionary are shared under CC BY-SA 4.0; each
        one links to its entry. Word origins on Etymonline are linked, never copied.
      </p>
    </section>
  );
}
