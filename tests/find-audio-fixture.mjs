import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const require = createRequire(import.meta.url);
const ts = require(process.env.TYPESCRIPT_PACKAGE ?? 'typescript');
function load(path, name, mocks) {
  const file = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  const errors = file.parseDiagnostics;
  assert.deepEqual(errors, []);
  function find(node) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) return node;
    return node.forEachChild(find);
  }
  function findCallback(node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(file) === name && node.initializer && ts.isCallExpression(node.initializer) &&
        node.initializer.expression.getText(file) === 'useCallback') return node.initializer.arguments[0];
    return node.forEachChild(findCallback);
  }
  const callback = findCallback(file);
  if (callback) {
    const js = ts.transpileModule('const callback = ' + callback.getText(file), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
    return runInNewContext(js + '\ncallback', mocks);
  }
  const fn = find(file);
  assert.ok(fn, name);
  const js = ts.transpileModule(fn.getText(file).replace(/^export /, ''), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
  return runInNewContext(js + '\n' + name, mocks);
}
const playMenu = 'src/components/client-shell/play-menu.tsx';
const overlay = 'src/components/queue/ready-check-overlay.tsx';
const action = 'src/app/queue/ready-check-actions.ts';
const queueAction = 'src/app/queue/actions.ts';
async function panel(method, behavior = {}) {
  const calls = [], tasks = [];
  load(playMenu, method, {
    startTransition: f => tasks.push(f()), play: key => calls.push(key),
    queuePaused: false, isVisitor: false, activeMatchId: null, inParty: false,
    roles: new Set(), gameModes: ['all_pick'],
    router: { push: path => calls.push(path) }, pushToMatchOnce: id => calls.push(id),
    setError: x => { if (x) calls.push(x); }, t: key => key,
    setElapsed() {}, setSearching() {}, setSearchPanelOpen() {}, setPhase() {}, setActiveMatchId() {},
    leaveQueue: async () => {}, leavePartyQueue: async () => {},
    enterQueue: async () => ({ success: true }), enterPartyQueue: async () => ({ success: true }),
    getQueueStatus: async (opts) => {
      assert.equal(opts?.requireVerified, true);
      return { inQueue: false, status: null };
    },
    ...behavior
  })();
  await Promise.all(tasks);
  return calls;
}
test('entrar solo e em grupo toca uma vez', async () => {
  assert.deepEqual(await panel('handleBuscar'), ['queue_start']);
  assert.deepEqual(await panel('handleBuscar', { inParty: true }), ['queue_start']);
});
test('entrada recusada não toca', async () => {
  assert.deepEqual(await panel('handleBuscar', { enterQueue: async () => ({ success: false, error: 'blocked' }) }), ['blocked']);
});
test('resultado com sala formada não toca início de fila', async () => {
  assert.deepEqual(await panel('handleBuscar', { enterQueue: async () => ({ success: true, matchedLobbyId: 'match' }) }), ['/partida/match']);
});
test('cancelamento confirmado toca uma vez', async () => {
  assert.deepEqual(await panel('handleCancelSearch'), ['queue_stop']);
});
test('cancelamento rejeitado ou leitura indisponível não toca', async () => {
  assert.deepEqual(await panel('handleCancelSearch', { getQueueStatus: async () => ({ inQueue: true, status: 'waiting' }) }), ['cancelFailed']);
  assert.deepEqual(await panel('handleCancelSearch', { getQueueStatus: async () => { throw new Error('network'); } }), ['cancelFailed']);
});
test('cancelamento disputado por match já formado não toca saída', async () => {
  assert.deepEqual(await panel('handleCancelSearch', { getQueueStatus: async () => ({ inQueue: true, status: 'matched', matchedLobbyId: 'match' }) }), ['match']);
});
async function submit(serverReply, extra = {}, clicks = 1) {
  const calls = [], tasks = [];
  const accept = load(overlay, 'accept', {
    proposal: { id: 'p', members: [{ userId: 'test', accepted: false }] }, pending: false, userId: 'test', accepting: { current: false }, activeProposalId: { current: 'p' },
    startTransition: f => tasks.push(f()), play: key => calls.push(key),
    acceptMatchProposal: async () => serverReply,
    goToMatch: id => calls.push(id), setProposal: () => calls.push('optimistic-accept'),
    ...extra
  });
  for (let i = 0; i < clicks; i++) accept();
  await Promise.all(tasks);
  return calls;
}
test('aceite sonoro e visual só após confirmação', async () => {
  assert.deepEqual(await submit({ accepted: false, lobbyId: null }), []);
  assert.deepEqual(await submit({ accepted: true, lobbyId: null }), ['ready_accept', 'optimistic-accept']);
  assert.deepEqual(await submit({ accepted: true, lobbyId: 'match' }), ['ready_accept', 'match']);
  assert.deepEqual(await submit({ accepted: true, lobbyId: 'match' }, { pending: true }), []);
});
test('falha de rede não toca e clique duplo não envia duas RPCs', async () => {
  assert.deepEqual(await submit(null, { acceptMatchProposal: async () => { throw new Error('offline'); } }), []);
  let sent = 0;
  assert.deepEqual(await submit(null, { acceptMatchProposal: async () => {
    sent++;
    return { accepted: true, lobbyId: null };
  } }, 2), ['ready_accept', 'optimistic-accept']);
  assert.equal(sent, 1);
});
async function verify(rpc, proposal = null, readError = null) {
  const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: proposal, error: readError }) };
  const result = await load(action, 'acceptMatchProposal', {
    createClient: async () => ({ rpc: async () => rpc, auth: { getUser: async () => ({ data: { user: { id: 'test' } } }) }, from: () => query }),
    mapMembers: x => x
  })('p');
  return JSON.parse(JSON.stringify(result));
}
test('aceite com resposta SQL nula exige que a própria pessoa tenha sido registrada', async () => {
  const pending = { status: 'pending', assignments: [{ userId: 'test', accepted: true }] };
  assert.deepEqual(await verify({ data: null }, pending), { accepted: true, lobbyId: null });
  assert.deepEqual(await verify({ data: null }, { ...pending, status: 'cancelled' }), { accepted: false, lobbyId: null });
  assert.deepEqual(await verify({ data: null }, { ...pending, assignments: [{ userId: 'other', accepted: true }] }), { accepted: false, lobbyId: null });
  assert.deepEqual(await verify({ data: null }, pending, { msg: 'unavailable' }), { accepted: false, lobbyId: null });
  assert.deepEqual(await verify({ data: null, error: { msg: 'RPC failure' } }, pending), { accepted: false, lobbyId: null });
  assert.deepEqual(await verify({ data: 'match' }), { accepted: true, lobbyId: 'match' });
});
test('leitura estrita não interpreta falha de consulta como saiu da fila', async () => {
  const query = { select: () => query, eq: () => query, in: () => query, order: () => query, limit: () => query,
    maybeSingle: async () => ({ data: null, error: {} }) };
  const queryStatus = load(queueAction, 'getQueueStatus', {
    createClient: async () => ({ auth: { getUser: async () => ({ data: { user: { id: 'test' } } }) }, from: () => query })
  });
  await assert.rejects(queryStatus({ requireVerified: true }), /verificar a fila/);
  assert.equal((await queryStatus()).inQueue, false);
});


test('resposta atrasada não toca, muda a proposta nem abre sala antiga', async () => {
  for (const [idAtual, lobbyId] of [['nova', 'sala-antiga'], ['nova', null], [null, 'sala-antiga']]) {
    const activeProposalId = { current: 'p' };
    const events = await submit(null, {
      activeProposalId,
      acceptMatchProposal: async () => {
        activeProposalId.current = idAtual;
        return { accepted: true, lobbyId };
      },
    });
    assert.deepEqual(events, []);
  }
});

test('som de abertura apenas quando abre o painel', () => {
  function open(extra = {}) {
    const effects = [];
    load(playMenu, 'openPlayMenu', {
      pending:false, showCreate:false, showQuiz:false, searching:false, activeMatchId:null, phase:'button', hasSala:false,
      opener:{current:null}, document:{activeElement:null}, HTMLElement:class {},
      play: id => effects.push(id), setView: () => {}, setActive: () => {},
      drawerRef:{current:null}, setPhase: phase => effects.push(phase),
      setSearchPanelOpen: () => effects.push('contador'), router: { push: path => effects.push(path) },
      ...extra
    })();
    return effects;
  }
  assert.deepEqual(open(), ['click','expanded']);
  assert.deepEqual(open({hasSala:true}), ['click','expanded']);
  assert.deepEqual(open({phase:'expanded'}), []);
  assert.deepEqual(open({searching:true}), ['contador']);
  assert.deepEqual(open({pending:true}), []);
  assert.deepEqual(open({activeMatchId:'partida'}), ['/partida/partida']);
});
