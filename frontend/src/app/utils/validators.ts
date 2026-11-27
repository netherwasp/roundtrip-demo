import { ValidatorFn, AbstractControl, ValidationErrors } from "@angular/forms";

export const PASSWORD_MEDIUM_REGEX =
  // Medium: 8-64 chars with at least two of: lowercase, uppercase, digit
  /^(?=.{8,64}$)(?:(?=.*[a-z])(?=.*[A-Z])|(?=.*[a-z])(?=.*\d)|(?=.*[A-Z])(?=.*\d)).*$/.source;

export const PASSWORD_STRONG_REGEX =
  // Strong: 8-64 chars with lowercase, uppercase, digit, and a special character
  /^(?=.{8,64}$)(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).*$/.source;

export class PasswordValidators {
  // 1. Password Strength Validator
  static strength(): ValidatorFn {
    const medium = new RegExp(PASSWORD_MEDIUM_REGEX);
    const strong = new RegExp(PASSWORD_STRONG_REGEX);

    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value;

      if (!value) return null;

      return strong.test(value) ? null : { passwordStrength: true };
    };
  }

  // 2. Confirm Password Match Validator
  static match(matchTo: string): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const formGroup = control.parent;
      if (!formGroup) return null;

      const mainControl = formGroup.get(matchTo);
      const confirmControl = control;

      if (!mainControl || !confirmControl) return null;

      // If they don't match, return the error object
      return mainControl.value !== confirmControl.value ? { mismatch: true } : null;
    };
  }
}
