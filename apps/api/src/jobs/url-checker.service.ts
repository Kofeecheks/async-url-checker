import { Injectable } from '@nestjs/common';
import type { HeadCheckOutcome } from './job.types';

function readPositiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

@Injectable()
export class UrlCheckerService {
  private readonly timeoutMs = readPositiveInteger(process.env.URL_CHECK_TIMEOUT_MS, 15_000);

  async check(url: string): Promise<HeadCheckOutcome> {
    try {
      const response = await fetch(url, {
        method: 'HEAD',
        redirect: 'follow',
        signal: AbortSignal.timeout(this.timeoutMs),
        headers: {
          'user-agent': 'AsyncUrlChecker/1.0',
        },
      });

      if (response.ok) {
        return {
          status: 'success',
          httpStatus: response.status,
          error: null,
        };
      }

      return {
        status: 'error',
        httpStatus: response.status,
        error: `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`,
      };
    } catch (error) {
      return {
        status: 'error',
        httpStatus: null,
        error: this.describeError(error),
      };
    }
  }

  private describeError(error: unknown): string {
    if (error instanceof Error) {
      if (error.name === 'TimeoutError' || error.name === 'AbortError') {
        return `Request timed out after ${this.timeoutMs} ms`;
      }
      return error.message;
    }
    return 'Unknown request error';
  }
}
