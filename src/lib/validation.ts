import type {
  LoginFormValues,
  ReportIssueValues,
  SignupFormValues,
  ValidationErrors,
} from '../types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CAMPUS_ID_REGEX = /^[A-Za-z]{2,4}-\d{4}-\d{3,5}$|^[A-Za-z0-9-]{5,18}$/;

/** Validates institutional email and minimum password length on sign-in. */
export function validateLoginForm(values: LoginFormValues): ValidationErrors<LoginFormValues> {
  const errors: ValidationErrors<LoginFormValues> = {};

  if (!values.email.trim()) {
    errors.email = 'Institutional email is required.';
  } else if (!EMAIL_REGEX.test(values.email.trim())) {
    errors.email = 'Enter a valid campus email address (e.g. name@campus.edu).';
  }

  if (!values.password) {
    errors.password = 'Password is required.';
  } else if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }

  return errors;
}

/** Validates new account registration fields including campus ID and password strength. */
export function validateSignupForm(values: SignupFormValues): ValidationErrors<SignupFormValues> {
  const errors: ValidationErrors<SignupFormValues> = {};

  if (!values.fullName.trim()) {
    errors.fullName = 'Full name is required.';
  } else if (values.fullName.trim().length < 2) {
    errors.fullName = 'Enter your full name (at least 2 characters).';
  }

  if (!values.email.trim()) {
    errors.email = 'Campus email is required.';
  } else if (!EMAIL_REGEX.test(values.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }

  if (!values.campusId.trim()) {
    errors.campusId = 'Student or staff ID is required.';
  } else if (!CAMPUS_ID_REGEX.test(values.campusId.trim())) {
    errors.campusId = 'Use your institutional ID format (e.g. STU-2026-0418).';
  }

  if (!values.password) {
    errors.password = 'Create a password.';
  } else if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  } else if (!/[A-Za-z]/.test(values.password) || !/\d/.test(values.password)) {
    errors.password = 'Include at least one letter and one number.';
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Confirm your password.';
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}

/**
 * Validates the 3-step student issue report form, enforcing photo evidence when
 * `reportMethod === 'photo'` and descriptive text when `reportMethod === 'text'`.
 */
export function validateReportIssueForm(
  values: ReportIssueValues
): ValidationErrors<ReportIssueValues> {
  const errors: ValidationErrors<ReportIssueValues> = {};

  if (!values.title.trim()) {
    errors.title = 'Provide a clear summary of the facility issue.';
  } else if (values.title.trim().length < 8) {
    errors.title = 'Title should be at least 8 characters for accurate routing.';
  }

  if (values.reportMethod === 'photo') {
    if (!values.photos || values.photos.length === 0) {
      errors.photos = 'Upload or capture at least one photo of the facility issue.';
    }
  } else {
    if (!values.description.trim()) {
      errors.description = 'Describe what is happening so technicians bring the right tools.';
    } else if (values.description.trim().length < 16) {
      errors.description = 'Add a brief description (at least 16 characters).';
    }
  }

  if (!values.building.trim()) {
    errors.building = 'Select the campus building.';
  }

  if (!values.floor.trim()) {
    errors.floor = 'Select the floor level.';
  }

  if (!values.roomOrArea.trim()) {
    errors.roomOrArea = 'Specify the room, lab, or common area.';
  }

  return errors;
}

/** Returns `true` when at least one validation error message is present. */
export function hasValidationErrors<T>(errors: ValidationErrors<T>): boolean {
  return Object.keys(errors).length > 0;
}
