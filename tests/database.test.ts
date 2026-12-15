import test from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import { zipSync, strToU8 } from 'fflate'
import { unpack } from '../lib/archive'
import seed from '../lib/catalog.json'
import { gameSchema, username } from '../lib/validation'
test('validate manifests, names, and archive paths', async () => {
  for (const g of seed) gameSchema.parse(g)
  for (const name of ['x', 'a-b', 'someone with space', '123456789012345678901'])
    assert(!username.safeParse(name).success)
  const files = { 'game.json': strToU8('{}'), 'index.html': strToU8('Play') }
  const zip = (extra: Record<string, Uint8Array>) => Buffer.from(zipSync({ ...files, ...extra }))
  assert.equal((await unpack(zip({}))).size, 2)
  for (const path of ['../file.js', '/file.js', '.env', 'test.exe', 'INDEX.html', 'foo/../../file.js'])
    await assert.rejects(unpack(zip({ [path]: strToU8('bad') })))
  await assert.rejects(unpack(zip({ 'a.js': new Uint8Array(3000000) })))
})
test('real PostgreSQL migration, access boundaries, scoring, publishing and rollback', async () => {
  const pg = new PGlite()
  try {
    await pg.exec(
      "create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as 'select null::uuid';create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);",
    )
    await pg.exec(readFileSync('supabase/migrations/20261214063536_lobby.sql', 'utf8'))
    await pg.exec(readFileSync('supabase/migrations/20261214173131_account_limits.sql', 'utf8'))
    await pg.exec(readFileSync('supabase/migrations/20261214182106_developer_mode.sql', 'utf8'))
    const attempt = () => pg.query<{ ok: boolean }>("select allow_account_attempt('test',true) as ok")
    await pg.exec('set role service_role')
    for (let i = 0; i < 9; i++) assert.equal((await attempt()).rows[0].ok, i < 8)
    await pg.exec('set role authenticated')
    await assert.rejects(attempt())
    await pg.exec('reset role')
    const store = (g: object) => pg.query('select store_game($1::jsonb)', [JSON.stringify(g)])
    for (const game of seed) await store(game)
    const scoringGame = seed.find((game) => game.score === 'high')!
    const uid = crypto.randomUUID(),
      uid2 = crypto.randomUUID()
    await pg.exec(
      "insert into auth.users values ('" +
        uid +
        "'),('" +
        uid2 +
        "');insert into profiles(id,username,avatar) values ('" +
        uid +
        "','TestOne','avatar');",
    )
    await assert.rejects(
      pg.query("insert into profiles(id,username,avatar) values ($1,'teStone','avatar')", [uid2]),
    )
    const launch = async () =>
      (
        await pg.query<{ id: string }>(
          "insert into play_sessions(user_id,visitor,game_id,device,started,last_seen) values ($1,$1,$2,'desktop',now(),now()-interval '10 seconds') returning id",
          [uid, scoringGame.slug],
        )
      ).rows[0].id
    const score = async (sid: string, n: number, id = uid) =>
      (await pg.query<{ best: number }>('select record_score($1,$2,$3) best', [sid, id, n])).rows[0].best
    const sid = await launch()
    await assert.rejects(score(sid, 99999999))
    await assert.rejects(score(sid, 20, uid2))
    assert.equal(await score(sid, 456), 456)
    await assert.rejects(score(sid, 455))
    await pg.query('select tick($1,$2,false,true)', [sid, uid])
    await pg.query('insert into favorites values ($1,$2)', [uid, scoringGame.slug])
    await pg.query("insert into game_saves values ($1,$2,'{}')", [uid, scoringGame.slug])
    await store({ ...scoringGame, version: '2.0.0', bundle: crypto.randomUUID() })
    await store(scoringGame)
    assert.equal(await score(await launch(), 120), 456)
    for (const table of ['favorites', 'game_saves', 'ranking'])
      assert.equal((await pg.query('select * from ' + table)).rows.length, 1)
    const pending = await launch()
    await pg.query('insert into developer_access(user_id) values ($1)', [uid])
    await pg.exec('set role service_role')
    await assert.rejects(pg.query('insert into developer_access(user_id) values ($1)', [uid2]))
    const toggle = async (enabled: boolean) =>
      (
        await pg.query<{ generation: string }>(
          'update developer_access set enabled=$1 returning generation',
          [enabled],
        )
      ).rows[0].generation
    const generation = await toggle(true)
    const write = async (
      owner: string,
      revision: string | null,
      save: string | null,
      token = generation,
    ) =>
      (
        await pg.query<{ id: string | null }>('select write_developer_save($1,$2,$3,$4,$5,false) id', [
          owner,
          scoringGame.slug,
          token,
          revision,
          save,
        ])
      ).rows[0].id
    const snapshot = async () => (await pg.query('select * from overview')).rows
    const stats = await snapshot()
    await assert.rejects(launch())
    await assert.rejects(score(pending, 987))
    await assert.rejects(pg.query('select tick($1,$2,true,false)', [pending, uid]))
    await assert.rejects(pg.query("update game_saves set data='1' where user_id=$1", [uid]))
    assert.equal(await write(uid2, null, '1'), null)
    const revision = await write(uid, null, '{"coins":50}')
    assert.ok(revision)
    assert.equal(await write(uid, null, '1'), null)
    const reset = await write(uid, revision, null)
    assert.ok(reset)
    assert.equal(await write(uid, revision, '2'), null)
    assert.deepEqual(await snapshot(), stats)
    assert.deepEqual((await pg.query('select data from game_saves')).rows, [{ data: {} }])
    assert.deepEqual((await pg.query('select data from developer_saves')).rows, [{ data: null }])
    await toggle(false)
    await assert.rejects(score(pending, 987))
    assert.equal(await write(uid, reset, '3'), null)
    const freshToken = await toggle(true)
    assert.equal(await write(uid, reset, '4'), null)
    assert.ok(await write(uid, reset, '5', freshToken))
    await toggle(false)
    for (const role of ['anon', 'authenticated']) {
      await pg.exec('set role ' + role)
      await assert.rejects(pg.query('select * from developer_access'))
      await assert.rejects(pg.query('update developer_access set enabled=true'))
      await assert.rejects(pg.query('select * from developer_saves'))
      await assert.rejects(write(uid, null, '1'))
    }
    await pg.exec('reset role')
    await store({ ...scoringGame, score: 'low' })
    await pg.exec('delete from high_scores')
    assert.equal(await score(await launch(), 10000), 10000)
    assert.equal(await score(await launch(), 9200), 9200)
    await pg.exec('set role authenticated')
    assert.equal((await pg.query('select * from game_saves')).rows.length, 0)
    await assert.rejects(pg.query('delete from high_scores'))
    await assert.rejects(store(scoringGame))
    await pg.exec('set role anon')
    await assert.rejects(pg.query('select * from admin_roles'))
  } finally {
    await pg.close()
  }
})
