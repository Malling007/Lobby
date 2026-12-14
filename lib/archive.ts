import { fromBufferPromise } from 'yauzl'
import { crc32 } from 'node:zlib'
export async function unpack(input: Buffer) {
  if (input.length > 50000000) throw Error('ZIP exceeds 50 MB.')
  const zip = await fromBufferPromise(input, { strictFileNames: true, validateEntrySizes: true })
  const files = new Map<string, Buffer>(),
    seen = new Set<string>()
  let total = 0
  try {
    if (zip.entryCount > 1500) throw Error('Limit the ZIP to 1500 entries.')
    for await (const entry of zip.eachEntry()) {
      const name = entry.fileName,
        kind = (entry.externalFileAttributes >>> 16) & 0xf000
      if (
        entry.isEncrypted() ||
        ![0, 0x8000, 0x4000].includes(kind) ||
        name.length > 220 ||
        !name
          .replace(/\/$/, '')
          .split('/')
          .every((s) => /^[a-z0-9_@+-][a-z0-9_@+. -]*$/i.test(s))
      )
        throw Error('Unsafe ZIP entry.')
      if (name.endsWith('/')) continue
      if (seen.has(name.toLowerCase())) throw Error('Duplicate ZIP entry.')
      seen.add(name.toLowerCase())
      if (
        !/\.(html|css|m?js|json|wasm|webp|png|jpe?g|gif|avif|svg|ico|ogg|mp3|wav|m4a|mp4|webm|woff2?|ttf|bin|data|glb|gltf|frag|vert|txt|xml|atlas|map)$/i.test(
          name,
        )
      )
        throw Error('Unsupported file: ' + name)
      total += entry.uncompressedSize
      if (
        total > 150000000 ||
        entry.uncompressedSize > 50000000 ||
        entry.uncompressedSize > Math.max(1000000, entry.compressedSize * 200)
      )
        throw Error('Expanded ZIP exceeds safe limits.')
      const stream = await zip.openReadStreamPromise(entry)
      const chunks: Buffer[] = []
      let bytes = 0
      for await (const chunk of stream) {
        bytes += chunk.length
        if (bytes > entry.uncompressedSize) throw Error('Invalid entry size.')
        chunks.push(chunk)
      }
      const buf = Buffer.concat(chunks)
      if (bytes !== entry.uncompressedSize || crc32(buf) !== entry.crc32)
        throw Error('Corrupt ZIP file.')
      files.set(name, buf)
    }
  } finally {
    zip.close()
  }
  if (!files.get('index.html')?.length || !files.has('game.json'))
    throw Error('Include index.html and game.json at the root.')
  return files
}
