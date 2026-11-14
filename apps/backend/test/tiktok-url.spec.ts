import { describe, expect, it } from 'vitest';
import { parseTiktokUrl } from '../src/tiktok/tiktok-url.js';

describe('parseTiktokUrl', () => {
  it('chấp nhận link video đầy đủ và chuẩn hoá (bỏ query)', () => {
    expect(parseTiktokUrl('https://www.tiktok.com/@scout2015/video/6718335390845095173?is_from_webapp=1&lang=vi')).toEqual({
      url: 'https://www.tiktok.com/@scout2015/video/6718335390845095173',
      videoId: '6718335390845095173',
      author: 'scout2015',
      isShortLink: false,
    });
  });

  it('chấp nhận tiktok.com, m.tiktok.com và link thiếu https://', () => {
    for (const u of [
      'https://tiktok.com/@a.b_c/video/1234567890',
      'https://m.tiktok.com/@a.b_c/video/1234567890',
      'www.tiktok.com/@a.b_c/video/1234567890',
    ]) {
      expect(parseTiktokUrl(u).url).toBe('https://www.tiktok.com/@a.b_c/video/1234567890');
    }
  });

  it('chấp nhận link rút gọn vm/vt và /t/', () => {
    expect(parseTiktokUrl('https://vm.tiktok.com/ZMabc123/').url).toBe('https://vm.tiktok.com/ZMabc123/');
    expect(parseTiktokUrl('https://vt.tiktok.com/ZSxyz789').url).toBe('https://vt.tiktok.com/ZSxyz789/');
    expect(parseTiktokUrl('https://www.tiktok.com/t/ZTabcdef/').url).toBe('https://www.tiktok.com/t/ZTabcdef/');
  });

  it('tách link từ đoạn text chia sẻ của app', () => {
    const r = parseTiktokUrl('Xem video của @abc trên TikTok! https://vt.tiktok.com/ZSabc123/ #fyp');
    expect(r).toMatchObject({ url: 'https://vt.tiktok.com/ZSabc123/', isShortLink: true });
  });

  it.each([
    ['host lạ', 'https://evil.com/@a/video/1234567890'],
    ['host giả mạo hậu tố', 'https://tiktok.com.evil.com/@a/video/1234567890'],
    ['host giả mạo tiền tố', 'https://nottiktok.com/@a/video/1234567890'],
    ['userinfo', 'https://www.tiktok.com@evil.com/@a/video/1234567890'],
    ['có port', 'https://www.tiktok.com:8443/@a/video/1234567890'],
    ['giao thức khác', 'javascript:alert(1)'],
    ['file://', 'file:///etc/passwd'],
    ['trang cá nhân', 'https://www.tiktok.com/@scout2015'],
    ['bài ảnh', 'https://www.tiktok.com/@a/photo/1234567890'],
    ['id không phải số', 'https://www.tiktok.com/@a/video/abc'],
    ['vm có path lạ', 'https://vm.tiktok.com/a/b/c'],
    ['rỗng', '   '],
    ['bắt đầu bằng dấu -', '--exec=rm'],
  ])('từ chối: %s', (_name, input) => {
    expect(() => parseTiktokUrl(input)).toThrow();
  });
});
