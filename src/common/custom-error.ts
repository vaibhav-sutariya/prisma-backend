export class CustomError extends Error {
  status: number;
  code: string;
  details?: any[];

  constructor(
    status: number,
    code: string,
    message: string,
    details: any[] = [],
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.name = this.constructor.name;
    Error.captureStackTrace(this, this.constructor);
  }
}
