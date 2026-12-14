import { db, check, bundlePath } from './server'
import { unpack } from './archive'
import { lookup } from 'mime-types'
import sharp from 'sharp'
import { z } from 'zod'
import { slug } from './validation'
export async function prepare(path: string, kind: string) {
  const storage = db().storage,
    staging = storage.from('staging')
  const file = check(await staging.download(path))
  if (!file) throw Error('Upload missing.')
  try {
    const input = Buffer.from(await file.arrayBuffer())
    if (kind === 'zip') {
      const files = await unpack(input)
      const config = z
        .object({ slug })
        .passthrough()
        .parse(JSON.parse(files.get('game.json')!.toString()))
      const bundle = crypto.randomUUID(),
        queue = Array.from(files),
        bucket = storage.from('bundles')
      const jobs = Array.from({ length: 6 }, async () => {
        while (queue.length) {
          const [name, data] = queue.shift()!
          check(
            await bucket.upload(bundle + '/' + name, data, {
              contentType: lookup(name) || 'application/octet-stream',
            }),
          )
        }
      })
      const result = await Promise.allSettled(jobs)
      if (result.some((r) => r.status === 'rejected')) {
        await bucket.remove(Array.from(files.keys(), (n) => bundle + '/' + n))
        throw Error('Game upload failed. Try again.')
      }
      return { bundle, config, path: bundlePath(bundle) }
    }
    const video = kind === 'video',
      mp4 = input.toString('ascii', 4, 8) === 'ftyp'
    if (video && !mp4 && input.toString('hex', 0, 4) !== '1a45dfa3')
      throw Error('Select an MP4 or WebM preview.')
    const name = crypto.randomUUID() + (video ? (mp4 ? '.mp4' : '.webm') : '.webp')
    const data = video
      ? input
      : await sharp(input, { limitInputPixels: 32000000 })
          .rotate()
          .resize({ width: kind === 'thumbnail' ? 900 : 2200, withoutEnlargement: true })
          .webp({ quality: 89 })
          .toBuffer()
    const bucket = storage.from('artwork')
    check(await bucket.upload(name, data, { contentType: lookup(name) || 'image/webp' }))
    return { url: bucket.getPublicUrl(name).data.publicUrl }
  } finally {
    await staging.remove([path])
  }
}
