export function getYoutubeVideoId(url) {
  if (typeof url !== 'string' || !url.trim()) return null
  let parsed
  try {
    parsed = new URL(url.trim())
  } catch {
    return null
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port) return null
  let id
  if (parsed.hostname === 'youtu.be') {
    id = /^\/([^/]+)\/?$/.exec(parsed.pathname)?.[1]
  } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(parsed.hostname)) {
    id = parsed.pathname === '/watch'
      ? parsed.searchParams.get('v')
      : /^\/embed\/([^/]+)\/?$/.exec(parsed.pathname)?.[1]
  } else if (['youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(parsed.hostname)) {
    id = /^\/embed\/([^/]+)\/?$/.exec(parsed.pathname)?.[1]
  }
  return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null
}

export function getYoutubeEmbedUrl(url) {
  const id = getYoutubeVideoId(url)
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null
}
