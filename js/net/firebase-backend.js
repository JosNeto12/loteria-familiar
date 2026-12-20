// Adaptador Db sobre Firebase Realtime Database (SDK modular desde CDN).
const V = '10.12.2';
const base = `https://www.gstatic.com/firebasejs/${V}`;

export async function createFirebaseDb(config) {
  const [{ initializeApp }, A, D] = await Promise.all([
    import(`${base}/firebase-app.js`), import(`${base}/firebase-auth.js`), import(`${base}/firebase-database.js`),
  ]);
  const app = initializeApp(config);
  const auth = A.getAuth(app);
  const db = D.getDatabase(app);
  let offset = 0;
  D.onValue(D.ref(db, '.info/serverTimeOffset'), s => { offset = s.val() || 0; });
  return {
    uid: null,
    async signIn() {
      const user = auth.currentUser || await new Promise((res, rej) => {
        const t = setTimeout(() => rej(new Error('auth/timeout')), 12000);
        const off = A.onAuthStateChanged(auth, u => { if (u) { clearTimeout(t); off(); res(u); } });
        A.signInAnonymously(auth).catch(e => { clearTimeout(t); console.error('Firebase auth:', e.code, e.message); rej(e); });
      });
      this.uid = user.uid; return this.uid;
    },
    serverNow: () => Date.now() + offset,
    serverTimestamp: () => D.serverTimestamp(),
    async get(path) { return (await D.get(D.ref(db, path))).val(); },
    set: (path, v) => v == null ? D.remove(D.ref(db, path)) : D.set(D.ref(db, path), v),
    update: (path, obj) => D.update(path ? D.ref(db, path) : D.ref(db), obj),
    async transaction(path, fn) {
      const r = await D.runTransaction(D.ref(db, path), cur => fn(cur), { applyLocally: false });
      return { committed: r.committed, value: r.snapshot.val() };
    },
    onValue(path, cb, onError) {
      return D.onValue(D.ref(db, path), s => cb(s.val()), e => { console.error('Firebase lectura:', path, e.code || e.message); onError?.(e); });
    },
    async staleRooms(before, limit) {
      const q = D.query(D.ref(db, 'roomIndex'), D.orderByValue(), D.endAt(before), D.limitToFirst(limit));
      const v = (await D.get(q)).val() || {};
      return Object.keys(v);
    },
  };
}
