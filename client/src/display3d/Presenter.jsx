import { Component, Suspense, useDeferredValue, useState } from 'react';
import { PRESENTERS, readPresenterId } from './presenters';
import { PlaceholderHost } from './presenters/PlaceholderHost';
import { usePresenterLook } from './presenters/doutorLooks';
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

  // outro visual é outro modelo: vale a pena voltar a tentar
  componentDidUpdate(previous) {
    if (this.state.failed && previous.look !== this.props.look) this.setState({ failed: false });
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

// O lugar do apresentador no palco; a personagem em si vem do registo.
export function Presenter({ mood, talking, lookAt }) {
  const [presenterId] = useState(readPresenterId);
  // diferido: o visual atual fica em palco até o modelo do novo estar carregado
  const look = useDeferredValue(usePresenterLook());
  const Character = PRESENTERS[presenterId];
  const cue = { mood, talking, lookAt };
  const standIn = <PlaceholderHost {...cue} />;
  return (
    <group position={HOST_POSITION}>
      <HostBoundary look={look} fallback={standIn}>
        <Suspense fallback={standIn}>
          {look && <Character key={look} look={look} {...cue} />}
        </Suspense>
      </HostBoundary>
    </group>
  );
}
