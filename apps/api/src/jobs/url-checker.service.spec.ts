import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { UrlCheckerService } from './url-checker.service';

describe('UrlCheckerService', () => {
  it('sends a HEAD request and reports a successful HTTP response', async (context) => {
    const fetchMock = context.mock.method(
      globalThis,
      'fetch',
      async () =>
        new Response(null, {
          status: 204,
          statusText: 'No Content',
        }),
    );

    const result = await new UrlCheckerService().check('https://example.com');

    assert.equal(fetchMock.mock.callCount(), 1);
    const call = fetchMock.mock.calls[0];
    assert.equal(call?.arguments[0], 'https://example.com');
    assert.deepEqual(call?.arguments[1], {
      method: 'HEAD',
      redirect: 'follow',
      signal: call.arguments[1]?.signal,
      headers: {
        'user-agent': 'AsyncUrlChecker/1.0',
      },
    });
    assert.deepEqual(result, { status: 'success', httpStatus: 204, error: null });
  });

  it('records non-2xx responses as URL errors while preserving the HTTP status', async (context) => {
    context.mock.method(
      globalThis,
      'fetch',
      async () =>
        new Response(null, {
          status: 404,
          statusText: 'Not Found',
        }),
    );

    const result = await new UrlCheckerService().check('https://example.com/missing');

    assert.deepEqual(result, {
      status: 'error',
      httpStatus: 404,
      error: 'HTTP 404 Not Found',
    });
  });

  it('normalizes network failures into an error result', async (context) => {
    context.mock.method(globalThis, 'fetch', async () => {
      throw new TypeError('fetch failed');
    });

    const result = await new UrlCheckerService().check('https://unreachable.example');

    assert.deepEqual(result, {
      status: 'error',
      httpStatus: null,
      error: 'fetch failed',
    });
  });
});
