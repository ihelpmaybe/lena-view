import { useCallback, useEffect, useState } from "react";
import { loadLocalCollection, saveLocalCollection } from "../lib/localPanelContent";

export function useLocalCollection<T extends { id: string }>(
  key: string,
  parse: (item: unknown) => T,
) {
  const [items, setItems] = useState<T[]>(() => loadLocalCollection(key, parse));

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === key || e.key === null) setItems(loadLocalCollection(key, parse));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key, parse]);

  const update = useCallback(
    (change: (current: T[]) => T[]) => {
      const next = change(loadLocalCollection(key, parse));
      saveLocalCollection(key, next);
      setItems(next);
    },
    [key, parse],
  );

  return { items, update };
}
