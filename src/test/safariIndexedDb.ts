/**
 * Vitest setup: make the fake IndexedDB fail the way Safari (WebKit) does for "unique" cursors.
 *
 * WebKit can refuse to open a cursor whose direction is 'nextunique' or 'prevunique' with
 * "UnknownError: Unable to open cursor", for example on a table that has no rows yet
 * (https://github.com/dexie/Dexie.js/issues/1052). Dexie's uniqueKeys() and similar calls use
 * such a cursor. The failure isn't predictable, so here they always fail: any query that relies
 * on one breaks in the tests instead of on an iPhone.
 */
import 'fake-indexeddb/auto'

const UNIQUE_DIRECTIONS = new Set(['nextunique', 'prevunique'])

type CursorMethod = 'openCursor' | 'openKeyCursor'

function failUniqueDirections(proto: object, method: CursorMethod): void {
  const original = Reflect.get(proto, method) as (...args: unknown[]) => unknown
  Object.defineProperty(proto, method, {
    configurable: true,
    writable: true,
    value(this: unknown, ...args: unknown[]) {
      if (UNIQUE_DIRECTIONS.has(String(args[1]))) {
        throw new DOMException('Unable to open cursor', 'UnknownError')
      }
      return original.apply(this, args)
    },
  })
}

for (const proto of [IDBObjectStore.prototype, IDBIndex.prototype]) {
  failUniqueDirections(proto, 'openCursor')
  failUniqueDirections(proto, 'openKeyCursor')
}
