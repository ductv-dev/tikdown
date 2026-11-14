import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { codecFamily, downloadSelector, selectFormats } from '../src/tiktok/format-selector.js';
import { toResolveResult } from '../src/tiktok/tiktok.service.js';
import type { YtdlpFormat, YtdlpInfo } from '../src/ytdlp/ytdlp.types.js';

// Output thật của yt-dlp 2026.10.26 (đã lược bớt trường)
const fixture = JSON.parse(readFileSync(new URL('./fixtures/scout2015.json', import.meta.url), 'utf8')) as YtdlpInfo;

describe('selectFormats', () => {
  const formats = selectFormats(fixture.formats!);

  it('bỏ audio-only, gộp bản trùng CDN, sắp theo độ phân giải rồi ưu tiên h264', () => {
    expect(formats.map((f) => `${f.codec}:${f.quality}`)).toEqual(['h265:720', 'h264:540', 'h265:540']);
  });

  it('đề xuất bản nét nhất, kể cả khi là HEVC', () => {
    expect(formats[0]).toMatchObject({ codec: 'h265', quality: 720, height: 1280, recommended: true });
    expect(formats.filter((f) => f.recommended)).toHaveLength(1);
  });

  it('cùng độ phân giải thì h264 đứng trước; trong cùng codec giữ bitrate cao nhất', () => {
    const h264 = formats.find((f) => f.codec === 'h264');
    expect(h264!.formatId).toMatch(/^h264_540p_2240963-/);
    expect(formats.indexOf(h264!)).toBeLessThan(formats.findIndex((f) => f.codec === 'h265' && f.quality === 540));
  });

  it('video mới: 1080p HEVC được đề xuất, 720p H.264 vẫn có (dữ liệu thật @tiktok 11/2026)', () => {
    const input: YtdlpFormat[] = [
      { format_id: 'download', format_note: 'watermarked', vcodec: 'h264', acodec: 'aac' },
      { format_id: 'bytevc1_540p_394950-0', vcodec: 'h265', acodec: 'aac', width: 576, height: 1024, tbr: 394 },
      { format_id: 'h264_720p_1099312-0', vcodec: 'h264', acodec: 'aac', width: 720, height: 1280, tbr: 1099 },
      { format_id: 'bytevc1_720p_481389-0', vcodec: 'h265', acodec: 'aac', width: 720, height: 1280, tbr: 481 },
      { format_id: 'bytevc1_1080p_1163066-0', vcodec: 'h265', acodec: 'aac', width: 1080, height: 1920, tbr: 1163 },
    ];
    expect(selectFormats(input).map((f) => [f.formatId, f.recommended])).toEqual([
      ['bytevc1_1080p_1163066-0', true],
      ['h264_720p_1099312-0', false],
      ['bytevc1_720p_481389-0', false],
      ['bytevc1_540p_394950-0', false],
    ]);
  });

  it('loại format có watermark', () => {
    const input: YtdlpFormat[] = [
      { format_id: 'download', format_note: 'Download video, watermarked', vcodec: 'h264', acodec: 'aac', width: 1080, height: 1920 },
      { format_id: 'watermark_1080', vcodec: 'h264', acodec: 'aac', width: 1080, height: 1920 },
      { format_id: 'play_540', vcodec: 'h264', acodec: 'aac', width: 576, height: 1024 },
    ];
    expect(selectFormats(input).map((f) => f.formatId)).toEqual(['play_540']);
  });

  it('bỏ format không phải http(s) (vd. m3u8)', () => {
    const input: YtdlpFormat[] = [{ format_id: 'hls', protocol: 'm3u8_native', vcodec: 'h264', acodec: 'aac', height: 1024 }];
    expect(selectFormats(input)).toEqual([]);
  });
});

describe('codecFamily', () => {
  it.each([
    ['h264', 'h264'],
    ['avc1.64001F', 'h264'],
    ['h265', 'h265'],
    ['hevc', 'h265'],
    ['bytevc1', 'h265'],
  ])('%s → %s', (input, expected) => expect(codecFamily(input)).toBe(expected));
});

describe('downloadSelector', () => {
  it('formatId đứng đầu, có fallback loại watermark', () => {
    const s = downloadSelector('h264_540p_1-0');
    expect(s.startsWith('h264_540p_1-0/best[vcodec^=h264]')).toBe(true);
    expect(s).toContain('[format_note!*=?watermark]');
  });
});

describe('toResolveResult', () => {
  it('map đúng các trường', () => {
    const r = toResolveResult(fixture);
    expect(r).toMatchObject({
      id: '6718335390845095173',
      author: 'scout2015',
      authorName: 'Scout, Suki & Stella',
      duration: 10,
      thumbnail: 'https://p16-sign.tiktokcdn.com/example.jpeg',
      webpageUrl: 'https://www.tiktok.com/@scout2015/video/6718335390845095173',
    });
    expect(r.formats.length).toBe(3);
  });

  it('báo lỗi nếu là playlist hoặc không có format video', () => {
    expect(() => toResolveResult({ ...fixture, _type: 'playlist' })).toThrow(/không phải một video/);
    expect(() => toResolveResult({ ...fixture, formats: [fixture.formats![0]!] })).toThrow(/không logo/);
  });
});
