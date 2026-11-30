'use client';

// IL MENU DEL SUPERADMIN SUL TELEFONO (0.256.63).
//
// Stessa forma del cassetto dello spazio (src/components/spazio/MenuSpazio.tsx):
// la barra è larga 320 px e sotto `md` se la mangiava tutto il contenuto. Sotto
// `md` diventa un cassetto che si apre da sinistra, chiuso all'inizio; da `md`
// in su resta la barra fissa e il bottone non si vede.
//
// Lo stato vive qui perché il bottone sta nel contenuto (in flusso, sopra la
// barra di stato) e il cassetto è un fratello: senza un contesto i due non si
// parlerebbero. La navigazione richiude il cassetto — la voce scelta è quella
// che si vuole vedere — e anche Esc, per chi ha aperto il menu per sbaglio.

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Menu } from 'lucide-react';

interface StatoMenu {
  aperto: boolean;
  apri: () => void;
  chiudi: () => void;
}

const CONTESTO = createContext<StatoMenu | null>(null);

export function FornitoreMenuSuperadmin({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [aperto, setAperto] = useState(false);

  useEffect(() => {
    setAperto(false);
  }, [pathname]);

  useEffect(() => {
    if (!aperto) return;
    const suTasto = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAperto(false);
    };
    window.addEventListener('keydown', suTasto);
    return () => window.removeEventListener('keydown', suTasto);
  }, [aperto]);

  const valore = useMemo<StatoMenu>(
    () => ({ aperto, apri: () => setAperto(true), chiudi: () => setAperto(false) }),
    [aperto]
  );

  return <CONTESTO.Provider value={valore}>{children}</CONTESTO.Provider>;
}

export function useMenuSuperadmin(): StatoMenu {
  const stato = useContext(CONTESTO);
  if (!stato) throw new Error('useMenuSuperadmin richiede FornitoreMenuSuperadmin.');
  return stato;
}

/** Il bottone del cassetto: solo sotto `md`, in cima al contenuto. */
export function BottoneMenuSuperadmin({ descrizione }: { descrizione: string }) {
  const { aperto, apri } = useMenuSuperadmin();

  return (
    <div className="flex items-center gap-2 border-b border-zinc-800 bg-zinc-950 px-4 py-2 md:hidden print:hidden">
      <button
        type="button"
        onClick={apri}
        aria-label="Apri il menu"
        aria-expanded={aperto}
        aria-controls="menu-superadmin"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-300"
      >
        <Menu className="w-3.5 h-3.5" /> Menu
      </button>
      <span className="min-w-0 truncate text-[11px] font-bold uppercase tracking-wider text-zinc-400">
        {descrizione}
      </span>
    </div>
  );
}
