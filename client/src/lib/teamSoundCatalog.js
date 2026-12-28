import CATALOG from '../../../shared/sounds/team.json';

// Sons que uma equipa pode escolher; o servidor valida por este mesmo catálogo.
export const TEAM_SOUNDS = CATALOG.sounds.map((sound) => ({ ...sound, url: `/media/sons/equipas/${sound.id}.mp3` }));
export const teamSoundById = (id) => TEAM_SOUNDS.find((sound) => sound.id === id) || null;

// Pré-escuta no telemóvel: um de cada vez. Toca sempre a partir de um toque.
let preview = null;
export function previewTeamSound(id) {
  preview?.pause();
  preview = new Audio(teamSoundById(id).url);
  preview.play().catch(() => {});
}
