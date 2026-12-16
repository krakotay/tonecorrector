const server = Bun.serve({
  hostname: '127.0.0.1',
  port: Number(process.env.PORT ?? 3000),
  fetch(request) {
    const path = new URL(request.url).pathname
    return path === '/' || path === '/index.html'
      ? new Response(Bun.file('dist/index.html'), { headers: { 'Cache-Control': 'no-store' } })
      : new Response(null, { status: 404 })
  },
})
console.log(server.url.href)
