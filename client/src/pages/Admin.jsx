import { useEffect, useState } from 'react';
import { Trash2, Play, Eye, SkipForward, Pause, Square, RotateCcw, Info } from 'lucide-react';
import { useStore, useGame, useRound, useCatalog, useShow } from '../state/store';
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
  [Phase.DART]: t('Dardo em jogo', 'Dart in play'),
  [Phase.DUEL_PICK]: t('Desafio e apostas', 'Challenge and bets'),
  [Phase.DUEL]: t('Duelo em curso', 'Duel in progress'),
  [Phase.REVEAL]: t('Resposta revelada', 'Answer revealed'),
  [Phase.SCOREBOARD]: t('Classificação da ronda', 'Round standings'),
};

function PinGate({ onSubmit, failed }) {
  const [pin, setPin] = useState('');
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 p-6">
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
          className="w-44 rounded-2xl border border-stage-line bg-stage-800 px-5 py-4 text-center font-display text-3xl tracking-[0.4em] text-white outline-none focus:border-accent"
        />
        {failed && <p className="font-bold text-danger">{t('PIN errado', 'Wrong PIN')}</p>}
        <p className="max-w-xs text-center text-sm text-white/40">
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
      <p className="mb-4 italic text-white/60">{round.tagline}</p>

      <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-accent">{t('Como se joga', 'How to play')}</h3>
      <ul className="mb-4 flex flex-col gap-1.5">
        {(round.rules || []).map((rule, i) => (
          <li key={i} className="flex gap-2 text-sm text-white/90">
            <span className="text-accent">▸</span>
            {rule}
          </li>
        ))}
      </ul>

      <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-success">{t('Pontos', 'Points')}</h3>
      <ul className="mb-4 flex flex-col gap-1.5">
        {(round.pointsInfo || []).map((line, i) => (
          <li key={i} className="flex gap-2 text-sm text-white/90">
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
    <Card>
      <h2 className="mb-4 font-display text-lg text-accent">{t('Rondas', 'Rounds')}</h2>
      <div className="grid grid-cols-1 gap-2">
        {catalog.map((r) => (
          <div
            key={r.type}
            className={`flex items-center gap-2 rounded-xl border pr-2 transition-colors ${
              r.implemented
                ? 'border-stage-line bg-stage-800 hover:border-accent'
                : 'border-stage-line/50 bg-stage-900 opacity-40'
            }`}
          >
            <button
              disabled={!r.implemented}
              onClick={() => admin.startRound(r.type, startOptions(r.type))}
              className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left"
              title={t('Começar ronda', 'Start round')}
            >
              <span className="text-2xl">{ROUND_META[r.type]?.icon || '🎲'}</span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold leading-tight">
                  {r.name} {r.played && <span className="text-xs text-success">✓ {t('jogada', 'played')}</span>}
                </span>
                <span className="block truncate text-xs text-white/50">{r.tagline}</span>
              </span>
            </button>
            {r.type === 'interprete' && r.implemented && (
              <select
                value={interpCount}
                onChange={(e) => setInterpCount(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                className="shrink-0 rounded-lg border border-stage-line bg-stage-900 px-2 py-1.5 text-xs text-white/80"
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
              className="shrink-0 rounded-lg p-2 text-white/40 transition-colors hover:bg-stage-700 hover:text-accent"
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
    <Card>
      <h2 className="mb-1 font-display text-lg text-accent">{t('Controlo', 'Controls')}</h2>
      <p className="mb-4 text-sm text-white/50">
        {round ? PHASE_LABELS[round.phase] || round.phase : t('Sem ronda ativa', 'No active round')}
        {round && ` · ${t('pergunta', 'question')} ${round.questionNumber}/${round.totalQuestions}`}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => admin.next()} disabled={!round} className="flex items-center justify-center gap-2">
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
          className="flex items-center justify-center gap-2"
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
    <Card>
      <h2 className="mb-1 font-display text-lg text-accent">{t('Temas nas escolhas', 'Categories on offer')}</h2>
      <p className="mb-3 text-xs text-white/50">
        {t('O que os jogadores podem escolher', 'What players can pick')}{disabled > 0 ? t(` · ${disabled} desligado${disabled > 1 ? 's' : ''}`, ` · ${disabled} off`) : ''}
      </p>
      <div className="flex flex-col gap-1.5">
        {themes.map((theme) => (
          <button
            key={`${theme.type}-${theme.category}`}
            onClick={() => toggle(theme.category)}
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm transition-colors ${
              theme.enabled ? 'bg-stage-800 hover:bg-stage-700' : 'bg-stage-900 opacity-50 hover:opacity-80'
            }`}
          >
            <span className={`size-3 shrink-0 rounded-full ${theme.enabled ? 'bg-success' : 'bg-stage-line'}`} />
            <span className="min-w-0 flex-1 truncate font-bold">{theme.category}</span>
            <span className="shrink-0 text-xs text-white/40">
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
    <Card>
      <h2 className="mb-4 font-display text-lg text-accent">{t('Equipas', 'Teams')} ({teams.length}/8)</h2>
      {teams.length === 0 && <p className="text-white/40">{t('Ninguém entrou ainda — QR na TV', 'Nobody has joined yet — QR on the TV')}</p>}
      <div className="flex flex-col gap-2">
        {teams.map((team) => (
          <div key={team.teamId} className="flex items-center gap-3 rounded-xl bg-stage-800 px-3 py-2">
            <TeamAvatar team={team} size="sm" showConnection />
            <span className="min-w-0 flex-1 truncate font-bold">{team.name}</span>
            <button onClick={() => admin.adjustScore(team.teamId, -5)} className="rounded-lg bg-stage-700 px-2 py-1 text-sm font-bold hover:bg-danger">−5</button>
            <ScoreNumber value={team.score} className="w-14 text-center font-display text-lg text-accent" />
            <button onClick={() => admin.adjustScore(team.teamId, 5)} className="rounded-lg bg-stage-700 px-2 py-1 text-sm font-bold hover:bg-success">+5</button>
            <button onClick={() => setKicking(team)} className="ml-1 text-white/40 hover:text-danger">
              <Trash2 className="size-4" />
            </button>
          </div>
        ))}
      </div>
      <Modal open={!!kicking} title={t(`Expulsar ${kicking?.name}?`, `Kick ${kicking?.name}?`)} onClose={() => setKicking(null)}>
        <p className="mb-4 text-white/70">{t('A equipa perde os pontos e sai do jogo.', 'The team loses its points and leaves the game.')}</p>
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
  const show = useShow();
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
    <div className="min-h-dvh p-4 md:p-6">
      <ConnectionBanner />
      <header className="mb-4 flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl text-white">
            Quiz <span className="text-accent">Master</span> · {t('Anfitrião', 'Host')}
          </h1>
          <p className="text-sm text-white/50">
            {game?.phase === 'lobby' && t('Sala aberta — à espera de equipas', 'Room open — waiting for teams')}
            {game?.phase === 'round' && `${t('Ronda', 'Round')}: ${round?.phaseData?.name || round?.roundType || ''}`}
            {game?.phase === 'intermission' && t('Intervalo entre rondas', 'Break between rounds')}
            {game?.phase === 'ended' && t('Jogo terminado', 'Game over')}
            {game?.paused && t(' · ⏸ EM PAUSA', ' · ⏸ PAUSED')}
          </p>
        </div>
        <Button variant="danger" onClick={() => setConfirmReset(true)} className="flex items-center gap-2">
          <RotateCcw className="size-4" /> {t('Reiniciar', 'Reset')}
        </Button>
      </header>

      <AdminShowPanel />

      {game?.phase === 'lobby' && <PresenterPicker selected={game.presenterLook} />}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* com o espetáculo a correr o servidor recusa rondas avulsas */}
        {!show?.running && <RoundLauncher catalog={catalog} />}
        <div className="flex flex-col gap-4">
          <GameControls round={round} paused={game?.paused} />
          <TeamsTable teams={teams} />
          <ProfilesPanel />
        </div>
        <ThemesPanel themes={themes} />
      </div>

      <Modal open={confirmReset} title={t('Reiniciar o jogo?', 'Reset the game?')} onClose={() => setConfirmReset(false)}>
        <p className="mb-4 text-white/70">{t('Apaga equipas, pontos e progresso. Não há volta atrás. Os perfis e recordes ficam.', 'Wipes teams, points and progress. No going back. Profiles and records are kept.')}</p>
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
