import { useState, type ChangeEvent } from "react";

type Props<T> = {
  label: string;
  accept?: string;
  parse: (content: string) => T[];
  onImport: (rows: T[], replace: boolean) => void;
  items: T[];
  filename: string;
  example: unknown;
};

export function LocalContentImport<T>({
  label,
  accept = ".json,application/json",
  parse,
  onImport,
  items,
  filename,
  example,
}: Props<T>) {
  const [replace, setReplace] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setError("");
    setMessage("");
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("Choose a file smaller than 2 MB.");
      const rows = parse(await file.text());
      onImport(rows, replace);
      setMessage(`Imported ${rows.length} ${rows.length === 1 ? "entry" : "entries"} from ${file.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      input.value = "";
    }
  };

  const download = () => {
    const blob = new Blob([JSON.stringify(items, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="lf-form">
      <label>
        {label}
        <input type="file" accept={accept} onChange={(e) => void onFile(e)} />
      </label>
      <label className="lf-check">
        <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
        Replace existing entries when importing
      </label>
      <details>
        <summary>File format</summary>
        <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 11, margin: 0 }}>
          {JSON.stringify(example, null, 2)}
        </pre>
      </details>
      <div>
        <button type="button" className="lf-btn" disabled={!items.length} onClick={download}>
          Export JSON
        </button>
      </div>
      {error && <p role="alert" className="lf-error">{error}</p>}
      {message && <p role="status" className="lf-muted">{message}</p>}
    </div>
  );
}
