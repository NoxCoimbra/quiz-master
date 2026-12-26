import { Suspense, useState } from 'react';
import { PRESENTERS, readPresenterId } from './presenters';
import { HOST_POSITION } from './layout';

// O lugar do apresentador no palco; a personagem em si vem do registo.
export function Presenter({ mood, talking, lookAt }) {
  const [presenterId] = useState(readPresenterId);
  const Character = PRESENTERS[presenterId];
  return (
    <group position={HOST_POSITION}>
      <Suspense fallback={null}>
        <Character mood={mood} talking={talking} lookAt={lookAt} />
      </Suspense>
    </group>
  );
}
