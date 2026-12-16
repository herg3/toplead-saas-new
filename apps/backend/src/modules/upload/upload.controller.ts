import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { UploadAccessGuard } from '../../common/guards/upload-access.guard';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { CreatePublicSignedUploadUrlDto, CreateSignedUploadUrlDto } from './dto/upload.dto';
import { resolveUploadType } from './upload.constants';
import { UploadService } from './upload.service';

@ApiTags('文件上传')
@Controller('upload')
@ApiBearerAuth()
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post()
  @UseGuards(UploadAccessGuard)
  @ApiOperation({ summary: '上传文件' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
        type: {
          type: 'string',
          enum: ['logo', 'banner', 'avatar', 'images'],
          description: '文件类型，决定存储目录',
        },
      },
    },
  })
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(@UploadedFile() file: Express.Multer.File, @Body('type') type: string) {
    if (!file) {
      throw new BadRequestException('请选择要上传的文件');
    }

    const resolvedType = resolveUploadType(type);
    const url = this.uploadService.getFileUrl(file, resolvedType);

    return {
      success: true,
      url,
      filename: file.filename,
      originalname: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  @Post('avatar')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '用户上传自己的头像' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async uploadAvatar(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('请选择要上传的头像');
    }

    const url = this.uploadService.getFileUrl(file, 'avatar');

    return {
      success: true,
      url,
      filename: file.filename,
      originalname: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  @Post('training-image')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '用户上传训练档案图片' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  async uploadTrainingImage(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('请选择要上传的训练图片');
    }

    const url = this.uploadService.getFileUrl(file, 'images');

    return {
      success: true,
      url,
      filename: file.filename,
      originalname: file.originalname,
      size: file.size,
      mimetype: file.mimetype,
    };
  }

  @Post('multiple')
  @UseGuards(UploadAccessGuard)
  @ApiOperation({ summary: '批量上传文件' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FilesInterceptor('files', 10))
  async uploadMultiple(@UploadedFiles() files: Express.Multer.File[], @Body('type') type: string) {
    if (!files || files.length === 0) {
      throw new BadRequestException('请选择要上传的文件');
    }

    const resolvedType = resolveUploadType(type);
    const results = files.map((file) => ({
      url: this.uploadService.getFileUrl(file, resolvedType),
      filename: file.filename,
      originalname: file.originalname,
    }));

    return {
      success: true,
      files: results,
    };
  }

  @Post('signed-url')
  @UseGuards(UploadAccessGuard)
  @ApiOperation({ summary: '生成本地上传文件短期签名访问 URL' })
  createSignedUrl(@Body() body: CreateSignedUploadUrlDto) {
    return this.uploadService.createSignedUrl(body.path, body.expiresInSeconds);
  }

  @Post('public-signed-url')
  @ApiOperation({ summary: '生成公开展示上传文件的短期签名访问 URL' })
  createPublicSignedUrl(@Body() body: CreatePublicSignedUploadUrlDto) {
    return this.uploadService.createPublicSignedUrl(body.path, body.expiresInSeconds);
  }

  @Get('private/:path')
  @ApiOperation({ summary: '通过短期签名访问本地上传文件' })
  readSignedFile(
    @Param('path') path: string,
    @Query('expires') expires: string,
    @Query('signature') signature: string,
    @Res() response: Response,
  ) {
    const filePath = this.uploadService.resolveSignedFile(path, Number(expires), signature);
    return response.sendFile(filePath);
  }
}
