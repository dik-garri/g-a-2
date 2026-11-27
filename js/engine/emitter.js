// Minimal event emitter. Listener exceptions are caught so a UI bug can't break the simulation.

export class Emitter {
  constructor() {
    this._listeners = new Map();
  }

  on(event, cb) {
    let set = this._listeners.get(event);
    if (!set) {
      set = new Set();
      this._listeners.set(event, set);
    }
    set.add(cb);
    return cb;
  }

  off(event, cb) {
    const set = this._listeners.get(event);
    if (set) set.delete(cb);
  }

  emit(event, payload) {
    const set = this._listeners.get(event);
    if (!set || set.size === 0) return;
    for (const cb of [...set]) {
      try {
        cb(payload);
      } catch (err) {
        console.error(`[game] listener for "${event}" failed:`, err);
      }
    }
  }
}
