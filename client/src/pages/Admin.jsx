import { useEffect, useState } from 'react';
import { Trash2, Play, Eye, SkipForward, Pause, Square, RotateCcw, Info } from 'lucide-react';
import { useStore, useGame, useRound, useCatalog } from '../state/store';
import { AdminShowPanel } from '../show/ShowControls';
import { Phase } from '../net/protocol';
import { admin } from '../net/socket';
import { useHello } from '../hooks/useHello';
import { ROUND_META } from '../config';
import { ConnectionBanner } from '../ui/ConnectionBanner';
import { Button, Card, Modal } from '../ui/primitives';
import { PresenterPicker } from '../ui/PresenterPicker';
import { TeamAvatar } from '../ui/TeamAvatar';
import { ProfilesPanel } from '../profiles/ProfilesPanel';
import { ScoreNumber } from '../ui/ScoreNumber';
import { t } from '../i18n';

const PHASE_LABELS = {
  [Phase.INTRO]: t('Intro da ronda', 'Round intro'),
  [Phase.CATEGORY_PICK]: t('Escolha de categoria', 'Category pick'),
  [Phase.STAKE_PICK]: t('Apostas', 'Bets'),
  [Phase.MEDIA]: t('Media a passar', 'Media playing'),
  [Phase.QUESTION]: t('Pergunta aberta', 'Question open'),
  [Phase.STEAL_PICK]: t('Escolha de vítima', 'Victim pick'),
  [Phase.PASS_PICK]: t('Passagem da bomba', 'Bomb pass'),
  [Phase.WHEEL]: t('Roleta a girar', 'Wheel spinning'),
  [Phase.CHALLENGE]: t('Desafio da roleta', 'Wheel challenge'),
  [Phase.DART]: t('Dardo em jogo', 'Dart in play'),
  [Phase.DUEL_PICK]: t('Desafio e apostas', 'Challenge and bets'),
  [Phase.DUEL]: t('Duelo em curso', 'Duel in progress'),
  [Phase.REVEAL]: t('Resposta revelada', 'Answer revealed'),
  [Phase.SCOREBOARD]: t('Classificação da ronda', 'Round standings'),
};

function PinGate({ onSubmit, failed }) {
  const [pin, setPin] = useState('');
  return (
    <div className="app flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
      <h1 className="font-display text-3xl text-accent">{t('Painel do Anfitrião', 'Host Panel')}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(pin);
        }}
        className="flex flex-col items-center gap-4"
      >
        <input
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
          inputMode="numeric"
          placeholder="PIN"
          className="field w-56 px-5 py-4 text-center font-display text-3xl tracking-[0.3em]"
        />
        {failed && <p className="rounded-xl bg-danger px-4 py-2 font-bold text-white animate-shake">{t('PIN errado', 'Wrong PIN')}</p>}
        <p className="max-w-xs text-center text-sm text-cream/80">
          {t('O PIN aparece na consola do servidor ao arrancar', 'The PIN shows in the server console on startup')}
        </p>
        <Button type="submit" disabled={pin.length < 4}>{t('Entrar', 'Enter')}</Button>
      </form>
    </div>
  );
}

// Modal com as regras e a pontuação de uma ronda — para o anfitrião explicar.
function RoundInfoModal({ round, onClose }) {
  if (!round) return null;
  return (
    <Modal open title={`${ROUND_META[round.type]?.icon || '🎲'} ${round.name}`} onClose={onClose}>
      <p className="mb-4 font-bold text-cream/85">{round.tagline}</p>

      <h3 className="mb-2 font-display text-base text-accent">{t('Como se joga', 'How to play')}</h3>
      <ul className="mb-4 flex flex-col gap-1.5">
        {(round.rules || []).map((rule, i) => (
          <li key={i} className="flex gap-2 text-base text-cream">
            <span className="text-accent">▸</span>
            {rule}
          </li>
        ))}
      </ul>

      <h3 className="mb-2 font-display text-base text-success">{t('Pontos', 'Points')}</h3>
      <ul className="mb-4 flex flex-col gap-1.5">
        {(round.pointsInfo || []).map((line, i) => (
          <li key={i} className="flex gap-2 text-base text-cream">
            <span className="text-success">●</span>
            {line}
          </li>
        ))}
      </ul>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>{t('Fechar', 'Close')}</Button>
        {round.implemented && (
          <Button
            onClick={() => {
              admin.startRound(round.type);
              onClose();
            }}
          >
            {t('Começar esta ronda', 'Start this round')}
          </Button>
        )}
      </div>
    </Modal>
  );
}

function RoundLauncher({ catalog }) {
  const [infoRound, setInfoRound] = useState(null);
  // Palavras Proibidas: o anfitrião escolhe o nº de perguntas ('auto' = 1 por equipa)
  const [interpCount, setInterpCount] = useState('auto');
  const startOptions = (type) =>
    type === 'interprete' && interpCount !== 'auto'
      ? { questionCount: Number(interpCount) }
      : undefined;
  return (
    <Card className="max-sm:p-4">
      <h2 className="mb-4 font-display text-xl text-accent">{t('Rondas', 'Rounds')}</h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
        {catalog.map((r) => (
          <div
            key={r.type}
            className={`flex min-w-0 flex-wrap items-center justify-end gap-x-1 rounded-2xl border-l-8 py-0.5 pr-2 ${
              r.implemented
                ? 'key key-thin border-accent text-cream hover:brightness-110'
                : 'border-stage-line bg-stage-900 opacity-50'
            }`}
          >
            <button
              disabled={!r.implemented}
              onClick={() => admin.startRound(r.type, startOptions(r.type))}
              className="flex min-w-0 flex-1 basis-[calc(100%-3.5rem)] items-center gap-3 px-3 py-2 text-left"
              title={t('Começar ronda', 'Start round')}
            >
              <span className="screen flex size-11 shrink-0 items-center justify-center rounded-xl text-2xl">{ROUND_META[r.type]?.icon || '🎲'}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-display leading-tight">
                  {r.name} {r.played && <span className="whitespace-nowrap font-body text-sm font-bold text-success">✓ {t('jogada', 'played')}</span>}
                </span>
                <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-cream/80">{r.tagline}</span>
              </span>
            </button>
            {r.type === 'interprete' && r.implemented && (
              <select
                value={interpCount}
                onChange={(e) => setInterpCount(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                className="field min-h-11 w-32 shrink-0 px-1 text-sm font-bold"
                title={t('Número de perguntas (auto = 1 por equipa)', 'Number of questions (auto = 1 per team)')}
              >
                <option value="auto">auto</option>
                {[2, 3, 4, 5, 6, 8, 10].map((n) => (
                  <option key={n} value={n}>{n} {t('perguntas', 'questions')}</option>
                ))}
              </select>
            )}
            <button
              onClick={() => setInfoRound(r)}
              className="flex size-11 shrink-0 items-center justify-center rounded-xl text-cream/85 transition-colors hover:bg-stage-700 hover:text-accent"
              title={t('Regras e pontos', 'Rules and points')}
            >
              <Info className="size-5" />
            </button>
          </div>
        ))}
      </div>
      <RoundInfoModal round={infoRound} onClose={() => setInfoRound(null)} />
    </Card>
  );
}

function GameControls({ round, paused }) {
  const inQuestion = round?.phase === Phase.QUESTION;
  return (
    <Card className="!border-accent !bg-stage-900 max-sm:p-4">
      <h2 className="mb-1 font-display text-xl text-accent">{t('Controlo', 'Controls')}</h2>
      <p className={`screen mb-4 rounded-xl px-3 py-2.5 text-base font-bold text-cream ${round && !paused ? 'on-air' : ''}`}>
        {round ? PHASE_LABELS[round.phase] || round.phase : t('Sem ronda ativa', 'No active round')}
        {round && ` · ${t('pergunta', 'question')} ${round.questionNumber}/${round.totalQuestions}`}
      </p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-4">
        <Button onClick={() => admin.next()} disabled={!round} className="col-span-2 flex items-center justify-center gap-2 rounded-2xl py-4 font-display text-xl">
          <Play className="size-4" /> {t('Avançar', 'Next')}
        </Button>
        <Button variant="ghost" onClick={() => admin.reveal()} disabled={!inQuestion} className="flex items-center justify-center gap-2">
          <Eye className="size-4" /> {t('Revelar', 'Reveal')}
        </Button>
        <Button variant="ghost" onClick={() => admin.skipQuestion()} disabled={!inQuestion} className="flex items-center justify-center gap-2">
          <SkipForward className="size-4" /> {t('Saltar', 'Skip')}
        </Button>
        <Button
          variant="ghost"
          onClick={() => (paused ? admin.resume() : admin.pause())}
          className="col-span-2 flex items-center justify-center gap-2"
        >
          <Pause className="size-4" /> {paused ? t('Retomar', 'Resume') : t('Pausar', 'Pause')}
        </Button>
        <Button variant="danger" onClick={() => admin.endRound()} disabled={!round} className="col-span-2 flex items-center justify-center gap-2">
          <Square className="size-4" /> {t('Terminar ronda', 'End round')}
        </Button>
      </div>
    </Card>
  );
}

// Seletor de temas: o Pedro escolhe que categorias aparecem aos jogadores
// nas escolhas de tema. Rondas de mistura (V/F, Reflexo, Dardo…) não são afetadas.
function ThemesPanel({ themes }) {
  if (!themes || themes.length === 0) return null;

  function toggle(category) {
    const next = themes.map((t) => (t.category === category ? { ...t, enabled: !t.enabled } : t));
    const enabled = next.filter((t) => t.enabled).map((t) => t.category);
    // todos ativos → null (sem filtro)
    admin.setCategories(enabled.length === next.length ? null : enabled);
  }

  const disabled = themes.filter((t) => !t.enabled).length;

  return (
    <Card className="max-sm:p-4">
      <h2 className="mb-1 font-display text-xl text-accent">{t('Temas nas escolhas', 'Categories on offer')}</h2>
      <p className="mb-3 text-sm text-cream/80">
        {t('O que os jogadores podem escolher', 'What players can pick')}{disabled > 0 ? t(` · ${disabled} desligado${disabled > 1 ? 's' : ''}`, ` · ${disabled} off`) : ''}
      </p>
      <div className="flex flex-col gap-1.5">
        {themes.map((theme) => (
          <button
            key={`${theme.type}-${theme.category}`}
            onClick={() => toggle(theme.category)}
            className={`flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl px-3 py-1.5 text-left text-base transition-colors ${
              theme.enabled ? 'bg-stage-800 hover:bg-stage-700' : 'bg-stage-950 text-cream/75 line-through hover:bg-stage-900'
            }`}
          >
            <span className={`size-3 shrink-0 rounded-full ${theme.enabled ? 'bg-[#7fe0a4]' : 'border-2 border-cream/60'}`} />
            <span className="min-w-0 flex-1 truncate font-bold">{theme.category}</span>
            <span className="shrink-0 text-sm text-cream/80">
              {theme.type === 'ordering' ? t('ordenação · ', 'ordering · ') : ''}{theme.count}
            </span>
          </button>
        ))}
      </div>
    </Card>
  );
}

function TeamsTable({ teams }) {
  const [kicking, setKicking] = useState(null);
  return (
    <Card className="max-sm:p-4">
      <h2 className="mb-4 font-display text-xl text-accent">{t('Equipas', 'Teams')} ({teams.length}/8)</h2>
      {teams.length === 0 && <p className="text-cream/80">{t('Ninguém entrou ainda — QR na TV', 'Nobody has joined yet — QR on the TV')}</p>}
      <div className="flex flex-col gap-2">
        {teams.map((team) => (
          <div key={team.teamId} className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1 rounded-2xl bg-stage-800 px-2.5 py-2">
            <TeamAvatar team={team} size="sm" showConnection />
            <span className="min-w-0 flex-1 basis-[calc(100%-3.5rem)] truncate text-lg font-bold sm:max-lg:basis-0">{team.name}</span>
            <button onClick={() => admin.adjustScore(team.teamId, -5)} className="key key-thin key-quiet min-h-11 min-w-11 rounded-xl font-bold">−5</button>
            <ScoreNumber value={team.score} className="w-12 text-center font-display text-lg text-accent" />
            <button onClick={() => admin.adjustScore(team.teamId, 5)} className="key key-thin key-quiet min-h-11 min-w-11 rounded-xl font-bold">+5</button>
            <button onClick={() => setKicking(team)} className="flex size-11 items-center justify-center rounded-xl text-cream/80 hover:text-danger">
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
      </div>
      <Modal open={!!kicking} title={t(`Expulsar ${kicking?.name}?`, `Kick ${kicking?.name}?`)} onClose={() => setKicking(null)}>
        <p className="mb-4 text-cream/85">{t('A equipa perde os pontos e sai do jogo.', 'The team loses its points and leaves the game.')}</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setKicking(null)}>{t('Cancelar', 'Cancel')}</Button>
          <Button
            variant="danger"
            onClick={() => {
              admin.removeTeam(kicking.teamId);
              setKicking(null);
            }}
          >
            {t('Expulsar', 'Kick')}
          </Button>
        </div>
      </Modal>
    </Card>
  );
}

export default function Admin() {
  const [pin, setPin] = useState(() => sessionStorage.getItem('qm.adminPin'));
  const [failed, setFailed] = useState(false);
  useHello('admin', pin ? { pin } : {});

  const helloAck = useStore((s) => s.helloAck);
  const game = useGame();
  const round = useRound();
  const catalog = useCatalog();
  const teams = useStore((s) => s.teams);
  const themes = useStore((s) => s.themes);
  const [confirmReset, setConfirmReset] = useState(false);

  const authed = helloAck?.ok && helloAck.role === 'admin';

  useEffect(() => {
    if (helloAck && helloAck.role === 'admin' && !helloAck.ok) {
      setFailed(true);
      sessionStorage.removeItem('qm.adminPin');
    }
  }, [helloAck]);

  if (!authed) {
    return (
      <>
        <ConnectionBanner />
        <PinGate
          failed={failed}
          onSubmit={(value) => {
            setFailed(false);
            sessionStorage.setItem('qm.adminPin', value);
            setPin(value);
          }}
        />
      </>
    );
  }

  return (
    <div className="app min-h-dvh p-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:p-4 md:p-6">
      <ConnectionBanner />
      <header className="wood mb-5 flex items-center justify-between gap-3 rounded-3xl border-4 border-accent px-4 py-3 shadow-xl">
        <div>
          <h1 className="font-display text-xl leading-tight text-cream sm:text-2xl">
            Quiz <span className="text-accent">Master</span> · {t('Anfitrião', 'Host')}
          </h1>
          <p className="mt-0.5 font-bold text-cream">
            {game?.phase === 'lobby' && t('Sala aberta — à espera de equipas', 'Room open — waiting for teams')}
            {game?.phase === 'round' && `${t('Ronda', 'Round')}: ${round?.phaseData?.name || round?.roundType || ''}`}
            {game?.phase === 'intermission' && t('Intervalo entre rondas', 'Break between rounds')}
            {game?.phase === 'ended' && t('Jogo terminado', 'Game over')}
            {game?.paused && t(' · ⏸ EM PAUSA', ' · ⏸ PAUSED')}
            {game?.paused && game.pausedBy && `: ${game.pausedBy.name}`}
          </p>
        </div>
        <Button variant="danger" onClick={() => setConfirmReset(true)} className="flex shrink-0 items-center gap-2">
          <RotateCcw className="size-4" /> {t('Reiniciar', 'Reset')}
        </Button>
      </header>

      <AdminShowPanel />

      {game?.phase === 'lobby' && <PresenterPicker selected={game.presenterLook} />}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* rondas avulsas só com anfitrião: nos outros modos o jogo anda sozinho */}
        {game?.playMode === 'hosted' && <RoundLauncher catalog={catalog} />}
        <div className={`flex min-w-0 flex-col gap-4 ${game?.phase === 'round' ? 'order-first lg:order-none' : ''}`}>
          <GameControls round={round} paused={game?.paused} />
          <TeamsTable teams={teams} />
          <ProfilesPanel />
        </div>
        <ThemesPanel themes={themes} />
      </div>

      <Modal open={confirmReset} title={t('Reiniciar o jogo?', 'Reset the game?')} onClose={() => setConfirmReset(false)}>
        <p className="mb-4 text-cream/85">{t('Apaga equipas, pontos e progresso. Não há volta atrás. Os perfis e recordes ficam.', 'Wipes teams, points and progress. No going back. Profiles and records are kept.')}</p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmReset(false)}>{t('Cancelar', 'Cancel')}</Button>
          <Button
            variant="danger"
            onClick={() => {
              admin.reset();
              setConfirmReset(false);
            }}
          >
            {t('Reiniciar tudo', 'Reset everything')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
