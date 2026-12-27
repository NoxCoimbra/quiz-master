import { useStore } from '../../../state/store';

// Desfecho do par no ar: do evento reflex:result ou, se a TV religou a meio, do snapshot.
export const useReflexResult = (round) => useStore((s) => s.reflexResult) ?? round.reflex?.result ?? null;
