/** Pictures rendered from the models by tools/forge. */
const files = import.meta.glob<string>('/assets/ui/*.webp', {
  query: '?url',
  import: 'default',
  eager: true,
});

function collect(prefix: string): Record<string, string> {
  const start = `/assets/ui/${prefix}_`;
  return Object.fromEntries(
    Object.entries(files)
      .filter(([path]) => path.startsWith(start))
      .map(([path, url]) => [path.slice(start.length, -'.webp'.length), url]),
  );
}

/** By champion id. */
export const portraits = collect('portrait');
/** By ability id. */
export const icons = Object.fromEntries(
  Object.entries(collect('icon')).map(([name, url]) => [name.replace('_', '.'), url]),
);

const itemPictures = collect('item');
/** By item id. The satchel keeps its picture while it grows. */
export const itemPicture = (id: string): string | undefined => itemPictures[id.replace(/_[23]$/, '')];
export const lanternPicture = itemPictures.lantern_charge;
/** By id of the Oath. */
export const oathPictures = collect('oath');
