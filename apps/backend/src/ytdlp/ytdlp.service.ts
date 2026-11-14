import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { execFile, spawn } from 'node:child_process';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AppException } from '../common/app.exception.js';
import { getConfig } from '../config.js';
import { describeYtdlpError, lastErrorLine, type YtdlpFailure } from './ytdlp-errors.js';
import type { YtdlpExit, YtdlpInfo, YtdlpStream } from './ytdlp.types.js';

const MAX_JSON_BYTES = 32 * 1024 * 1024;
const MAX_STDERR_BYTES = 64 * 1024;

interface PreparedArgs {
  args: string[];
  cleanup: () => Promise<void>;
}

/**
 * Bọc mọi lời gọi yt-dlp. Luôn chạy binary trực tiếp với mảng tham số
 * (execFile/spawn, shell: false) – không bao giờ ghép chuỗi lệnh shell.
 */
@Injectable()
export class YtdlpService {
  private readonly logger = new Logger(YtdlpService.name);
  private readonly config = getConfig();
  private active = 0;

  /** Giữ 1 slot chạy yt-dlp; trả về hàm nhả slot (gọi nhiều lần vẫn an toàn). */
  acquire(): () => void {
    if (this.active >= this.config.maxConcurrent) {
      throw new AppException(HttpStatus.SERVICE_UNAVAILABLE, 'Máy chủ đang bận, vui lòng thử lại sau vài giây.');
    }
    this.active++;
    let released = false;
    return () => {
      if (!released) {
        released = true;
        this.active--;
      }
    };
  }

  async version(): Promise<string> {
    const { stdout } = await this.run(['--version'], 10_000);
    return stdout.trim();
  }

  /** `yt-dlp -J --no-warnings --no-playlist <url>` */
  async extractInfo(url: string): Promise<YtdlpInfo> {
    const prepared = await this.prepareArgs();
    try {
      const { stdout } = await this.run(
        [...prepared.args, '-J', '--no-playlist', '--', url],
        this.config.resolveTimeoutMs,
      );
      return JSON.parse(stdout) as YtdlpInfo;
    } finally {
      await prepared.cleanup();
    }
  }

  /** `yt-dlp -f <selector> -o - <url>` – video được ghi thẳng ra stdout, không lưu file. */
  async openStream(url: string, formatSelector: string): Promise<YtdlpStream> {
    const prepared = await this.prepareArgs();
    const args = [...prepared.args, '--no-playlist', '--no-progress', '--no-part', '-f', formatSelector, '-o', '-', '--', url];

    const child = spawn(this.config.ytdlpPath, args, { shell: false, stdio: ['ignore', 'pipe', 'pipe'] });

    let stderr = '';
    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk: string) => {
      if (stderr.length < MAX_STDERR_BYTES) stderr += chunk;
    });

    const finished = new Promise<YtdlpExit>((resolve) => {
      let settled = false;
      const done = (exit: YtdlpExit) => {
        if (settled) return;
        settled = true;
        void prepared.cleanup();
        if (exit.code !== 0) this.logger.warn(`yt-dlp stream thoát code=${exit.code}: ${lastErrorLine(exit.stderr)}`);
        resolve(exit);
      };
      child.once('error', (err: NodeJS.ErrnoException) =>
        done({ code: null, stderr: stderr || err.message, notInstalled: err.code === 'ENOENT' }),
      );
      child.once('close', (code) => done({ code, stderr, notInstalled: false }));
    });

    return {
      stdout: child.stdout,
      finished,
      kill: () => {
        if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
      },
    };
  }

  /** Tham số chung: --no-warnings, --proxy, --cookies (bản sao tạm). */
  private async prepareArgs(): Promise<PreparedArgs> {
    const args = ['--no-warnings', '--ignore-config'];
    let cleanup = async () => {};

    if (this.config.ytdlpProxy) args.push('--proxy', this.config.ytdlpProxy);

    if (this.config.ytdlpCookiesFile) {
      // yt-dlp ghi ngược cookie jar vào file khi kết thúc. Dùng bản sao riêng cho mỗi tiến trình để
      // (1) chạy được với file chỉ-đọc như /etc/secrets trên Render, (2) không ghi đè lẫn nhau khi chạy song song.
      try {
        const dir = await mkdtemp(join(tmpdir(), 'ytdlp-cookies-'));
        const copy = join(dir, 'cookies.txt');
        await copyFile(this.config.ytdlpCookiesFile, copy);
        args.push('--cookies', copy);
        cleanup = () => rm(dir, { recursive: true, force: true });
      } catch (err) {
        this.logger.warn(`Không đọc được YTDLP_COOKIES_FILE: ${(err as Error).message}`);
      }
    }
    return { args, cleanup };
  }

  private run(args: string[], timeoutMs: number): Promise<{ stdout: string; stderr: string }> {
    return new Promise((resolve, reject) => {
      execFile(
        this.config.ytdlpPath,
        args,
        { timeout: timeoutMs, killSignal: 'SIGKILL', maxBuffer: MAX_JSON_BYTES, encoding: 'utf8', shell: false },
        (error, stdout, stderr) => {
          if (!error) return resolve({ stdout, stderr });

          const err = error as NodeJS.ErrnoException & { killed?: boolean; signal?: string };
          const failure: YtdlpFailure = {
            stderr: stderr || err.message,
            notInstalled: err.code === 'ENOENT',
            timedOut: err.killed === true && err.signal === 'SIGKILL',
          };
          this.logger.warn(`yt-dlp lỗi: ${failure.timedOut ? 'timeout' : lastErrorLine(failure.stderr)}`);
          const { status, message } = describeYtdlpError(failure);
          reject(new AppException(status, message));
        },
      );
    });
  }
}
