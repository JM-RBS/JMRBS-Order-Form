// In-memory storage adapter for the shared server (tests + browser mock).
// `persist` (optional) is called with the whole state after each change; `initial` restores it.
export function createMemoryEnv(config, { initial, persist, now } = {}) {
  const st = initial || { props: {}, orders: {}, sigs: {} };
  const save = () => persist && persist(st);
  let n = 0;
  return {
    now: now || (() => Date.now()),
    lock: (fn) => { const r = fn(); save(); return r; },
    props: {
      get: (k) => (k in st.props ? st.props[k] : null),
      set: (k, v) => { st.props[k] = v; save(); },
      del: (k) => { delete st.props[k]; save(); },
      keys: (p) => Object.keys(st.props).filter(k => k.startsWith(p)),
    },
    orders: {
      all: () => Object.values(st.orders).map(o => structuredClone(o)),
      get: (id) => (st.orders[id] ? structuredClone(st.orders[id]) : null),
      put: (o) => { st.orders[o.id] = structuredClone(o); },
      remove: (id) => { delete st.orders[id]; },
    },
    signatures: { get: (id) => st.sigs[id] || '', put: (id, d) => { st.sigs[id] = d; }, remove: (id) => { delete st.sigs[id]; } },
    config: typeof config === 'function' ? config : () => config,
    uuid: () => 'o' + Date.now().toString(36) + (n++).toString(36) + Math.random().toString(36).slice(2, 6),
    token: () => 't' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2),
  };
}
