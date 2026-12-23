import { currentVersion, fetchGame, mutate, type Pulse, type Tx } from "./db";
import { autoNext, fitRounds, settle } from "./game";
import { composeRounds } from "./notes";
import type { GameData, GameState } from "./types";

export const saveState = (tx: Tx, code: string, s: GameState) => tx`update games set state = ${tx.json(s as never)} where code = ${code}`;

/** Po každém zápisu týmu zkontroluje, jestli už se nečeká zbytečně. Volat uvnitř mutate. */
export async function settleAfter(tx: Tx, code: string, state: GameState) {
  if (!state.auto) return;
  const game = await fetchGame(tx as never, code);
  if (game && settle(game, game.state)) await saveState(tx, code, game.state);
}

/** Před odchodem z přístavu složí kolo z vět hráčů a zkrátí večer na zvolenou délku. Upraví i předanou hru. Volat uvnitř mutate. */
export async function compose(tx: Tx, game: GameData) {
  const rounds = fitRounds(composeRounds(game) ?? game.rounds, game.state.limit ?? 0);
  if (JSON.stringify(rounds) === JSON.stringify(game.rounds)) return;
  game.rounds = rounds;
  await tx`update games set rounds = ${tx.json(rounds as never)}, rounds_rev = rounds_rev + 1 where code = ${game.code}`;
}

const running = new Map<string, Promise<unknown>>();

/**
 * Auto mod nemá žádný proces na pozadí. Hodiny drží v databázi a krok provede první zařízení,
 * které se zeptá po termínu. Zámek na řádku hry zaručí, že krok proběhne jen jednou.
 */
export async function tick(code: string, pulse: Pulse | null): Promise<Pulse | null> {
  if (!pulse?.nextAt || Date.now() < pulse.nextAt) return pulse;
  let job = running.get(code);
  if (!job) {
    job = mutate(code, async (tx, game) => {
      const { auto, nextAt, held } = game.state;
      if (!auto || held || !nextAt || Date.now() < nextAt) return;
      if (game.state.phase === "lobby") await compose(tx, game);
      const s = autoNext(game);
      await saveState(tx, code, s ?? { ...game.state, nextAt: null });
    }).finally(() => running.delete(code));
    running.set(code, job);
  }
  await job;
  return currentVersion(code, true);
}
