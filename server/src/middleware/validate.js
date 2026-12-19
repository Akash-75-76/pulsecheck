function buildFieldErrors(zodError) {
  const errors = {};
  for (const issue of zodError.issues) {
    const field = issue.path.join(".") || "_";
    if (!errors[field]) errors[field] = issue.message;
  }
  return errors;
}

export function validate(schema) {
  return async (req, res, next) => {
    const result = await schema.safeParseAsync(req.body ?? {});

    if (!result.success) {
      return res
        .status(400)
        .json({ message: "Validation failed", errors: buildFieldErrors(result.error) });
    }

    req.body = result.data;
    next();
  };
}

export function validateParams(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.params ?? {});

    if (!result.success) {
      return res
        .status(400)
        .json({ message: "Validation failed", errors: buildFieldErrors(result.error) });
    }

    req.params = result.data;
    next();
  };
}
