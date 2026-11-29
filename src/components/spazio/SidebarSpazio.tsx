'use client';

// Sidebar del Pannello Spazio. Dashboard, Aziende, Utenti, Parametri di
// Spazio sono a livello di spazio e riservati all'Admin (mai visibili a un
// Operatore/Consultatore). Scenari (e le sue sotto-pagine Check List,
// Indici, XBRL, Report) sono filtrati per un Operatore in base ai suoi
// permessi reali (permessi_utente) — la STESSA fonte che il controllo
// d'accesso di ogni pagina userà per bloccare l'accesso diretto via URL:
// un solo posto dove i permessi sono definiti, non un elenco "spento"
// solo nell'interfaccia mentre il server lascia passare comunque.

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  Users,
  FolderOpen,
  Settings2,
  BookOpen,
  Stethoscope,
  Gauge,
  TrendingUp,
  Eye,
  X,
} from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { useMenuSpazio } from '@/components/spazio/MenuSpazio';

type LivelloPermesso = 'NESSUNO' | 'LETTURA' | 'SCRITTURA';

interface Props {
  codice: string;
  descrizione: string;
  modalita: 'SALVAGENTE' | 'ADMIN_SPAZIO' | 'OPERATORE';
  /** Solo per modalita === 'OPERATORE': permessi per modulo. */
  permessi?: Record<string, LivelloPermesso>;
}

type StatoVoce = 'pronta' | 'parziale' | 'presto';

const VOCI_MENU: {
  id: string;
  label: string;
  icon: typeof LayoutDashboard;
  stato: StatoVoce;
  soloAdmin: boolean;
  modulo?: string;
}[] = [
  { id: '', label: 'Dashboard', icon: LayoutDashboard, stato: 'pronta', soloAdmin: false },
  {
    id: 'parametri',
    label: 'Parametri di Spazio',
    icon: Settings2,
    stato: 'pronta',
    soloAdmin: true,
  },
  { id: 'utenti', label: 'Utenti', icon: Users, stato: 'pronta', soloAdmin: true },
  {
    id: 'verifica-salute',
    label: 'Verifica amministrativa',
    icon: Stethoscope,
    stato: 'pronta',
    soloAdmin: true,
  },
  // La contabile ha una vita propria a livello azienda: visura storica,
  // parametri dell'ente, bilanci XBRL e prospetto a scalare. La gestione
  // delle aziende resta raggiungibile dalle sue pagine, non da qui.
  {
    id: 'verifica-contabile',
    label: 'Verifica contabile',
    icon: Building2,
    stato: 'pronta',
    soloAdmin: true,
  },
  // Il settore sta fra la contabile e la verifica azienda perché è il ponte
  // fra le due: la contabile legge lo storico, la verifica azienda proietta, e
  // la proiezione ha bisogno di sapere dove va il settore.
  {
    id: 'studi-settore',
    label: 'Studi di settore',
    icon: TrendingUp,
    stato: 'pronta',
    soloAdmin: true,
  },
  {
    id: 'verifica-azienda',
    label: 'Verifica azienda',
    icon: Gauge,
    stato: 'pronta',
    soloAdmin: true,
  },
  // L'iconografia sta dopo tutte le verifiche e prima degli scenari: legge
  // quello che le tre direttrici hanno già accertato, mentre gli scenari
  // rappresentano il futuro («che cosa accadrebbe se»). Per questo non ha
  // una voce fra le cose da fare, ma una sua, in chiusura del percorso.
  // Il percorso resta `/ritratti`: è un indirizzo, non un'etichetta, e
  // cambiarlo romperebbe i collegamenti già in giro.
  {
    id: 'ritratti',
    label: 'Iconografie',
    icon: Eye,
    stato: 'pronta',
    soloAdmin: true,
  },
  {
    id: 'scenari',
    label: 'Scenari',
    icon: FolderOpen,
    stato: 'pronta',
    soloAdmin: false,
    modulo: 'scenari',
  },
  { id: 'normativa', label: 'Normativa CCII', icon: BookOpen, stato: 'pronta', soloAdmin: false },
];

export function SidebarSpazio({ codice, descrizione, modalita, permessi }: Props) {
  const pathname = usePathname();
  const { aperto, chiudi } = useMenuSpazio();
  const base = `/spazio/${codice}`;

  const vociVisibili = VOCI_MENU.filter((voce) => {
    if (modalita !== 'OPERATORE') return true; // Salvagente e Admin vedono tutto
    if (voce.soloAdmin) return false; // Gestione dello spazio: mai a un Operatore
    if (!voce.modulo) return true; // Dashboard, Normativa: nessun permesso specifico richiesto
    return (permessi?.[voce.modulo] || 'NESSUNO') !== 'NESSUNO';
  });

  const etichettaModalita =
    modalita === 'SALVAGENTE'
      ? 'Modalità Salvagente'
      : modalita === 'ADMIN_SPAZIO'
        ? 'Admin di Spazio'
        : 'Operatore';

  return (
    <>
      {/* Verro del cassetto: chiude al tocco fuori dal menu, e solo sul telefono. */}
      {aperto && (
        <button
          type="button"
          aria-label="Chiudi il menu"
          onClick={chiudi}
          className="fixed inset-0 z-40 bg-slate-950/50 md:hidden"
        />
      )}
      <aside
        id="menu-spazio"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 shrink-0 flex-col border-r border-slate-800 bg-slate-950 text-slate-300 transition-transform md:static md:z-auto md:h-screen md:translate-x-0 print:hidden ${
          aperto ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-800 p-4">
          <div className="min-w-0">
            <Logo variante="icon" dimensione={26} className="mb-2" />
            <div className="text-white font-black text-sm tracking-wider uppercase truncate">
              {descrizione}
            </div>
            <div className="text-[10px] text-slate-500 font-mono mt-0.5">{codice}</div>
            <div
              className={`mt-2 inline-block px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                modalita === 'SALVAGENTE'
                  ? 'bg-amber-900/40 text-amber-400'
                  : modalita === 'ADMIN_SPAZIO'
                    ? 'bg-blue-900/40 text-blue-400'
                    : 'bg-emerald-900/40 text-emerald-400'
              }`}
            >
              {etichettaModalita}
            </div>
          </div>
          <button
            type="button"
            onClick={chiudi}
            aria-label="Chiudi il menu"
            className="-mt-1 -mr-1 shrink-0 rounded p-1 text-slate-400 transition-colors hover:text-white md:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {vociVisibili.map((voce) => {
            const href = voce.id ? `${base}/${voce.id}` : base;
            const attivo = voce.id === 'scenari' ? pathname.startsWith(href) : pathname === href;
            const Icon = voce.icon;
            const soloLettura =
              modalita === 'OPERATORE' && voce.modulo && permessi?.[voce.modulo] === 'LETTURA';

            return (
              <Link
                key={voce.id || 'dashboard'}
                href={href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                  attivo
                    ? 'bg-blue-600 text-white'
                    : voce.stato === 'presto'
                      ? 'text-slate-600 hover:bg-slate-900/50'
                      : 'text-slate-300 hover:bg-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1 truncate">{voce.label}</span>
                {voce.stato === 'presto' && (
                  <span className="text-[8px] uppercase tracking-wider text-slate-600">Presto</span>
                )}
                {voce.stato === 'parziale' && (
                  <span className="text-[8px] uppercase tracking-wider text-amber-500">
                    Parziale
                  </span>
                )}
                {soloLettura && (
                  <span className="text-[8px] uppercase tracking-wider text-slate-500">
                    Sola lettura
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
