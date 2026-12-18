/** Errors whose message is safe and meant to be shown to the user. */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly code: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Only admins can do this.') {
    super(message, 'forbidden');
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Not found.') {
    super(message, 'not_found');
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 'conflict');
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 'validation');
  }
}
