import {
  forwardRef,
  useImperativeHandle,
  useRef,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";

export interface OtpFieldHandle {
  focus: () => void;
}

export const OtpField = forwardRef<OtpFieldHandle, {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  error?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
  id?: string;
}>(function OtpField(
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
  const digits = Array.from({ length: 6 }, (_, index) => value[index] ?? "");
  const errorId = `${id}-error`;

  useImperativeHandle(ref, () => ({
    focus: () => inputs.current[0]?.focus(),
  }));

  function commit(raw: string, focusIndex?: number) {
    const next = raw.replace(/\D/g, "").slice(0, 6);
    onChange(next);
    if (focusIndex !== undefined) {
      inputs.current[Math.min(focusIndex, 5)]?.focus();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    commit(pasted, Math.min(pasted.length, 5));
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      const next = [...digits];
      next[index - 1] = "";
      commit(next.join(""), index - 1);
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < 5) {
      event.preventDefault();
      inputs.current[index + 1]?.focus();
    }
  }

  return (
    <fieldset className="otp-field" aria-describedby={error ? errorId : undefined}>
      <legend>{label}</legend>
      <div className="otp-field-inputs">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(node) => { inputs.current[index] = node; }}
            id={index === 0 ? id : undefined}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            maxLength={1}
            value={digit}
            disabled={disabled}
            autoFocus={autoFocus && index === 0}
            aria-label={`Dígito ${index + 1} de 6`}
            aria-invalid={error ? true : undefined}
            onFocus={(event) => event.currentTarget.select()}
            onPaste={handlePaste}
            onKeyDown={(event) => handleKeyDown(event, index)}
            onChange={(event) => {
              const entered = event.target.value.replace(/\D/g, "");
              const next = [...digits];
              if (entered.length > 1) {
                commit(entered, Math.min(index + entered.length, 5));
                return;
              }
              next[index] = entered.slice(-1);
              commit(next.join(""), entered ? index + 1 : index);
            }}
          />
        ))}
      </div>
      {error ? <p id={errorId} className="field-error">{error}</p> : null}
    </fieldset>
  );
});
