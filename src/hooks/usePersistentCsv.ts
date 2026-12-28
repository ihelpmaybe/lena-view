import { useEffect, useRef, useState } from "react";
import type { Bar } from "../data/ohlc";
import { DESK_STORAGE_PREFIX, readDeskStorage, writeDeskStorage } from "./usePersistentState";

type CsvData = { bars: Bar[] | null; label: string | null };

function valid(value: unknown): value is CsvData {
  if (!value || typeof value !== "object") return false;
  const v = value as CsvData;
  if (v.label !== null && typeof v.label !== "string") return false;
  return v.bars === null || (Array.isArray(v.bars) && v.bars.every((b) =>
    b && [b.time, b.open, b.high, b.low, b.close, b.volume].every(Number.isFinite)));
}

function csvDb<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("lena-view-csv", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("data");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction("data", mode);
        const request = action(tx.objectStore("data"));
        tx.oncomplete = () => { db.close(); resolve(request.result); };
        tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
      } catch (error) {
        db.close();
        reject(error);
      }
    };
  });
}

export function usePersistentCsv() {
  const [data, setData] = useState<CsvData>(() => {
    const saved = readDeskStorage("csv");
    return valid(saved) ? saved : { bars: null, label: null };
  });
  const initial = useRef(data);
  const current = useRef(data);
  current.current = data;

  useEffect(() => {
    if (readDeskStorage("csv") !== "indexeddb") return;
    let cancelled = false;
    void csvDb("readonly", (store) => store.get("csv")).then((saved) => {
      if (!cancelled && current.current === initial.current && valid(saved)) {
        initial.current = saved;
        setData(saved);
      }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (data === initial.current) return;
    initial.current = data;
    try {
      window.localStorage.setItem(DESK_STORAGE_PREFIX + "csv", JSON.stringify(data));
    } catch {
      void csvDb("readwrite", (store) => store.put(data, "csv")).then(() => {
        if (current.current !== data) return;
        try {
          window.localStorage.setItem(DESK_STORAGE_PREFIX + "csv", JSON.stringify("indexeddb"));
        } catch {
          try {
            window.localStorage.removeItem(DESK_STORAGE_PREFIX + "csv");
            writeDeskStorage("csv", "indexeddb");
          } catch {
            // Browser storage is unavailable.
          }
        }
      }).catch(() => {});
    }
  }, [data]);

  const setCsvBars = (bars: Bar[] | null) => setData((prev) => ({ ...prev, bars }));
  const setCsvLabel = (label: string | null) => setData((prev) => ({ ...prev, label }));
  return { csvBars: data.bars, csvLabel: data.label, setCsvBars, setCsvLabel };
}
