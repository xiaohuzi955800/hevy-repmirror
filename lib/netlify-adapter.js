// Adapter: run the existing Node-style (req, res) handlers as Netlify
// Functions (web Request -> Response). Keeps /api/* paths and env vars
// identical to the Vercel setup; only the transport changes.
export function toNetlifyFunction(handler) {
  return async (request) => {
    const url = new URL(request.url);
    const headers = {};
    request.headers.forEach((value, key) => {
      headers[key.toLowerCase()] = value;
    });
    if (!headers.host) headers.host = url.host;
    if (!headers['x-forwarded-proto']) headers['x-forwarded-proto'] = url.protocol.replace(':', '');

    const req = {
      method: request.method,
      url: url.pathname + url.search,
      headers,
    };

    let statusCode = 200;
    let body = '';
    const responseHeaders = new Map(); // lowercase name -> [values]
    const res = {
      get statusCode() {
        return statusCode;
      },
      set statusCode(code) {
        statusCode = code;
      },
      setHeader(name, value) {
        responseHeaders.set(name.toLowerCase(), [value].flat());
      },
      getHeader(name) {
        const values = responseHeaders.get(name.toLowerCase());
        if (!values) return undefined;
        return values.length === 1 ? values[0] : values;
      },
      end(chunk) {
        if (chunk) body += chunk;
      },
    };

    await handler(req, res);

    const out = new Headers();
    for (const [name, values] of responseHeaders) {
      for (const value of values) out.append(name, value);
    }
    return new Response(body || null, { status: statusCode, headers: out });
  };
}
