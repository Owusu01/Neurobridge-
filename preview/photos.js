const files = import.meta.glob('../public/equipment/*.jpg', { eager: true, query: '?inline', import: 'default' });
export const photoUrl = (id) => files[`../public/equipment/${id}.jpg`] ?? 'data:,';
const places = import.meta.glob('../public/places/*.jpg', { eager: true, query: '?inline', import: 'default' });
export const placeUrl = (id) => places[`../public/places/${id}.jpg`] ?? 'data:,';
export const PREVIEW = true;
