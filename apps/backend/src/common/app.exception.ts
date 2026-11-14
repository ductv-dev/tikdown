import { HttpException, HttpStatus } from '@nestjs/common';

/** Lỗi có thông điệp tiếng Việt, trả về client dạng `{ message }`. */
export class AppException extends HttpException {
  constructor(status: HttpStatus, message: string) {
    super({ message }, status);
  }
}
