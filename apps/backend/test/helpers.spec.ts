import { HttpStatus } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { buildFilename, contentDisposition } from '../src/tiktok/filename.js';
import { describeYtdlpError } from '../src/ytdlp/ytdlp-errors.js';

describe('filename', () => {
  it('ghép <author>_<id>.mp4', () => {
    expect(buildFilename('scout2015', '123')).toEqual({ ascii: 'scout2015_123.mp4', unicode: 'scout2015_123.mp4' });
  });

  it('làm sạch ký tự nguy hiểm và tiếng Việt', () => {
    const { ascii, unicode } = buildFilename('Đức "Việt"/../\\x', '1');
    expect(ascii).toBe('Duc_Viet_.._x_1.mp4');
    expect(unicode).not.toMatch(/["/\\]/);
    expect(unicode).toContain('Đức');
  });

  it('fallback khi thiếu dữ liệu', () => {
    expect(buildFilename(undefined, undefined).ascii).toBe('tiktok.mp4');
  });

  it('header có filename và filename* (RFC 5987), không chứa xuống dòng', () => {
    const h = contentDisposition('Ngọc\r\nSet-Cookie: x', "9'9");
    expect(h).toMatch(/^attachment; filename="[A-Za-z0-9._-]+\.mp4"; filename\*=UTF-8''[A-Za-z0-9%._~-]+\.mp4$/);
    expect(h).not.toMatch(/[\r\n]/);
  });
});

describe('describeYtdlpError', () => {
  it.each([
    ['ERROR: [TikTok] 1: Your IP address is blocked from accessing this post', HttpStatus.NOT_FOUND],
    ['ERROR: [TikTok] 1: You do not have permission to view this post. Log into an account that has access', HttpStatus.FORBIDDEN],
    ['ERROR: Unsupported URL: https://www.tiktok.com/', HttpStatus.BAD_REQUEST],
    ['ERROR: [TikTok] 1: Unable to download webpage: HTTP Error 403: Forbidden', HttpStatus.BAD_GATEWAY],
    ['ERROR: [TikTok] 1: HTTP Error 429: Too Many Requests', HttpStatus.SERVICE_UNAVAILABLE],
    ['ERROR: [TikTok] 1: Requested format is not available', HttpStatus.NOT_FOUND],
    ['ERROR: something weird', HttpStatus.BAD_GATEWAY],
  ])('%s → %i', (stderr, status) => {
    expect(describeYtdlpError({ stderr }).status).toBe(status);
  });

  it('timeout và thiếu yt-dlp', () => {
    expect(describeYtdlpError({ stderr: '', timedOut: true }).status).toBe(HttpStatus.GATEWAY_TIMEOUT);
    expect(describeYtdlpError({ stderr: '', notInstalled: true }).message).toMatch(/chưa cài/);
  });
});
