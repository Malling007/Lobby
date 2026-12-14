import { session } from '../../../lib/server'
import { cloud } from '../../../lib/model'
export async function GET(req: Request) {
  const url = new URL(req.url),
    code = url.searchParams.get('code')
  if (cloud && code) {
    const { error } = await (await session()).auth.exchangeCodeForSession(code)
    if (!error) return Response.redirect(url.origin + '/settings')
  }
  return Response.redirect(url.origin + '/?auth=failed')
}
