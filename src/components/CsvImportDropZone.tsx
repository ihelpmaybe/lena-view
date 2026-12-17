import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { parseOhlcCsv } from "../lib/csvBarFeed";
import type { Bar } from "../data/ohlc";

type Props = {
  onBars: (bars: Bar[], fileName: string) => void;
};

const MAX_CSV_BYTES = 15 * 1024 * 1024;

/** Local CSV BarFeed import drop zone. */
export function CsvImportDropZone({ onBars }: Props) {
  const [hint, setHint] = useState("Drop OHLC CSV here · or choose a file");
  const [busy, setBusy] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const ingest = useCallback(
    async (file: File) => {
      if (file.size === 0) {
        setHint(`${file.name} is empty`);
        return;
      }
      if (file.size > MAX_CSV_BYTES) {
        setHint(`${file.name} exceeds 15 MB local CSV limit`);
        return;
      }
      setBusy(true);
      try {
        const text = await file.text();
        if (!mountedRef.current) return;
        const { bars, skipped, rowCount } = parseOhlcCsv(text);
        if (!bars.length) {
          setHint(`No bars parsed from ${file.name} (${rowCount} rows, ${skipped} skipped)`);
          return;
        }
        onBars(bars, file.name);
        setHint(`Loaded ${bars.length} bars from ${file.name}${skipped ? ` · skipped ${skipped}` : ""}`);
      } catch (e) {
        if (!mountedRef.current) return;
        setHint(e instanceof Error ? e.message : "CSV parse failed");
      } finally {
        if (mountedRef.current) setBusy(false);
      }
    },
    [onBars],
  );

  const onDrop = (e: DragEvent) => {
    if (!e.dataTransfer.files?.length) return;
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) void ingest(file);
  };

  return (
    <div
      className={`csv-drop${busy ? " is-busy" : ""}`}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDrop={onDrop}
    >
      <p style={{ margin: "0 0 8px", fontSize: 12 }}>{hint}</p>
      <input
        type="file"
        accept=".csv,text/csv"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void ingest(file);
          e.target.value = "";
        }}
      />
      <p style={{ margin: "8px 0 0", fontSize: 11, color: "var(--lena-muted)" }}>
        Columns: time, open, high, low, close[, volume]. Local file only — not uploaded.
      </p>
    </div>
  );
}
