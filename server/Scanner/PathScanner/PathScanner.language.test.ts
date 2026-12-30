import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { DatabaseWrapper, close, db, open } from '../../lib/Database.js'

// empty files stand in for media; only the duration matters here
vi.mock('music-metadata', () => ({
  parseBuffer: async () => ({ format: { duration: 180 }, common: {} }),
}))

// route the scanner's IPC requests straight to the server-side handlers
vi.mock('../../lib/IPCBridge.js', () => ({
  default: {
    send: () => {},
    req: async ({ type, payload }: { type: string, payload: never }) => {
      const t = await import('../../../shared/actionTypes.js')
      const { pathId, data } = payload as { pathId: number, data: object }

      switch (type) {
        case t.LIBRARY_MATCH_SONG: return Library.matchSong(payload)
        case t.MEDIA_ADD: return Media.add(payload)
        case t.MEDIA_UPDATE: return Media.update(payload)
        case t.MEDIA_REMOVE: return Media.remove(payload)
        case t.PATH_DATA_SET: return Prefs.setPathData(pathId, '', data)
        default: throw new Error(`unexpected IPC request: ${type}`)
      }
    },
  },
}))

const { default: PathScanner } = await import('./PathScanner.js')
const { default: Library } = await import('../../Library/Library.js')
const { default: Prefs } = await import('../../Prefs/Prefs.js')
const { default: Media } = await import('../../Media/Media.js')
const { default: mediaRouter } = await import('../../Media/router.js')
const { LIBRARY_PUSH } = await import('../../../shared/actionTypes.js')

const schemasDir = path.resolve(import.meta.dirname, '../../lib/schemas')

let tmpDir: string
let mediaDir: string
let pathId: number

const touch = (relPath: string, content = '') => {
  const file = path.join(mediaDir, relPath)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
  return file
}

// a config's mtime is its fingerprint; make each rewrite look like a change
let configMtime = 1_700_000_000
const writeConfig = (relDir: string, cfg: object) => {
  const file = touch(path.join(relDir, '_kes.v2.json'), JSON.stringify(cfg))
  configMtime += 60
  fs.utimesSync(file, configMtime, configMtime)
}

const scan = () => {
  Library.cache.version = null
  return new PathScanner(Prefs.get(), { length: 1 }).scan(pathId)
}

const mediaRow = (relPath: string) => db.get<{ mediaId: number, songId: number, language: string | null }>(
  'SELECT mediaId, songId, language FROM media WHERE relPath = ?',
  [relPath],
)

const librarySong = (songId: number) => Library.get().songs!.entities[songId]

describe('migration 008-media-language', () => {
  it('adds a nullable media.language column on a fresh install', () => {
    const fresh = new DatabaseWrapper(':memory:')
    fresh.migrate({ migrationsPath: schemasDir })

    const col = fresh.all<{ name: string, notnull: number }>('PRAGMA table_info(media)')
      .find(c => c.name === 'language')

    expect(col).toMatchObject({ notnull: 0 })
    fresh.close()
  })
})

describe('language scanning on a database upgraded from 007', () => {
  let ids: { mediaId: number, songId: number, userId: number, queueId: number }

  beforeAll(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ke-language-'))
    mediaDir = path.join(tmpDir, 'media')
    const dbFile = path.join(tmpDir, 'database.sqlite3')

    // migrate to 007 only, as a 2.1.0 install would be
    const oldSchemas = path.join(tmpDir, 'schemas-007')
    fs.mkdirSync(oldSchemas)

    for (const f of fs.readdirSync(schemasDir)) {
      if (parseInt(f, 10) <= 7) fs.copyFileSync(path.join(schemasDir, f), path.join(oldSchemas, f))
    }

    // 2.1.0 ignored the field but stored the config's fingerprint
    writeConfig('Nederlands', { language: 'Nederlands' })
    const mp4 = touch('Nederlands/Artiest - Lied.mp4')
    const mp4Mtime = Math.floor(fs.statSync(mp4).mtimeMs / 1000)

    const old = new DatabaseWrapper(dbFile)
    old.migrate({ migrationsPath: oldSchemas })

    const insert = (q: string, p: unknown[] = []) => Number(old.run(q, p).lastID)
    pathId = insert('INSERT INTO paths (path, priority, data) VALUES (?, 0, ?)', [
      mediaDir,
      JSON.stringify({ scanner: { configs: { 'Nederlands/_kes.v2.json': configMtime } } }),
    ])
    const artistId = insert('INSERT INTO artists (name, nameNorm) VALUES (\'Artiest\', \'Artiest\')')
    const songId = insert('INSERT INTO songs (artistId, title, titleNorm) VALUES (?, \'Lied\', \'Lied\')', [artistId])
    const mediaId = insert(
      'INSERT INTO media (songId, pathId, relPath, duration, dateAdded, dateUpdated) VALUES (?, ?, ?, 180, 1, ?)',
      [songId, pathId, 'Nederlands/Artiest - Lied.mp4', mp4Mtime],
    )
    const userId = insert(`
      INSERT INTO users (username, password, name, roleId)
      VALUES ('singer', 'x', 'Singer', (SELECT roleId FROM roles WHERE name = 'standard'))
    `)
    const roomId = insert('INSERT INTO rooms (name, status) VALUES (\'Room\', \'open\')')
    insert('INSERT INTO songStars (userId, songId) VALUES (?, ?)', [userId, songId])
    const queueId = insert('INSERT INTO queue (roomId, songId, userId) VALUES (?, ?, ?)', [roomId, songId, userId])
    old.close()

    ids = { mediaId, songId, userId, queueId }

    // MP3+G pair in an untagged folder
    touch('Other/Singer - Song.mp3')
    touch('Other/Singer - Song.cdg')

    open({ file: dbFile, ro: false })
  })

  afterAll(() => {
    close()
    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('applies the migration without touching existing rows', () => {
    expect(mediaRow('Nederlands/Artiest - Lied.mp4')).toEqual({ mediaId: ids.mediaId, songId: ids.songId, language: null })
    expect(Prefs.get().paths.entities[pathId].scanner?.configs).toBeUndefined()
  })

  it('picks up an existing config\'s language on the next (non-full) scan', async () => {
    const stats = await scan()

    expect(stats).toMatchObject({ new: 1, updated: 1, removed: 0 })
    expect(mediaRow('Nederlands/Artiest - Lied.mp4')).toEqual({ mediaId: ids.mediaId, songId: ids.songId, language: 'Nederlands' })
    expect(librarySong(ids.songId)).toMatchObject({ title: 'Lied', language: 'Nederlands' })
    expect(Library.getSong(ids.songId)[ids.songId].language).toBe('Nederlands')
  })

  it('leaves untagged media unspecified, including MP3+G', () => {
    const cdg = mediaRow('Other/Singer - Song.mp3')
    expect(cdg?.language).toBeNull()
    expect(librarySong(cdg!.songId).language).toBeNull()
  })

  it('updates the language in place when the config changes', async () => {
    writeConfig('Nederlands', { language: '  Dutch ' })
    await scan()

    expect(mediaRow('Nederlands/Artiest - Lied.mp4')).toEqual({ mediaId: ids.mediaId, songId: ids.songId, language: 'Dutch' })
    expect(librarySong(ids.songId).language).toBe('Dutch')
  })

  it('tags a folder that gains a config', async () => {
    writeConfig('Other', { language: 'English' })
    await scan()

    const cdg = mediaRow('Other/Singer - Song.mp3')
    expect(cdg?.language).toBe('English')
    expect(librarySong(cdg!.songId).language).toBe('English')
  })

  it('clears the language when the config no longer sets one', async () => {
    fs.rmSync(path.join(mediaDir, 'Nederlands', '_kes.v2.json'))
    await scan()

    expect(mediaRow('Nederlands/Artiest - Lied.mp4')).toEqual({ mediaId: ids.mediaId, songId: ids.songId, language: null })
  })

  it('kept stars and queue items throughout', () => {
    expect(Library.getUserStars(ids.userId).starredSongs).toEqual([ids.songId])
    expect(db.get('SELECT songId FROM queue WHERE queueId = ?', [ids.queueId])).toEqual({ songId: ids.songId })
  })

  it('takes a song\'s language from its preferred media, then the first tagged media by path priority', async () => {
    const insert = (q: string, p: unknown[] = []) => Number(db.run(q, p).lastID)

    const artistId = insert('INSERT INTO artists (name, nameNorm) VALUES (\'Multi\', \'Multi\')')
    const songId = insert('INSERT INTO songs (artistId, title, titleNorm) VALUES (?, \'Track\', \'Track\')', [artistId])
    const hi = insert('INSERT INTO paths (path, priority) VALUES (\'/hi\', -2)')
    const lo = insert('INSERT INTO paths (path, priority) VALUES (\'/lo\', -1)')
    Media.add({ songId, pathId: hi, relPath: 'a.mp4', duration: 1, language: null })
    Media.add({ songId, pathId: lo, relPath: 'b.mp4', duration: 1, language: 'Deutsch' })
    const preferred = Media.add({ songId, pathId: lo, relPath: 'c.mp4', duration: 1, language: 'Français' })

    const song = () => {
      Library.cache.version = null
      return [Library.get().songs!.entities[songId].language, Library.getSong(songId)[songId].language]
    }

    expect(song()).toEqual(['Deutsch', 'Deutsch'])

    Media.setPreferred(preferred, true)
    expect(song()).toEqual(['Français', 'Français'])
    Media.setPreferred(preferred, false)
  })

  it('pushes a fresh library when preferred media changes the language', async () => {
    const insert = (q: string, p: unknown[] = []) => Number(db.run(q, p).lastID)
    const artistId = insert('INSERT INTO artists (name, nameNorm) VALUES (\'Pref\', \'Pref\')')
    const songId = insert('INSERT INTO songs (artistId, title, titleNorm) VALUES (?, \'Only\', \'Only\')', [artistId])
    Media.add({ songId, pathId, relPath: 'de.mp4', duration: 1, language: 'Deutsch' })
    const fr = Media.add({ songId, pathId, relPath: 'fr.mp4', duration: 1, language: 'Français' })

    // warm cache, as a running server would have
    Library.cache.version = null
    expect(Library.get().songs!.entities[songId].language).toBe('Deutsch')

    const emitted: { type: string, payload: ReturnType<typeof Library.get> }[] = []
    const io = {
      sockets: { adapter: { rooms: new Map() } },
      to: () => io,
      emit: (_: string, action: typeof emitted[number]) => emitted.push(action),
    }
    const ctx = { method: 'PUT', path: `/api/media/${fr}/prefer`, request: { method: 'PUT' }, params: {}, user: { isAdmin: true }, io, status: 404 }
    await mediaRouter.routes()(ctx as never, async () => {})

    expect(ctx.status).toBe(200)
    const push = emitted.find(a => a.type === LIBRARY_PUSH)
    expect(push?.payload.songs!.entities[songId].language).toBe('Français')
    expect(Library.get().songs!.entities[songId].language).toBe('Français')
  })
})
