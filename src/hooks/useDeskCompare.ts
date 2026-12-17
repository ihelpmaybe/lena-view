import { useCallback, useEffect, useRef, useState } from "react";
import { saveCompareOrder, sortCompareSymbols } from "../lib/compareOrder";
import { safeStorageRead, safeStorageWrite } from "./deskTypes";

type ScaleSetters = {
  mainSymbol: string;
  setPctScale: (v: boolean) => void;
  setLogScale: (v: boolean) => void;
};

/**
 * Compare overlay symbol list with pure React 19 state updaters
 * and quota-safe localStorage persistence.
 */
export function useDeskCompare({ mainSymbol, setPctScale, setLogScale }: ScaleSetters) {
  const [compare, setCompareRaw] = useState<string[]>([]);
  const compareRef = useRef(compare);
  compareRef.current = compare;
  const persistDirtyRef = useRef(false);

  useEffect(() => {
    if (!persistDirtyRef.current) return;
    persistDirtyRef.current = false;
    safeStorageWrite(() => saveCompareOrder(mainSymbol, compare));
  }, [mainSymbol, compare]);

  const commitCompare = useCallback(
    (build: (prev: string[]) => string[]) => {
      persistDirtyRef.current = true;
      setCompareRaw((prev) =>
        safeStorageRead(() => sortCompareSymbols(mainSymbol, build(prev)), build(prev)),
      );
    },
    [mainSymbol],
  );

  const setCompare = useCallback(
    (next: string[]) => {
      commitCompare(() => next.filter((s) => s && s !== mainSymbol));
    },
    [commitCompare, mainSymbol],
  );

  const toggleCompareSymbol = useCallback(
    (sym: string) => {
      if (!sym || sym === mainSymbol) return;
      const wasOn = compareRef.current.includes(sym);
      commitCompare((prev) => {
        const on = prev.includes(sym);
        return on ? prev.filter((x) => x !== sym) : [...prev, sym];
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
      commitCompare((prev) => prev.filter((x) => x !== sym));
    },
    [commitCompare],
  );

  const addCompareSymbol = useCallback(
    (sym: string) => {
      if (!sym || sym === mainSymbol) return;
      if (compareRef.current.includes(sym)) return;
      commitCompare((prev) => (prev.includes(sym) ? prev : [...prev, sym]));
      setPctScale(true);
      setLogScale(false);
    },
    [commitCompare, mainSymbol, setLogScale, setPctScale],
  );

  const reorderCompareSymbols = useCallback(
    (fromSym: string, toSym: string) => {
      if (fromSym === toSym) return;
      commitCompare((prev) => {
        const from = prev.indexOf(fromSym);
        const to = prev.indexOf(toSym);
        if (from < 0 || to < 0) return prev;
        const next = [...prev];
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item!);
        return next;
      });
    },
    [commitCompare],
  );

  return {
    compare,
    setCompare,
    toggleCompareSymbol,
    removeCompareSymbol,
    addCompareSymbol,
    reorderCompareSymbols,
  };
}
