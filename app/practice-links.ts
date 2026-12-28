// Navigation from the public demo stays in a cookie separate from the working farm.
export function isPractice() {
  if (typeof window === 'undefined') return false
  const { pathname, search } = window.location
  return (
    pathname === '/demo' ||
    (/^\/(farmer|vet|admin|practice|supplier|field)(\/|$)/.test(pathname) &&
      new URLSearchParams(search).get('practice') === '1')
  )
}

export function practiceLink(href: string) {
  if (!isPractice() || !href) return href
  const url = new URL(href, location.href)
  if (
    url.origin !== location.origin ||
    !/^\/(farmer|vet|admin|practice|supplier|field|api)(\/|$)/.test(url.pathname)
  )
    return href
  url.searchParams.set('practice', '1')
  return url.pathname + url.search + url.hash
}
