import { Injectable } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ConfigService } from '@nestjs/config';
import { LoggerService } from './logger.service';

@Injectable()
export class S3Service {
  private s3Client: S3Client;
  private bucketName: string;

  constructor(
    private configService: ConfigService,
    private logger: LoggerService,
  ) {
    const region = this.configService.get<string>('AWS_REGION');
    const accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>(
      'AWS_SECRET_ACCESS_KEY',
    );
    const bucketName = this.configService.get<string>('AWS_S3_BUCKET');

    if (!region || !accessKeyId || !secretAccessKey || !bucketName) {
      throw new Error('Missing AWS S3 configuration values');
    }

    this.s3Client = new S3Client({
      region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
    this.bucketName = bucketName;
  }

  async saveFile(file: Express.Multer.File) {
    try {
      const timestamp = Date.now();
      const sanitizedFilename = file.originalname
        .replace(/[^a-zA-Z0-9.-]/g, '_')
        .toLowerCase();
      const key = `uploads/${timestamp}_${sanitizedFilename}`;

      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
      });

      // await this.s3Client.send(command);
      // const url = `https://${this.bucketName}.s3.${this.configService.get<string>('AWS_REGION')}.amazonaws.com/${key}`;
      // this.logger.log(`File uploaded to S3: ${url}`, 'S3Service');
      // return url;

      const presignedUrl = await getSignedUrl(this.s3Client, command, {
        expiresIn: 3600, // URL valid for 1 hour
      });

      return {
        presignedUrl,
        key: key,
      };
    } catch (error) {
      this.logger.error(
        `Failed to upload file: ${error.message}`,
        error.stack,
        'S3Service',
      );
      throw new Error(`Failed to upload file: ${error.message}`);
    }
  }

  async getPresignedUrl(objectKey: string) {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: objectKey,
      });

      const url = await getSignedUrl(this.s3Client, command, {
        expiresIn: 3600,
      });
      this.logger.log(`Generated presigned URL for ${objectKey}`, 'S3Service');
      return url;
    } catch (error) {
      this.logger.error(
        `Failed to generate presigned URL: ${error.message}`,
        error.stack,
        'S3Service',
      );
      throw new Error(`Failed to generate presigned URL: ${error.message}`);
    }
  }

  async deleteFile(objectKey: string) {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: objectKey,
      });

      await this.s3Client.send(command);
      this.logger.log(`File deleted from S3: ${objectKey}`, 'S3Service');
    } catch (error) {
      this.logger.error(
        `Failed to delete file: ${error.message}`,
        error.stack,
        'S3Service',
      );
      throw new Error(`Failed to delete file: ${error.message}`);
    }
  }
}
