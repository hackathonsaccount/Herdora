import App from '../client-app'

export default async function Route({
  params,
  searchParams,
}: {
  params: Promise<{ path: string[] }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { path } = await params
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === 'string') query.set(key, value)
    else if (Array.isArray(value)) for (const item of value) query.append(key, item)
  }
  const pathname = '/' + path.map(encodeURIComponent).join('/')
  return <App initialPath={pathname + (query.size ? '?' + query.toString() : '')} />
}
