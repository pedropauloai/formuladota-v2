import { describe, expect, it } from "vitest";
import { finishedMatch, highMmrState, liveCandidates, positionsFromStratz, sampleWindow } from "./high-mmr";
const now = 1796668000;
const ranked = {match_id:"9126379923", average_mmr:8266, lobby_type:7, game_mode:22, league_id:0, is_watch_eligible:true, is_player_draft:false};
const candidate = {id:ranked.match_id, mmr:ranked.average_mmr, seen:now-1200};
const players = Array.from({length:10},(_,i)=>({hero_id:i+1, player_slot:i<5?i:128+i-5}));
const match = {match_id:ranked.match_id, lobby_type:7, game_mode:22, start_time:now-3600, duration:2000, radiant_win:false, players};
describe("meta por MMR médio confirmado",()=>{
  it("não aceita medalha, lobby privado, imortal draft, turbo, torneio ou MMR fora da faixa",()=>{
    const bad = [
      {average_mmr:6999}, {average_mmr:8501}, {average_mmr:null, avg_rank_tier:80}, {lobby_type:12},
      {is_watch_eligible:false}, {is_player_draft:true}, {game_mode:23}, {league_id:3},
    ];
    expect(liveCandidates(bad.map(x=>({...ranked,...x})),now)).toEqual([]);
    expect(liveCandidates([{...ranked,average_mmr:7000}, {...ranked,average_mmr:8500}],now).map(x=>x.mmr)).toEqual([7000,8500]);
  });
  it("cruza identificador e resultado de partida encerrada, sem exigir replay analisado",()=>{
    expect(finishedMatch({...match,match_id:"999"},candidate,now)).toBeNull();
    expect(finishedMatch({...match,radiant_win:null},candidate,now)).toBeNull();
    expect(finishedMatch({...match,duration:4000},candidate,now)).toBeNull();
    expect(finishedMatch({...match,players:players.map(p=>({...p,hero_id:1}))},candidate,now)).toBeNull();
    const m=finishedMatch(match,candidate,now)!;
    expect(m.picks.filter(x=>x[1]).map(x=>x[0])).toEqual([6,7,8,9,10]);
  });
  it("deduplica partidas e nunca usa o patch anterior para completar a janela",()=>{
    const m=finishedMatch(match,candidate,now)!;
    const old={...m,id:"8126379923",start:now-2*86400};
    const s=sampleWindow([m,m,old],now,now-86400);
    expect(s.total).toBe(1);
    expect(s.rows.find(x=>x.id===6)).toEqual({id:6,picks:1,wins:1});
  });
  it("mantém mais de mil partidas do mesmo patch sem usar jogos antigos do último patch",()=>{
    const m=finishedMatch(match,candidate,now)!;
    const matches=Array.from({length:1500},(_,i)=>({...m,id:String(9126379923+i),start:m.start-i*600}));
    expect(highMmrState.safeParse({pending:[],matches}).success).toBe(true);
    const s=sampleWindow(matches,now,now-15*86400);
    expect(s.total).toBe(1500);
    expect(s.mmrMin).toBe(8266);
    expect(s.rows[0]?.picks).toBe(1500);
  });
  it("usa as posições do mesmo ID apenas, agrupadas por herói e verificadas por time", () => {
    const m = finishedMatch(match, candidate, now)!;
    const roles = {id: m.id, players: players.map((p,i) => ({heroId:p.hero_id, position:'POSITION_'+(i % 5 + 1)})).reverse()};
    const positions = positionsFromStratz(roles, m);
    expect(positions).toEqual([1,2,3,4,5,1,2,3,4,5]);
    expect(positionsFromStratz({...roles,id:"999"},m)).toBeUndefined();
    expect(positionsFromStratz({...roles,players:roles.players.map(p=>({...p,position:"POSITION_1"}))},m)).toBeUndefined();
    expect(positionsFromStratz({...roles,players:roles.players.map((p,i)=> i === 0 ? {...p,heroId:999} : p)},m)).toBeUndefined();
    const other = {...m, id:"12345"};
    const s = sampleWindow([{...m,positions}, other], now, now-86400);
    expect(s.total).toBe(2);
    expect(s.withPositions).toBe(1);
    expect(s.byPosition[0]).toEqual([{id:6,picks:1,wins:1},{id:1,picks:1,wins:0}]);
    expect(s.rows.find(x=>x.id===6)).toEqual({id:6,picks:2,wins:2});
  });
});
