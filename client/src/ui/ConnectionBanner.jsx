import { useConnection } from '../state/store';
import { t } from '../i18n';

// Faixa fixa no topo quando a ligação cai. O resync é automático (useHello
// re-anuncia no reconnect e o servidor manda state:sync).
export function ConnectionBanner() {
  const connection = useConnection();
  if (connection === 'online') return null;
  return (
    <div className="fixed inset-x-0 top-0 z-50 bg-danger/95 px-4 py-2 text-center text-sm font-bold text-white animate-pulse">
      {connection === 'connecting' ? t('A ligar ao jogo…', 'Connecting to the game…') : t('Ligação perdida — a religar…', 'Connection lost — reconnecting…')}
    </div>
  );
}
