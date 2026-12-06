import { useEffect, useState } from "react";
import {
  LIBRARY_EVENT,
  readRecent,
  readSaved,
  recordView,
  removeSaved,
  toggleSaved,
  type RecentEntry,
} from "@/lib/library";

export function useLibrary() {
  const [saved, setSaved] = useState<string[]>([]);
  const [recent, setRecent] = useState<RecentEntry[]>([]);

  useEffect(() => {
    const sync = () => {
      setSaved(readSaved());
      setRecent(readRecent());
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener(LIBRARY_EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(LIBRARY_EVENT, sync);
    };
  }, []);

  return {
    saved,
    recent,
    isSaved: (id: string) => saved.includes(id),
    toggleSaved,
    removeSaved,
    recordView,
  };
}
