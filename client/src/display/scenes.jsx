import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ROUND_META } from '../config';
import { soundManager } from '../sound/SoundManager';
import { useStore } from '../state/store';
import { LogoLockup } from '../ui/LogoLockup';
import { SceneTitle, Card } from '../ui/primitives';
import { TeamAvatar } from '../ui/TeamAvatar';
import { TeamStrip } from './TeamStrip';
import { StageShell } from './StageShell';
import { LeaderboardBars } from './LeaderboardBars';
import { NightHighlights } from '../profiles/NightHighlights';
import { RecordTicker } from '../profiles/RecordTicker';
import { listNames } from '../display3d/standings';
import { winnersOf } from '../state/winners';
import { t } from '../i18n';

// Cartão branco com o QR + URL de entrada (partilhado pela TV clássica e a animada).
export function JoinCard({ size = 220, className = '', urlClassName = 'text-sm opacity-60' }) {
  const [joinUrl, setJoinUrl] = useState(window.location.origin);

  useEffect(() => {
    fetch('/api/server-info')
      .then((r) => r.json())
      .then((info) => info.joinUrl && setJoinUrl(info.joinUrl))
      .catch(() => {});
  }, []);

  return (
    <Card className={`flex flex-col items-center gap-4 bg-white p-8 ${className}`}>
      <QRCodeSVG value={joinUrl} size={size} />
      <div className="text-center text-stage-950">
        <div className="font-bold">{t('Aponta a câmara para entrar', 'Point your camera to join')}</div>
        <div className={urlClassName}>{joinUrl}</div>
      </div>
    </Card>
  );
}

// ── Lobby: QR + equipas a entrar ──────────────────────────────────────
export function LobbyScene() {
  const teams = useStore((s) => s.teams);
  const game = useStore((s) => s.game);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-10 p-10 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.12),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(249,115,22,0.08),transparent_60%)]">
      <div className="animate-slide-up text-center">
        <LogoLockup />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-10 animate-slide-up">
        <JoinCard />
        <div className="text-left">
          <div className="font-display text-5xl text-accent">
            {teams.length}
            <span className="text-2xl text-white/40">/{game?.maxTeams ?? 8}</span>
          </div>
          <div className="text-white/60">{t('equipas prontas', 'teams ready')}</div>
        </div>
      </div>

      <RecordTicker />

      <TeamStrip layout="bottom" />
    </div>
  );
}

// ── Intro de ronda: nome + regras ─────────────────────────────────────
export function RoundIntroScene({ round }) {
  const meta = ROUND_META[round.roundType] || {};
  const { name, tagline, rules = [] } = round.phaseData || {};
  return (
    <StageShell bodyClassName="gap-8">
      <div className="flex items-center gap-3 rounded-full border border-accent/40 bg-accent/10 px-5 py-2 animate-pop-in">
        <span className="text-2xl">{meta.icon || '·'}</span>
        <span className="text-sm font-bold uppercase tracking-[0.3em] text-accent">{t('Nova ronda', 'New round')}</span>
      </div>
      <SceneTitle title={name} subtitle={tagline} />
      <Card className="max-w-xl animate-slide-up" style={{ animationDelay: '200ms' }}>
        <ul className="flex flex-col gap-3">
          {rules.map((rule, i) => (
            <li key={i} className="flex items-start gap-3 text-lg">
              <span className="mt-0.5 text-accent">▸</span>
              <span className="text-white/90">{rule}</span>
            </li>
          ))}
        </ul>
      </Card>
      <p className="text-white/40 animate-pulse">{t('O anfitrião começa a ronda…', 'The host starts the round…')}</p>
    </StageShell>
  );
}

// ── Escolha de categoria: sorteio + opções + reveal ──────────────────
export function CategoryScene({ round }) {
  const teams = useStore((s) => s.teams);
  const { chooserTeamId, chooserName, options, chosen } = round.phaseData || {};
  const chooser = teams.find((t) => t.teamId === chooserTeamId);

  if (chosen) {
    return (
      <StageShell>
        <SceneTitle kicker={t('Categoria escolhida', 'Category chosen')} title={chosen} />
        <div className="h-1.5 w-40 rounded-full bg-accent animate-pop-in" />
      </StageShell>
    );
  }

  return (
    <StageShell bodyClassName="gap-10">
      <div className="flex items-center gap-4 animate-slide-up">
        {chooser && <TeamAvatar team={chooser} size="lg" />}
        <SceneTitle kicker={t('A sorte escolheu', 'Luck has chosen')} title={t(`${chooserName} escolhe a categoria`, `${chooserName} picks the category`)} />
      </div>
      <div className="grid w-full max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2">
        {(options || []).map((option, i) => (
          <Card
            key={option}
            className="animate-flip-reveal text-center"
            style={{ animationDelay: `${i * 150}ms` }}
          >
            <div className="font-display text-2xl text-white">{option}</div>
          </Card>
        ))}
      </div>
      <p className="text-white/40 animate-pulse">{t('A escolher no telemóvel…', 'Choosing on the phone…')}</p>
    </StageShell>
  );
}

// ── Countdown 3…2…1 antes da ronda arrancar a sério ───────────────────
export function CountdownScene({ round }) {
  const clockOffset = useStore((s) => s.clockOffset);
  const total = round.phaseData?.seconds || 3;
  const [digit, setDigit] = useState(total);

  useEffect(() => {
    const compute = () => {
      const remaining = (round.deadline || 0) - (Date.now() + clockOffset);
      setDigit(Math.min(total, Math.max(1, Math.ceil(remaining / 1000))));
    };
    compute();
    const id = setInterval(compute, 100);
    return () => clearInterval(id);
  }, [round.deadline, clockOffset, total]);

  useEffect(() => {
    soundManager.play('countdown');
  }, [digit]);

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6">
      <div className="text-sm font-bold uppercase tracking-[0.4em] text-white/40 animate-slide-up">
        {t('Preparados?', 'Ready?')}
      </div>
      <div key={digit} className="font-display text-[clamp(8rem,32vmin,18rem)] leading-none text-accent animate-countdown-pop drop-shadow-[0_0_60px_rgba(255,122,69,0.5)]">
        {digit}
      </div>
    </div>
  );
}

// ── Fim de ronda (fase SCOREBOARD da ronda) ───────────────────────────
export function ScoreboardScene({ title = t('Classificação', 'Standings'), round = null }) {
  const teams = useStore((s) => s.teams);
  const recap = round?.phaseData?.recap;
  return (
    <StageShell bodyClassName="gap-8">
      <SceneTitle kicker={t('E os pontos…', 'And the points…')} title={title} />
      <LeaderboardBars teams={teams} staggered />
      {recap && recap.length > 0 && <ReflexRecap recap={recap} teams={teams} />}
    </StageShell>
  );
}

// Recap do Reflexo: todos os pares que apareceram e o desfecho de cada um.
function ReflexRecap({ recap, teams }) {
  const name = (id) => teams.find((t) => t.teamId === id)?.name || '?';
  return (
    <div className="w-full max-w-6xl animate-slide-up">
      <div className="mb-2 text-center text-xs font-bold uppercase tracking-[0.25em] text-white/40">
        {t('Os pares que apareceram', 'The pairs that showed up')}
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-1">
        {recap.map((f, i) => (
          <div key={i} className="flex items-center gap-2 rounded-lg bg-stage-800/60 px-3 py-1 text-sm">
            <span className={`font-display ${f.isMatch ? 'text-success' : 'text-danger'}`}>
              {f.isMatch ? '✓' : '✗'}
            </span>
            <span className="truncate text-white">
              {f.left} <span className="text-white/40">↔</span> {f.right}
            </span>
            <span className="ml-auto shrink-0 text-xs text-white/50">
              {f.isMatch
                ? f.winnerId
                  ? `🏆 ${name(f.winnerId)}`
                  : t('ninguém carregou', 'nobody pressed')
                : f.penalizedIds.length > 0
                  ? `💥 ${f.penalizedIds.map(name).join(', ')}`
                  : '—'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Intervalo entre rondas ────────────────────────────────────────────
export function IntermissionScene() {
  const teams = useStore((s) => s.teams);
  const summary = useStore((s) => s.lastRoundSummary);
  return (
    <StageShell bodyClassName="gap-10">
      <SceneTitle
        kicker={summary?.name ? t(`Fim de "${summary.name}"`, `End of "${summary.name}"`) : t('Intervalo', 'Break')}
        title={t('Classificação Geral', 'Overall Standings')}
      />
      <LeaderboardBars teams={teams} staggered />
      <p className="text-white/40 animate-pulse">{t('Próxima ronda a caminho…', 'Next round on its way…')}</p>
    </StageShell>
  );
}

// ── Vitória final ─────────────────────────────────────────────────────
export function VictoryScene({ gameResult }) {
  const winners = winnersOf(gameResult);
  const leaderboard = gameResult?.finalLeaderboard || [];

  useEffect(() => {
    let cancelled = false;
    import('canvas-confetti').then(({ default: confetti }) => {
      if (cancelled) return;
      const burst = () =>
        confetti({ particleCount: 120, spread: 90, origin: { y: 0.6 } });
      burst();
      const interval = setInterval(burst, 1800);
      setTimeout(() => clearInterval(interval), 9000);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <StageShell bodyClassName="gap-10">
      {winners.length > 0 && (
        <div className="flex flex-col items-center gap-4">
          <div className="rounded-full border border-accent/50 bg-accent/10 px-6 py-2 text-sm font-bold uppercase tracking-[0.35em] text-accent animate-pop-in">
            {winners.length > 1 ? t('Empate no topo!', 'Tie at the top!') : t('Campeões da noite', 'Champions of the night')}
          </div>
          <SceneTitle title={listNames(winners.map((team) => team.name), t('e', 'and'))} />
          <div className="flex gap-6">
            {winners.map((team) => <TeamAvatar key={team.teamId} team={team} size={winners.length > 3 ? 'md' : 'xl'} />)}
          </div>
        </div>
      )}
      {/* lado a lado: com 8 equipas não sobra altura por baixo */}
      <div className="flex w-full items-center justify-center gap-10">
        <LeaderboardBars teams={leaderboard} staggered />
        <NightHighlights gameResult={gameResult} />
      </div>
    </StageShell>
  );
}

export function PauseOverlay() {
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-stage-950/90 backdrop-blur">
      <div className="font-display text-4xl text-accent">{t('Jogo em pausa', 'Game paused')}</div>
      <div className="text-white/50">{t('O anfitrião já volta', 'The host will be right back')}</div>
    </div>
  );
}
