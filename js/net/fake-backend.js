// Backend falso para pruebas. MemoryHub (Node) o WorkerHub (navegador, SharedWorker compartido entre pestañas).
import { getAt, setAt, clone } from './paths.js';

export class MemoryHub {
  constructor() { this.tree = {}; this.subs = new Set(); }
  snapshot() { return this.tree; }
  async commit({ ops, cas }) {
    if (cas && JSON.stringify(getAt(this.tree, cas.path)) !== cas.expect) return false;
    for (const o of ops) this.tree = setAt(this.tree, o.path, o.value);
    queueMicrotask(() => this.subs.forEach(f => f()));
    return true;
  }
  subscribe(f) { this.subs.add(f); return () => this.subs.delete(f); }
}

export class WorkerHub {
  constructor() {
    this.tree = {}; this.subs = new Set(); this.wait = new Map(); this.seq = 0;
    this.w = new SharedWorker(new URL('./fake-worker.js', import.meta.url), { type: 'module', name: 'loteria-fake' });
    this.w.port.onmessage = ({ data }) => {
      this.tree = data.tree;
      const r = this.wait.get(data.id); if (r) { this.wait.delete(data.id); r(data.ok); }
      this.subs.forEach(f => f());
    };
    this.w.port.start();
  }
  send(msg) { const id = ++this.seq; return new Promise(r => { this.wait.set(id, r); this.w.port.postMessage({ ...msg, id }); }); }
  ready() { return this.send({ type: 'hello' }); }
  reset() { return this.send({ type: 'reset' }); }
  snapshot() { return this.tree; }
  commit(c) { return this.send({ type: 'commit', ...c }); }
  subscribe(f) { this.subs.add(f); return () => this.subs.delete(f); }
}

export class FakeDb {
  constructor(hub, uid) { this.hub = hub; this.uid = uid ?? null; }
  async signIn() {
    if (this.hub.ready) await this.hub.ready();
    if (!this.uid) {
      const k = 'loteria-fake-uid';
      this.uid = sessionStorage.getItem(k) || ('u' + Math.random().toString(36).slice(2, 10));
      sessionStorage.setItem(k, this.uid);
    }
    return this.uid;
  }
  serverNow() { return Date.now(); }
  serverTimestamp() { return Date.now(); }
  async get(path) { return clone(getAt(this.hub.snapshot(), path)); }
  async set(path, value) { await this.hub.commit({ ops: [{ path, value }] }); }
  async update(path, obj) { await this.hub.commit({ ops: Object.entries(obj).map(([k, v]) => ({ path: path ? `${path}/${k}` : k, value: v })) }); }
  async staleRooms(before, limit) {
    const idx = getAt(this.hub.snapshot(), 'roomIndex') || {};
    return Object.entries(idx).filter(([, t]) => t < before).sort((a, b) => a[1] - b[1]).slice(0, limit).map(([c]) => c);
  }
  async transaction(path, fn) {
    for (let i = 0; i < 8; i++) {
      const cur = clone(getAt(this.hub.snapshot(), path));
      const next = fn(cur);
      if (next === undefined) return { committed: false, value: cur };
      if (await this.hub.commit({ ops: [{ path, value: next }], cas: { path, expect: JSON.stringify(cur) } })) return { committed: true, value: next };
    }
    return { committed: false, value: clone(getAt(this.hub.snapshot(), path)) };
  }
  onValue(path, cb) {
    let last;
    const fire = () => { const v = getAt(this.hub.snapshot(), path); const s = JSON.stringify(v); if (s !== last) { last = s; cb(clone(v)); } };
    const off = this.hub.subscribe(fire); fire(); return off;
  }
}
