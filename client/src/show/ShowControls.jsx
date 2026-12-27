import { useState } from 'react';
import { ROUND_META } from '../config';
import { useServerTimer } from '../hooks/useServerTimer';
import { admin, showAction } from '../net/socket';
import { useGame, useStore } from '../state/store';
import { Button, Card } from '../ui/primitives';
import { ModePicker } from './ModePicker';
import { t } from '../i18n';

// Modo espetáculo: o servidor conduz o jogo inteiro (server/src/core/ShowRunner.js).
// Os mesmos controlos servem o painel de admin e o telemóvel do anfitrião-jogador;
// `role` ('admin' | 'host') só decide por que evento seguem.

const FINALE = 'finalCountdown';
const icon = (type) => ROUND_META[type]?.icon || '🎲';

function CustomPlaylist({ onStart }) {
  const catalog = useStore((s) => s.catalog);
  const [chosen, setChosen] = useState([]);
  const nameOf = (type) => catalog.find((r) => r.type === type)?.name || type;
  const available = catalog.filter((r) => r.implemented && r.type !== FINALE && !chosen.includes(r.type));

  const move = (from, to) => {
    const next = [...chosen];
    next.splice(to, 0, ...next.splice(from, 1));
    setChosen(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <ol className="flex flex-col gap-1.5">
        {chosen.map((type, i) => (
          <li key={type} className="flex items-center gap-2 rounded-xl screen px-3 py-2">
            <span className="min-w-0 flex-1 truncate font-bold">
              {i + 1}. {icon(type)} {nameOf(type)}
            </span>
            <Button variant="ghost" className="px-3 py-1" disabled={i === 0} aria-label={t('Subir', 'Move up')} onClick={() => move(i, i - 1)}>↑</Button>
            <Button variant="ghost" className="px-3 py-1" disabled={i === chosen.length - 1} aria-label={t('Descer', 'Move down')} onClick={() => move(i, i + 1)}>↓</Button>
            <Button variant="ghost" className="px-3 py-1" aria-label={t('Tirar', 'Remove')} onClick={() => setChosen(chosen.filter((x) => x !== type))}>×</Button>
          </li>
        ))}
        <li className="rounded-xl screen px-3 py-2 font-bold opacity-60">
          {chosen.length + 1}. {icon(FINALE)} {nameOf(FINALE)}
        </li>
      </ol>
      <div className="flex flex-wrap gap-2">
        {available.map((r) => (
          <Button key={r.type} variant="ghost" className="px-3 py-2 text-sm" onClick={() => setChosen([...chosen, r.type])}>
            + {icon(r.type)} {r.name}
          </Button>
        ))}
      </div>
      <Button disabled={chosen.length === 0} onClick={() => onStart(chosen)}>
        ▶ {t('Começar com esta lista', 'Start with this list')}
      </Button>
    </div>
  );
}

// "Começar o jogo": escolhe-se a duração e o resto acontece sozinho.
export function ShowLauncher({ role, allowCustom = false }) {
  const presets = useStore((s) => s.showPresets);
  const hasTeams = useStore((s) => s.teams.length > 0);
  const [selected, setSelected] = useState(null);
  const preset = presets.find((p) => p.id === selected) || presets[0];
  const custom = allowCustom && selected === 'custom';
  if (!preset) return null;

  return (
    <Card className="flex flex-col gap-4 max-sm:p-4">
      <div>
        <h2 className="font-display text-lg text-accent">{t('Começar o jogo', 'Start the show')}</h2>
        <p className="text-sm text-cream/85">
          {t('O jogo corre sozinho até ao vencedor.', 'The game runs by itself all the way to the winner.')}
        </p>
      </div>
      <div role="group" aria-label={t('Duração', 'Length')} className="flex flex-wrap gap-2">
        {presets.map((p) => (
          <Button
            key={p.id}
            variant={!custom && p.id === preset.id ? 'primary' : 'ghost'}
            aria-pressed={!custom && p.id === preset.id}
            className="flex-1 px-3"
            onClick={() => setSelected(p.id)}
          >
            {p.name}
            <span className="block text-xs">~{p.minutes} min</span>
          </Button>
        ))}
        {allowCustom && (
          <Button variant={custom ? 'primary' : 'ghost'} aria-pressed={custom} className="flex-1 px-3" onClick={() => setSelected('custom')}>
            {t('À medida', 'Custom')}
          </Button>
        )}
      </div>
      {!hasTeams && <p className="text-sm text-cream/85">{t('À espera da primeira equipa', 'Waiting for the first team')}</p>}
      {custom ? (
        <CustomPlaylist onStart={(rounds) => showAction(role, 'startShow', { preset: 'custom', rounds })} />
      ) : (
        <>
          <p className="text-sm text-cream/85">{preset.rounds.map((r) => `${icon(r.type)} ${r.name}`).join(' · ')}</p>
          <Button className="py-4 text-lg" disabled={!hasTeams} onClick={() => showAction(role, 'startShow', { preset: preset.id })}>
            ▶ {t('Começar o jogo', 'Start the show')}
          </Button>
        </>
      )}
    </Card>
  );
}

function NextIn({ autoAdvance }) {
  const left = useServerTimer(autoAdvance.deadline);
  const seconds = Math.ceil((autoAdvance.remainingMs ?? left) / 1000);
  return <span className="tabular-nums">{t(`avança em ${seconds} s`, `moving on in ${seconds}s`)}</span>;
}

// Com um espetáculo a correr (ou acabado): onde vamos, o que vem a seguir e os comandos.
export function ShowBar({ role }) {
  const show = useStore((s) => s.show);
  const game = useGame();
  // parar é a única ação sem volta atrás: pede um segundo toque, na mesma ronda
  const [stopArmedAt, setStopArmedAt] = useState(null);
  // o anfitrião também está a jogar: os comandos não podem ficar ao pé das respostas
  const [open, setOpen] = useState(role === 'admin');
  if (!show) return null;

  if (!show.running) {
    return (
      <div className="flex flex-col gap-2">
        <Button className="py-4 text-lg" onClick={() => showAction(role, 'playAgain')}>
          ↻ {t('Jogar outra vez', 'Play again')}
        </Button>
        <p className="text-center text-xs text-cream/85">
          {t('As mesmas equipas, perguntas novas, pontos a zero', 'Same teams, new questions, scores back to zero')}
        </p>
        {open ? (
          <ShowLauncher role={role} allowCustom={role === 'admin'} />
        ) : (
          <Button variant="ghost" className="px-3 py-2 text-sm" onClick={() => setOpen(true)}>
            {t('Mudar a duração', 'Change the length')}
          </Button>
        )}
      </div>
    );
  }

  const paused = !!game?.paused;
  const between = game?.phase === 'intermission';
  const stopArmed = stopArmedAt === show.index;

  return (
    <div className="flex flex-col gap-2">
      <p className="flex flex-wrap justify-between gap-x-3 text-sm text-cream/85">
        <span>
          {t('Ronda', 'Round')} {show.index + 1}/{show.playlist.length}
          {show.next && ` · ${t('a seguir', 'next')}: ${show.next.name}`}
        </span>
        {show.autoAdvance && <NextIn autoAdvance={show.autoAdvance} />}
      </p>
      {role === 'host' && (
        <Button variant="ghost" className="px-3 py-2 text-sm" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? t('Fechar comandos', 'Hide controls') : t('👑 Comandos do jogo', '👑 Game controls')}
        </Button>
      )}
      {open && <div className="grid grid-cols-2 gap-3">
        {/* no telemóvel a pausa é de todos: vive no cabeçalho (PauseControls) */}
        {role === 'admin' && (
          <Button className="px-3" onClick={paused ? admin.resume : admin.pause}>
            {paused ? t('▶ Retomar', '▶ Resume') : t('⏸ Pausar', '⏸ Pause')}
          </Button>
        )}
        <Button variant="ghost" className="px-3" onClick={() => showAction(role, 'skipPhase')}>
          {t('Avançar já', 'Move on now')} ▸
        </Button>
        <Button variant="ghost" className="px-3" disabled={between} onClick={() => showAction(role, 'skipRound', { index: show.index })}>
          {t('Saltar a ronda', 'Skip the round')}
        </Button>
        <Button
          variant={stopArmed ? 'danger' : 'ghost'}
          className={`px-3 ${role === 'host' ? 'col-span-2' : ''}`}
          onClick={() => {
            if (stopArmed) showAction(role, 'stopShow');
            setStopArmedAt(stopArmed ? null : show.index);
          }}
        >
          {stopArmed ? t('Parar mesmo?', 'Really stop?') : t('Modo manual', 'Manual mode')}
        </Button>
      </div>}
    </div>
  );
}

// Painel de admin: antes de começar escolhe-se o modo e a lista; depois conduz-se.
export function AdminShowPanel() {
  const show = useStore((s) => s.show);
  const { phase, playMode } = useGame() || {};
  if (show) {
    return (
      <Card className="mb-4 flex flex-col gap-3">
        <h2 className="font-display text-lg text-accent">
          {show.running ? t('O jogo corre sozinho', 'The show is running') : t('Jogo terminado', 'Game over')}
        </h2>
        <ShowBar role="admin" />
      </Card>
    );
  }
  if (phase !== 'lobby') return null;
  return (
    <div className="mb-5 flex flex-col gap-5">
      <ModePicker role="admin" />
      {playMode !== 'hosted' && <ShowLauncher role="admin" allowCustom />}
    </div>
  );
}
