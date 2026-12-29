export class AppError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

export function badRequest(message, errors) {
  return new AppError(400, message, errors);
}

export function unauthorized(message = 'Authentication required') {
  return new AppError(401, message);
}

export function forbidden(message = 'You are not allowed to perform this action') {
  return new AppError(403, message);
}

export function notFound(message = 'Resource not found') {
  return new AppError(404, message);
}

export function conflict(message) {
  return new AppError(409, message);
}
