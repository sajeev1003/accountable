import http from 'node:http'
import { expect, test } from './fixtures.ts'
import { apiPort, webPort } from './ports.ts'

/**
 * Sends a request to this computer for the site named `host`, as the browser does when a web page elsewhere points its
 * own name at 127.0.0.1 (DNS rebinding). Gives the answer's status.
 */
function send(port: number, method: string, path: string, host: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const request = http.request({ host: '127.0.0.1', port, method, path, headers: { host } }, (response) => {
      response.resume()
      resolve(response.statusCode!)
    })
    request.on('error', reject)
    request.end()
  })
}

test("the app and its backend answer only requests sent to this computer's own names", async ({ api }) => {
  for (const name of [`localhost:${webPort}`, `127.0.0.1:${webPort}`]) {
    expect(await send(webPort, 'GET', '/', name), name).toBe(200)
    expect(await send(webPort, 'GET', '/api/organizations', name), name).toBe(200)
  }
  expect(await send(apiPort, 'GET', '/api/organizations', `127.0.0.1:${apiPort}`)).toBe(200)

  const before = await api.list('organizations')
  const answered: string[] = []
  for (const name of ['attacker.example', `attacker.example:${webPort}`, 'localhost.attacker.example']) {
    for (const [port, method, path] of [
      [webPort, 'GET', '/'],
      [webPort, 'GET', '/src/main.tsx'],
      [webPort, 'GET', '/api/organizations'],
      [webPort, 'DELETE', '/api/organizations/1'],
      [apiPort, 'GET', '/api/organizations'],
      [apiPort, 'DELETE', '/api/organizations/1'],
    ] as const) {
      const status = await send(port, method, path, name)
      // The web server refuses with 403 and the backend with 400, whichever sees the request first.
      if (status !== 403 && status !== 400) answered.push(`${method} ${path} on port ${port} for ${name}: ${status}`)
    }
  }
  expect(answered, 'Requests that were answered').toEqual([])
  expect(await api.list('organizations')).toEqual(before)
})
