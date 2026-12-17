const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const jsx = (type, props) => ({ type, props });

function runFixture(expanded, senderId) {
  const sounds = [], callbacks = {}, updates = [], writes = [];
  let toastApi, chatRuns = false, cursor = 0;
  const react = {
    createContext: () => ({ Provider: Object.freeze({}) }),
    useContext: () => toastApi,
    useCallback: (fn) => fn,
    useEffect: () => null,
    useRef: (current) => ({ current }),
    useState: (value) => {
      if (!chatRuns) return [value, (fn) => writes.push(...fn([]))];
      const i = cursor++;
      return [i === 0 ? expanded : value, (fn) => { if (i === 3) updates.push(fn({})); }];
    }
  };
  const deps = {
    react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "next-intl": { useTranslations: () => (v) => v },
    "@/lib/sound/hooks": { useSound: () => (sound) => sounds.push(sound) },
    "@/lib/utils": { cn: (...args) => args.join(" ") },
    "@/components/ui/toast": { useToast: () => toastApi },
    "@/lib/chat-global/abas": {
      abaAtiva: () => "party",
      montarAbas: () => [],
      naoLidasDoBotao: () => 0,
    },
    "./use-conversa-global": { useConversaGlobal: () => ({ online: [] }) },
    "@/lib/realtime/use-party-realtime": { usePartyMessages: (_, fn) => { callbacks.party = fn; } },
    "@/lib/realtime/use-lobby-realtime": { useLobbyMessages: (_, fn) => { callbacks.lobby = fn; } },
    "@/lib/realtime/use-dm-realtime": { useDmInboxSignal: (_, fn) => { callbacks.dm = fn; } },
  };
  const load = (path) => {
    const source = fs.readFileSync(path, "utf8");
    const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    const module = { exports: {} };
    vm.runInNewContext(compiled, { exports: module.exports, require: (id) => deps[id] ?? {}, crypto, setTimeout: () => null });
    return module.exports;
  };
  const { ToastProvider } = load("src/components/ui/toast.tsx");
  toastApi = ToastProvider({children: null}).props.value;
  chatRuns = true;
  const { ChatBar } = load("src/components/chat/chat-bar.tsx");
  ChatBar({currentUserId: "self", currentUserAvatar: null, party: {partyId: "p", members: []}, lobbyId: null, initialInbox: [], friends: [], globalTopico: null, isAdmin: false});
  callbacks.party({senderId, body: "hello"});
  return { sounds, writes, updates };
}
test("mensagem de outra pessoa em aba escondida: exatamente um som, um toast e um incremento", () => {
  const r = runFixture(false, "other");
  assert.equal(r.writes.length, 1);
  assert.equal(r.writes[0].type, "info");
  assert.equal(r.writes[0].description, "hello");
  assert.equal(r.updates.length, 1);
  assert.equal(r.updates[0].party, 1);
  assert.deepEqual(r.sounds, ["notification"]);
});
test("mensagem própria e conversa aberta continuam silenciosas", () => {
  for (const args of [[false, "self"], [true, "other"]]) {
    assert.deepEqual(runFixture(...args), { sounds: [], writes: [], updates: [] });
  }
});
