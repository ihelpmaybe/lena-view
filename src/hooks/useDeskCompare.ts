import { useCallback, useEffect, useRef } from "react";
import { usePersistentState } from "./usePersistentState";
import { saveCompareOrder, sortCompareSymbols } from "../lib/compareOrder";
import { safeStorageRead, safeStorageWrite } from "./deskTypes";

type ScaleSetters = {
  mainSymbol: string;
  setPctScale: (v: boolean) => void;
  setLogScale: (v: boolean) => void;
};

function normSym(sym: string): string {
  return sym.trim().toUpperCase();
}

function uniqueCompareSymbols(list: string[], mainSymbol: string): string[] {
  const mainKey = normSym(mainSymbol);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of list) {
    const trimmed = raw.trim();
    const key = trimmed.toUpperCase();
    if (!key || key === mainKey || seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

/**
 * Compare overlay symbol list with pure React 19 state updaters,
 * duplicate/self-compare prevention, and quota-safe localStorage persistence.
 */
export function useDeskCompare({ mainSymbol, setPctScale, setLogScale }: ScaleSetters) {
  const [compare, setCompareRaw] = usePersistentState<string[]>("compare", [], (value) =>
    Array.isArray(value)
      ? uniqueCompareSymbols(value.filter((s): s is string => typeof s === "string"), mainSymbol)
      : undefined,
  );
  const compareRef = useRef(compare);
  compareRef.current = compare;
  const persistDirtyRef = useRef(false);

  // Drop mainSymbol from compare overlays if the user switches the chart onto it.
  useEffect(() => {
    const mainKey = normSym(mainSymbol);
    setCompareRaw((prev) => {
      const next = prev.filter((s) => normSym(s) !== mainKey);
      return next.length === prev.length ? prev : next;
    });
  }, [mainSymbol]);

  useEffect(() => {
    if (!persistDirtyRef.current) return;
    persistDirtyRef.current = false;
    safeStorageWrite(() => saveCompareOrder(mainSymbol, compare));
  }, [mainSymbol, compare]);

  const commitCompare = useCallback(
    (build: (prev: string[]) => string[]) => {
      persistDirtyRef.current = true;
      setCompareRaw((prev) => {
        const cleaned = uniqueCompareSymbols(build(prev), mainSymbol);
        return safeStorageRead(() => sortCompareSymbols(mainSymbol, cleaned), cleaned);
      });
    },
    [mainSymbol],
  );

  const setCompare = useCallback(
    (next: string[]) => {
      commitCompare(() => next);
    },
    [commitCompare],
  );

  const toggleCompareSymbol = useCallback(
    (sym: string) => {
      const trimmed = sym.trim();
      const key = normSym(trimmed);
      if (!key || key === normSym(mainSymbol)) return;
      const wasOn = compareRef.current.some((x) => normSym(x) === key);
      commitCompare((prev) => {
        const on = prev.some((x) => normSym(x) === key);
        return on ? prev.filter((x) => normSym(x) !== key) : [...prev, trimmed];
      });
      if (!wasOn) {
        setPctScale(true);
        setLogScale(false);
      }
    },
    [commitCompare, mainSymbol, setLogScale, setPctScale],
  );

  const removeCompareSymbol = useCallback(
    (sym: string) => {
      const key = normSym(sym);
      if (!key) return;
      commitCompare((prev) => prev.filter((x) => normSym(x) !== key));
    },
    [commitCompare],
  );

  const addCompareSymbol = useCallback(
    (sym: string) => {
      const trimmed = sym.trim();
      const key = normSym(trimmed);
      if (!key || key === normSym(mainSymbol)) return;
      if (compareRef.current.some((x) => normSym(x) === key)) return;
      commitCompare((prev) =>
        prev.some((x) => normSym(x) === key) ? prev : [...prev, trimmed],
      );
      setPctScale(true);
      setLogScale(false);
    },
    [commitCompare, mainSymbol, setLogScale, setPctScale],
  );

  const reorderCompareSymbols = useCallback(
    (fromSym: string, toSym: string) => {
      if (normSym(fromSym) === normSym(toSym)) return;
      commitCompare((prev) => {
        const from = prev.findIndex((x) => normSym(x) === normSym(fromSym));
        const to = prev.findIndex((x) => normSym(x) === normSym(toSym));
        if (from < 0 || to < 0) return prev;
        const next = [...prev];
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item!);
        return next;
      });
    },
    [commitCompare],
  );

  const restoreCompare = useCallback((next: string[], restoredMainSymbol: string) => {
    persistDirtyRef.current = true;
    setCompareRaw(uniqueCompareSymbols(next, restoredMainSymbol));
  }, []);

  return {
    compare,
    setCompare,
    restoreCompare,
    toggleCompareSymbol,
    removeCompareSymbol,
    addCompareSymbol,
    reorderCompareSymbols,
  };
}
