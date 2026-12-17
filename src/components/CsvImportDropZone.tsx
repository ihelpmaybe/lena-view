import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { parseOhlcCsv } from "../lib/csvBarFeed";
import type { Bar } from "../data/ohlc";

type Props = {
  onBars: (bars: Bar[], fileName: string) => void;
};

const MAX_CSV_BYTES = 15 * 1024 * 1024;
const CSV_EXT_RE = /\.(csv|txt)$/i;

/** Local CSV BarFeed import drop zone. */
export function CsvImportDropZone({ onBars }: Props) {
  const [hint, setHint] = useState("Drop OHLC CSV here · or choose a file");
  const [isError, setIsError] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fail = (message: string) => {
    setIsError(true);
    setHint(message);
  };

  const ingest = useCallback(
    async (file: File) => {
      if (file.size === 0) {
        fail(`${file.name} is empty.`);
        return;
      }
      if (file.size > MAX_CSV_BYTES) {
        fail(`${file.name} exceeds 15 MB local CSV limit.`);
        return;
      }
      if (
        file.type &&
        !file.type.startsWith("text/") &&
        !file.type.includes("csv") &&
        !CSV_EXT_RE.test(file.name)
      ) {
        fail(`${file.name} does not look like a CSV file.`);
        return;
      }
      setBusy(true);
      setIsError(false);
      try {
        const text = await file.text();
        if (!mountedRef.current) return;
        const { bars, skipped, rowCount } = parseOhlcCsv(text);
        if (!bars.length) {
          fail(
            `No valid OHLC bars parsed from ${file.name} (${rowCount} rows, ${skipped} skipped). Expected: time, open, high, low, close.`,
          );
          return;
        }
        onBars(bars, file.name);
        setIsError(false);
        setHint(`Loaded ${bars.length} bars from ${file.name}${skipped ? ` · skipped ${skipped}` : ""}`);
      } catch (e) {
        if (!mountedRef.current) return;
        fail(e instanceof Error ? e.message : "CSV parse failed.");
      } finally {
        if (mountedRef.current) setBusy(false);
      }
    },
    [onBars],
  );

  const onDrop = (e: DragEvent) => {
    setIsDragOver(false);
    if (!e.dataTransfer.files?.length) return;
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) void ingest(file);
  };

  return (
    <div
      className={`csv-drop${busy ? " is-busy" : ""}${isDragOver ? " is-over" : ""}`}
      onDragEnter={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setIsDragOver(false);
      }}
      onDrop={onDrop}
    >
      <p
        role={isError ? "alert" : "status"}
        aria-live={isError ? "assertive" : "polite"}
        style={{
          margin: "0 0 8px",
          fontSize: 12,
          color: isError ? "var(--lena-dn, #ef5350)" : undefined,
        }}
      >
        {hint}
      </p>
      <input
        type="file"
        accept=".csv,text/csv"
        aria-label="Choose OHLC CSV file"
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
