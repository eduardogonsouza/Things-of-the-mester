import {
  forwardRef,
  useImperativeHandle,
  useRef,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import { normalizeOtp } from "../auth/security";

export interface OtpFieldHandle {
  focus: () => void;
}

const OTP_LENGTH = 6;

function replaceAt(digits: string[], index: number, digit: string): string[] {
  return digits.map((current, position) =>
    position === index ? digit : current,
  );
}

function replaceFrom(
  digits: string[],
  index: number,
  entered: string,
): string[] {
  return digits.map((current, position) =>
    position >= index && position < index + entered.length
      ? (entered[position - index] ?? "")
      : current,
  );
}

interface OtpFieldProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
  id?: string;
}

export const OtpField = forwardRef<OtpFieldHandle, OtpFieldProps>(
  function OtpField(
    {
      value,
      onChange,
      label = "Código do autenticador",
      error,
      disabled = false,
      autoFocus = false,
      id = "otp",
    },
    ref,
  ) {
    const inputs = useRef<Array<HTMLInputElement | null>>([]);
    const normalized = normalizeOtp(value);
    const digits = Array.from(
      { length: OTP_LENGTH },
      (_, index) => normalized[index] ?? "",
    );
    const errorId = `${id}-error`;

    useImperativeHandle(ref, () => ({
      focus: () => inputs.current[0]?.focus(),
    }));

    function focusDigit(index: number) {
      const bounded = Math.max(0, Math.min(index, OTP_LENGTH - 1));
      window.requestAnimationFrame(() => inputs.current[bounded]?.focus());
    }

    function commit(nextDigits: string[], focusIndex?: number) {
      onChange(normalizeOtp(nextDigits.join("")));
      if (focusIndex !== undefined) focusDigit(focusIndex);
    }

    function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
      const pasted = normalizeOtp(event.clipboardData.getData("text"));
      if (!pasted) return;

      event.preventDefault();
      onChange(pasted);
      focusDigit(pasted.length - 1);
    }

    function handleKeyDown(
      event: KeyboardEvent<HTMLInputElement>,
      index: number,
    ) {
      if (event.key === "Backspace" && !digits[index] && index > 0) {
        event.preventDefault();
        commit(replaceAt(digits, index - 1, ""), index - 1);
      } else if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault();
        focusDigit(index - 1);
      } else if (event.key === "ArrowRight" && index < OTP_LENGTH - 1) {
        event.preventDefault();
        focusDigit(index + 1);
      }
    }

    return (
      <fieldset
        className="otp-field"
        aria-describedby={error ? errorId : undefined}
        disabled={disabled}
      >
        <legend>{label}</legend>
        <div className="otp-field-inputs">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(node) => {
                inputs.current[index] = node;
              }}
              id={index === 0 ? id : undefined}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              maxLength={1}
              value={digit}
              autoFocus={autoFocus && index === 0}
              aria-label={`Dígito ${index + 1} de ${OTP_LENGTH}`}
              aria-invalid={error ? true : undefined}
              onFocus={(event) => event.currentTarget.select()}
              onPaste={handlePaste}
              onKeyDown={(event) => handleKeyDown(event, index)}
              onChange={(event) => {
                const entered = normalizeOtp(event.target.value);

                if (entered.length > 1) {
                  commit(
                    replaceFrom(digits, index, entered),
                    index + entered.length,
                  );
                  return;
                }

                commit(
                  replaceAt(digits, index, entered.slice(-1)),
                  entered ? index + 1 : index,
                );
              }}
            />
          ))}
        </div>
        {error ? (
          <p id={errorId} className="field-error" role="alert">
            {error}
          </p>
        ) : null}
      </fieldset>
    );
  },
);
