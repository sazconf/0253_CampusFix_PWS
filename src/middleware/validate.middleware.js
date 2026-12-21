const AppError = require('../utils/appError');

function formatZodErrors(zodError) {
  const errors = {};
  for (const issue of zodError.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : 'body';
    if (!errors[key]) errors[key] = [];
    errors[key].push(issue.message);
  }
  return errors;
}

function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return next(AppError.unprocessableEntity('Validation failed.', formatZodErrors(result.error)));
    }
    req[source] = result.data;
    return next();
  };
}

module.exports = { validate, formatZodErrors };
