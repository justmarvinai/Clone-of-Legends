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
