import axios from "axios";

type FlattenedValidationErrors = {
  formErrors?: string[];
  fieldErrors?: Record<string, string[] | undefined>;
};

type ApiErrorResponse = {
  message?: string;
  errors?: FlattenedValidationErrors;
};

function getFlattenedValidationMessage(errors: FlattenedValidationErrors | undefined): string | null {
  if (!errors) {
    return null;
  }

  const firstFormError = errors.formErrors?.find(Boolean);
  if (firstFormError) {
    return firstFormError;
  }

  const fieldErrors = Object.values(errors.fieldErrors ?? {});
  for (const entry of fieldErrors) {
    const firstFieldError = entry?.find(Boolean);
    if (firstFieldError) {
      return firstFieldError;
    }
  }

  return null;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError(error)) {
    return error instanceof Error && error.message ? error.message : fallback;
  }

  const data = error.response?.data as ApiErrorResponse | undefined;
  const validationMessage = getFlattenedValidationMessage(data?.errors);

  if (validationMessage) {
    return validationMessage;
  }

  if (data?.message) {
    return data.message;
  }

  return fallback;
}
