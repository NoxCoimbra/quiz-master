import { Component } from 'react';
import { t } from '../i18n';

// Sem isto, um throw num render manda o React 19 desmontar a árvore inteira —
// o famoso ecrã branco. Cada rota vem embrulhada nisto.
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-4 p-8 text-center">
        <div className="text-6xl">😵</div>
        <h1 className="font-display text-2xl text-accent">{t('Algo correu mal', 'Something went wrong')}</h1>
        <p className="text-white/70 max-w-sm">{String(this.state.error?.message || this.state.error)}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-2 rounded-2xl bg-accent px-6 py-3 font-bold text-stage-950 active:scale-95 transition-transform"
        >
          {t('Recarregar', 'Reload')}
        </button>
      </div>
    );
  }
}
