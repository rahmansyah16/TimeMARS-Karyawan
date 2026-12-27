/*
 * A small event bus so features stay independent of each other.
 *
 *   'change'     settings changed: redraw the stamp preview and thumbnails
 *   'location'   GPS / address status changed
 *   'assets'     a font or image finished loading: redraw what uses it
 *   'library'    the list of saved designs changed
 *   'open:studio', 'open:editor', 'open:settings'   navigation requests
 */
const handlers = new Map();

export function on(name, fn) {
  if (!handlers.has(name)) handlers.set(name, new Set());
  handlers.get(name).add(fn);
  return () => handlers.get(name).delete(fn);
}

export function emit(name, payload) {
  for (const fn of handlers.get(name) || []) fn(payload);
}
