/** A problem to show to the staff member, like Python's ValueError in the old repository. */
export class UserError extends Error {
  override name = "UserError";
}

/** The row does not exist, like Python's KeyError in the old repository. */
export class NotFoundError extends Error {
  override name = "NotFoundError";
}

export class BackendUnavailable extends Error {
  override name = "BackendUnavailable";

  constructor(options?: ErrorOptions) {
    super("The shop service is temporarily unavailable. Try again in a moment.", options);
  }
}
