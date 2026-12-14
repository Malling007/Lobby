import { api } from './client'

// One queue per iframe. Keep revisions and account data out of the game.
export async function openTestSave(slug: string) {
  const snapshot = await api('developerLoad', { slug })
  let pending = Promise.resolve()
  let resetting = false
  function write(save: unknown, fresh = snapshot.fresh) {
    if (resetting) return Promise.reject(Error('Test save is resetting.'))
    const request = pending.then(async () => {
      const result = await api('developerSave', { slug, ...snapshot, save, fresh })
      Object.assign(snapshot, { revision: result.revision, save, fresh })
    })
    pending = request.catch(() => {})
    return request
  }
  return {
    snapshot,
    write,
    settle: () => pending,
    async reset(fresh: boolean) {
      const request = write(null, fresh)
      resetting = true
      try {
        await request
      } catch (err) {
        resetting = false
        throw err
      }
    },
  }
}
