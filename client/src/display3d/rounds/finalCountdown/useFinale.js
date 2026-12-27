import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../../../state/store';

const NONE = [];

// Equipas já eliminadas. As do momento chegam por drain:tick; as antigas vêm no
// snapshot (a store repõe-nas ao religar) e no phaseData do reveal.
export function useFallen(round) {
  const live = useStore((s) => s.drain?.eliminatedAll) || NONE;
  const listed = round?.phaseData?.eliminated || NONE;
  return useMemo(() => new Set([...live, ...listed]), [live, listed]);
}

const CUES = { 'contagem:certa': 'correct', 'contagem:errada': 'wrong' };

// Certa/errada na hora em que a equipa responde (o servidor pontua logo).
// { [teamId]: { seq, kind, delta, phaseId } } — vale só para a pergunta em que aconteceu.
export function useAnswerCues() {
  const [cues, setCues] = useState({});
  useEffect(
    () =>
      useStore.subscribe((state, previous) => {
        const cue = state.lastScoreCue;
        if (cue === previous.lastScoreCue || !CUES[cue?.reason]) return;
        setCues((all) => ({ ...all, [cue.teamId]: { seq: cue.seq, kind: CUES[cue.reason], delta: cue.delta, phaseId: state.round?.phaseId } }));
      }),
    []
  );
  return cues;
}
