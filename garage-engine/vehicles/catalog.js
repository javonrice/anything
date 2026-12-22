// What the garage can show. A card is all the page needs before a car is picked; the car's own file is fetched on pick.
import extra from './extra.js';
export const cards = {
  kaido: { id: 'kaido', name: 'Kaido', buildName: 'Night Ferry', load: () => import('./kaido.js') },
  bellamar: { id: 'bellamar', name: 'Bellamar', buildName: 'Sunday Best', load: () => import('./bellamar.js') },
  vandal: { id: 'vandal', name: 'Vandal', buildName: 'Loud Neighbor', load: () => import('./vandal.js') },
  ...extra,
};
