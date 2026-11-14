import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

// Lưu ý: decorator chạy từ dưới lên; kết hợp `stopAtFirstError` trong ValidationPipe
// nên điều kiện cơ bản nhất (IsString) đặt dưới cùng để báo lỗi trước.
export class ResolveDto {
  @MaxLength(2048, { message: 'Link quá dài.' })
  @IsNotEmpty({ message: 'Vui lòng nhập link TikTok.' })
  @IsString({ message: 'Vui lòng nhập link TikTok.' })
  url: string;
}

export class DownloadQueryDto extends ResolveDto {
  @Matches(/^[\w.-]{1,64}$/, { message: 'Mã chất lượng không hợp lệ.' })
  @IsString({ message: 'Mã chất lượng không hợp lệ.' })
  @IsOptional()
  formatId?: string;
}
