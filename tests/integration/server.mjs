import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const files = {
  '/': ['fixture.html', 'text/html; charset=utf-8'],
  '/fixture.css': ['fixture.css', 'text/css; charset=utf-8'],
  '/fixture.js': ['fixture.js', 'text/javascript; charset=utf-8'],
  '/panel.svg': ['panel.svg', 'image/svg+xml'],
};

export async function startServer(port = 0) {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    const file = files[url.pathname];
    if (!file) {
      response.writeHead(404).end();
      return;
    }
    const [name, type] = file;
    const headers = { 'Content-Type': type };
    if (url.searchParams.has('csp')) {
      headers['Content-Security-Policy'] =
        "default-src 'self'; style-src 'self'; script-src 'self'; require-trusted-types-for 'script'; trusted-types 'none'";
    }
    try {
      response.writeHead(200, headers).end(await readFile(new URL(name, import.meta.url)));
    } catch {
      response.end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return { server, origin: `http://127.0.0.1:${server.address().port}` };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { origin } = await startServer(4173);
  console.log(`Test reader: ${origin}/?kind=long`);
}
