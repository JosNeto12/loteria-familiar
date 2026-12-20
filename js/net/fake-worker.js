// SharedWorker: "servidor" falso para pruebas entre pestañas. Aplica operaciones de forma atómica.
import { getAt, setAt } from './paths.js';
let tree = {}; const ports = new Set();
function apply({ ops, cas }) {
  if (cas && JSON.stringify(getAt(tree, cas.path)) !== cas.expect) return false;
  for (const o of ops) tree = setAt(tree, o.path, o.value);
  return true;
}
onconnect = e => {
  const port = e.ports[0]; ports.add(port);
  port.onmessage = ({ data }) => {
    if (data.type === 'reset') tree = {};
    const ok = data.type === 'commit' ? apply(data) : true;
    port.postMessage({ id: data.id, ok, tree });
    if (data.type !== 'hello') for (const p of ports) if (p !== port) p.postMessage({ tree });
  };
  port.start();
};
