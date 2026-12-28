// Limit bytes as they arrive, including requests without Content-Length.
export async function boundedText(req: Request, limit: number) {
  if (Number(req.headers.get('content-length') || 0) > limit || !req.body) return null
  const stream = req.body.getReader()
  const decoder = new TextDecoder()
  let size = 0,
    value = ''
  try {
    while (true) {
      const chunk = await stream.read()
      if (chunk.done) return value + decoder.decode()
      size += chunk.value.byteLength
      if (size > limit) {
        await stream.cancel()
        return null
      }
      value += decoder.decode(chunk.value, { stream: true })
    }
  } finally {
    stream.releaseLock()
  }
}
