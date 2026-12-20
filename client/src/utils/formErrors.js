import { ApiError } from "../api/client.js";

export function describeApiError(err) {
  if (err instanceof ApiError) {
    return { formError: err.message, fieldErrors: err.errors || {} };
  }
  return { formError: "Something went wrong. Please try again.", fieldErrors: {} };
}
