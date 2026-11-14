import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';

const DEFAULT_MESSAGES: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: 'Yêu cầu không hợp lệ.',
  [HttpStatus.NOT_FOUND]: 'Không tìm thấy đường dẫn này.',
  [HttpStatus.METHOD_NOT_ALLOWED]: 'Phương thức không được hỗ trợ.',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'Dữ liệu gửi lên quá lớn.',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Bạn thao tác quá nhanh, vui lòng thử lại sau 1 phút.',
};

/** Đảm bảo mọi lỗi đều trả về JSON `{ message }` tiếng Việt. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();

    // Đã bắt đầu stream video thì không thể gửi JSON nữa – cắt kết nối để trình duyệt báo tải lỗi.
    if (res.headersSent) {
      res.destroy();
      return;
    }

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Lỗi máy chủ, vui lòng thử lại sau.';

    if (exception instanceof ThrottlerException) {
      status = HttpStatus.TOO_MANY_REQUESTS;
      message = DEFAULT_MESSAGES[status]!;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      message = extractMessage(exception.getResponse()) ?? DEFAULT_MESSAGES[status] ?? message;
      // Thông điệp mặc định tiếng Anh của Nest (vd. "Cannot GET /x") → thay bằng tiếng Việt
      if (status === HttpStatus.NOT_FOUND && /^Cannot \w+ /.test(message)) {
        message = DEFAULT_MESSAGES[status]!;
      }
      // Lỗi parse body từ body-parser (tiếng Anh)
      if (status === HttpStatus.BAD_REQUEST && /JSON|Unexpected token/i.test(message)) {
        message = 'Dữ liệu gửi lên không đúng định dạng JSON.';
      }
      if (status === HttpStatus.PAYLOAD_TOO_LARGE) {
        message = DEFAULT_MESSAGES[status]!;
      }
    } else {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    }

    res.status(status).json({ message });
  }
}

function extractMessage(body: string | object): string | undefined {
  if (typeof body === 'string') return body;
  const msg = (body as { message?: unknown }).message;
  if (typeof msg === 'string') return msg;
  if (Array.isArray(msg) && typeof msg[0] === 'string') return msg[0]; // lỗi từ ValidationPipe
  return undefined;
}
