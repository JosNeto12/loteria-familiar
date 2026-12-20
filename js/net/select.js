import { RoomApi } from './backend.js';
let api;
/** ?fake=1 usa el backend falso entre pestañas; si no, Firebase. */
export async function getBackend() {
  if (api) return api;
  const fake = new URLSearchParams(location.search).has('fake');
  if (fake) {
    const { FakeDb, WorkerHub } = await import('./fake-backend.js');
    const hub = new WorkerHub(); if (new URLSearchParams(location.search).has('reset')) await hub.reset(); api = new RoomApi(new FakeDb(hub));
  } else {
    const { createFirebaseDb } = await import('./firebase-backend.js');
    const { firebaseConfig } = await import('../firebase-config.js');
    api = new RoomApi(await createFirebaseDb(firebaseConfig));
  }
  await api.signIn();
  return api;
}
