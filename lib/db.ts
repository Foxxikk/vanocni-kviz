import postgres from "postgres";
import type { GameData } from "./types";

type Sql = ReturnType<typeof postgres>;
const g = globalThis as unknown as { __sql?: Sql; __ready?: Promise<void> };

function connect(): Sql {
  if (g.__sql) return g.__sql;
  const raw = process.env.DATABASE_URL ?? process.env.POSTGRES_URL;
  if (!raw) throw new Error("Chybí DATABASE_URL");
  const url = new URL(raw);
  // parametr, který knihovna postgres posílá serveru a pooler Neonu ho odmítá
  url.searchParams.delete("channel_binding");
  g.__sql = postgres(url.toString(), { prepare: false, max: 5, idle_timeout: 20, connect_timeout: 15, onnotice: () => {} });
  return g.__sql;
}

/** Zvedněte při každé změně tabulek níže. */
const SCHEMA = 2;

async function schemaReady(sql: Sql | Tx): Promise<boolean> {
  const [t] = await sql`select to_regclass('kviz_schema') is not null as ok`;
  if (!t.ok) return false;
  const [v] = await sql`select max(version)::int as v from kviz_schema`;
  return (v?.v ?? 0) >= SCHEMA;
}

async function migrate(sql: Sql) {
  // ALTER i CREATE INDEX zamykají tabulku, i když nemají co dělat. Nová instance uprostřed hry
  // by tím mohla shodit rozepsaný zápis týmu, proto se nejdřív jen čte.
  if (await schemaReady(sql)) return;
  await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(20261224)`;
    if (await schemaReady(tx)) return;
    await tx`create table if not exists games (
      code text primary key, title text not null, key_hash text not null, version int not null default 1,
      rounds_rev int not null default 1, rounds jsonb not null, state jsonb not null, created_at timestamptz not null default now())`;
    await tx`create table if not exists teams (
      id text primary key, code text not null references games(code) on delete cascade, name text not null, emoji text not null,
      color int not null, secret text not null, joker text, bonus int not null default 0, members jsonb not null default '[]',
      created_at timestamptz not null default now())`;
    await tx`create index if not exists teams_code on teams(code)`;
    await tx`create table if not exists answers (
      code text not null references games(code) on delete cascade, team_id text not null references teams(id) on delete cascade,
      qid text not null, value text not null, by_name text not null default '', override boolean,
      updated_at timestamptz not null default now(), primary key (team_id, qid))`;
    await tx`create index if not exists answers_code on answers(code)`;
    await tx`alter table teams add column if not exists ready int not null default 0`;
    await tx`alter table teams add column if not exists wave int not null default 0`;
    await tx`alter table answers add column if not exists sent boolean not null default false`;
    await tx`create table if not exists media (
      id text primary key, code text not null references games(code) on delete cascade, mime text not null, data bytea not null,
      created_at timestamptz not null default now())`;
    await tx`create table if not exists kviz_schema (version int primary key)`;
    await tx`insert into kviz_schema values (${SCHEMA}) on conflict do nothing`;
  });
}

export async function db(): Promise<Sql> {
  const sql = connect();
  g.__ready ??= migrate(sql).catch((e) => {
    g.__ready = undefined;
    throw e;
  });
  await g.__ready;
  return sql;
}

/** Celá hra jedním dotazem, takže verze i odpovědi patří k sobě. */
export async function fetchGame(sql: Sql, code: string): Promise<GameData | null> {
  const [row] = await sql`
    select code, title, key_hash, version, rounds_rev, rounds, state,
      coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'emoji', t.emoji, 'color', t.color, 'secret', t.secret,
        'joker', t.joker, 'bonus', t.bonus, 'ready', t.ready, 'wave', t.wave, 'members', t.members) order by t.created_at, t.id) from teams t where t.code = games.code), '[]') as teams,
      coalesce((select jsonb_agg(jsonb_build_object('team_id', a.team_id, 'qid', a.qid, 'value', a.value, 'by_name', a.by_name,
        'override', a.override, 'sent', a.sent)) from answers a where a.code = games.code), '[]') as answers
    from games where code = ${code}`;
  return (row as unknown as GameData) ?? null;
}

const VERSION_TTL = 250;
export interface Pulse {
  version: number;
  /** auto mod: kdy má hra sama postoupit */
  nextAt: number | null;
}
const versions = new Map<string, { t: number; v: Promise<Pulse | null> }>();
const games = new Map<string, GameData>();

/** Ověří jen číslo verze; při desítkách telefonů se na databázi ptáme nejvýš čtyřikrát za vteřinu.
 * Moderátor čte vždy čerstvě: zápis mohl proběhnout na jiné instanci serveru a starý stav by mu vrátil předchozí krok. */
export async function currentVersion(code: string, fresh = false): Promise<Pulse | null> {
  const hit = versions.get(code);
  if (!fresh && hit && Date.now() - hit.t < VERSION_TTL) return hit.v;
  const v = db().then(async (sql) => {
    const [row] = await sql`select version, (state->>'nextAt')::float8 as next_at from games where code = ${code}`;
    return row ? { version: row.version as number, nextAt: row.next_at as number | null } : null;
  });
  versions.set(code, { t: Date.now(), v });
  v.catch(() => versions.delete(code));
  return v;
}

export async function loadGame(code: string, version?: number): Promise<GameData | null> {
  const hit = games.get(code);
  if (hit && version !== undefined && hit.version === version) return hit;
  const data = await fetchGame(await db(), code);
  if (data) {
    if (games.size > 50) games.clear();
    games.set(code, data);
  }
  return data;
}

export type Tx = postgres.TransactionSql;

/** Zápis se zámkem na řádku hry. Vrací hodnotu z fn, verze se zvedne vždy, když fn nevyhodí chybu. */
export async function mutate<T>(code: string, fn: (tx: Tx, game: GameData) => Promise<T>): Promise<T> {
  const sql = await db();
  const attempt = () => sql.begin(async (tx) => {
    await tx`select 1 from games where code = ${code} for update`;
    const game = await fetchGame(tx as unknown as Sql, code);
    if (!game) throw new HttpError(404, "Tahle hra neexistuje.");
    const r = await fn(tx, game);
    await tx`update games set version = version + 1 where code = ${code}`;
    return r;
  });
  // vzájemné zablokování databáze vyřeší zrušením jednoho z nich, ten stačí zopakovat
  const out = await attempt().catch((e) => {
    if (e?.code === "40P01" || e?.code === "40001") return attempt();
    throw e;
  });
  versions.delete(code);
  return out as T;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
