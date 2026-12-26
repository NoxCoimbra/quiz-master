import { Component, Suspense, useState } from 'react';
import { PRESENTERS, readPresenterId } from './presenters';
import { PlaceholderHost } from './presenters/PlaceholderHost';
import { HOST_POSITION } from './layout';

// Se o modelo não carregar, o provisório apresenta a noite em vez de deitar
// abaixo o ecrã todo.
class HostBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('Apresentador indisponível:', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// O lugar do apresentador no palco; a personagem em si vem do registo.
export function Presenter({ mood, talking, lookAt }) {
  const [presenterId] = useState(readPresenterId);
  const Character = PRESENTERS[presenterId];
  const cue = { mood, talking, lookAt };
  const standIn = <PlaceholderHost {...cue} />;
  return (
    <group position={HOST_POSITION}>
      <HostBoundary fallback={standIn}>
        <Suspense fallback={standIn}>
          <Character {...cue} />
        </Suspense>
      </HostBoundary>
    </group>
  );
}
