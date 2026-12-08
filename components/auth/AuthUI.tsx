"use client";

import Link from "next/link";
import {
  forwardRef,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import Icon from "@/components/public/Icon/Icon";

/** The auth screens' building blocks, in the Provenix catalogue style: underline fields, a noir
 *  bar button, gold hairlines. */

export function AuthHeading({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="label-caps text-brand-600">{eyebrow}</p>
      <h1 className="text-headline-lg-mobile font-bold text-noir sm:text-headline-lg">{title}</h1>
      {children && <p className="text-body-md text-neutral-500">{children}</p>}
    </div>
  );
}

export function BackLink({ href, onClick, children }: { href?: string; onClick?: () => void; children: ReactNode }) {
  const className = "label-caps inline-flex items-center gap-1.5 text-neutral-500 transition-colors hover:text-noir";
  return href ? (
    <Link href={href} className={className}>
      <span aria-hidden="true">←</span> {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      <span aria-hidden="true">←</span> {children}
    </button>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  /** Mark the field wrong without a message of its own (the form says why): a red box that shakes. */
  invalid?: boolean;
  /** Rendered at the right end of the underline (a Show/Hide toggle). */
  trailing?: ReactNode;
  /** Rendered under the field (a strength meter, a helper link). */
  below?: ReactNode;
}

const UNDERLINE =
  "w-full rounded-none border-0 border-b bg-transparent px-0 pb-2.5 pt-1 text-body-md text-noir outline-none ring-0 transition-colors placeholder:font-light placeholder:text-neutral-500 focus:ring-0";

/** A label over an underline-only input. The underline turns gold on focus, oxblood on error. */
export const UnderlineField = forwardRef<HTMLInputElement, FieldProps>(function UnderlineField(
  { label, error, invalid = false, trailing, below, id, className = "", ...input },
  ref,
) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={fieldId} className="label-caps text-noir">
        {label}
      </label>
      {/* Invalid: the row becomes a red box; the negative margin keeps the text where it was. */}
      <div
        className={`relative flex items-center ${
          invalid ? "auth-field-invalid -mx-3 rounded-[2px] border border-danger-500 bg-danger-50 px-3 pt-1.5" : ""
        }`}
      >
        <input
          ref={ref}
          id={fieldId}
          aria-invalid={error || invalid ? true : undefined}
          aria-describedby={error ? `${fieldId}-error` : undefined}
          className={`${UNDERLINE} ${
            invalid ? "border-transparent" : error ? "border-danger-500" : "border-neutral-300 focus:border-gold"
          } ${trailing ? "pr-16" : ""} ${className}`}
          {...input}
        />
        {trailing && <div className={`absolute bottom-2.5 ${invalid ? "right-3" : "right-0"}`}>{trailing}</div>}
      </div>
      {error && (
        <p id={`${fieldId}-error`} className="text-body-sm text-danger-500">
          {error}
        </p>
      )}
      {below}
    </div>
  );
});

/** A password field with a Show/Hide text toggle on the underline. */
export function PasswordField(props: Omit<FieldProps, "type" | "trailing">) {
  const [shown, setShown] = useState(false);
  return (
    <UnderlineField
      {...props}
      type={shown ? "text" : "password"}
      trailing={
        <button
          type="button"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-pressed={shown}
          className="label-caps text-neutral-500 transition-colors hover:text-noir"
        >
          {shown ? "Hide" : "Show"}
        </button>
      }
    />
  );
}

/** Four gold segments for a new password: length, mixed case, a number or symbol, and 16+ chars. */
export function passwordScore(password: string): number {
  if (!password) return 0;
  return [
    password.length >= 12,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /[\d\W_]/.test(password),
    password.length >= 16,
  ].filter(Boolean).length;
}

const STRENGTH_LABEL = ["", "Weak", "Fair", "Strong", "Excellent"];

export function StrengthMeter({ password }: { password: string }) {
  const score = passwordScore(password);
  return (
    <div className="pt-1" aria-live="polite">
      <div className="grid grid-cols-4 gap-1.5">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-[2px] transition-colors duration-300 ${i < score ? "bg-gold" : "bg-neutral-300"}`} />
        ))}
      </div>
      {score > 0 && <p className="mt-1.5 font-label text-[10px] uppercase tracking-[0.14em] text-brand-600">{STRENGTH_LABEL[score]}</p>}
    </div>
  );
}

/** The full-width noir bar button. */
export function PrimaryButton({
  children,
  isLoading = false,
  disabled,
  type = "submit",
  onClick,
}: {
  children: ReactNode;
  isLoading?: boolean;
  disabled?: boolean;
  type?: "submit" | "button";
  onClick?: () => void;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      className="label-caps flex h-[52px] w-full items-center justify-center gap-2 rounded-[2px] bg-noir text-ivory transition-colors hover:bg-charcoal disabled:cursor-not-allowed disabled:opacity-60"
    >
      {isLoading && <span className="h-3.5 w-3.5 animate-spin rounded-full border border-ivory/30 border-t-ivory" />}
      {children}
    </button>
  );
}

export function OrDivider() {
  return (
    <div className="relative flex items-center justify-center" role="separator">
      <span className="w-full border-t border-neutral-300" />
      <span className="label-caps absolute bg-ivory px-4 text-gold">Or</span>
    </div>
  );
}

/** A form-level message: oxblood for errors, verdigris for success. */
/** A form-level message - "Incorrect email or password." and the like - as a tinted line with a
 *  coloured rule and icon. It re-mounts on every new message, so a repeated error shakes again. */
export function FormMessage({ message, tone = "error" }: { message?: string | null; tone?: "error" | "success" }) {
  if (!message) return null;
  const error = tone === "error";
  return (
    <div
      role={error ? "alert" : "status"}
      className={`auth-form-message flex items-start gap-3 rounded-[2px] border-l-[3px] px-4 py-3 ${
        error ? "auth-form-message--error border-danger-500 bg-danger-50 text-danger-600" : "border-success-500 bg-success-50 text-success-700"
      }`}
    >
      <Icon name={error ? "error" : "check_circle"} size={18} filled className="mt-px shrink-0" />
      <p className="text-body-sm font-medium leading-snug">{message}</p>
    </div>
  );
}

export function TrustFooter({ icon = "lock", children }: { icon?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-center gap-2 border-t border-champagne/60 pt-5 text-center">
      <Icon name={icon} size={14} className="shrink-0 text-gold" />
      <p className="font-label text-[10px] uppercase tracking-[0.12em] text-neutral-500">{children}</p>
    </div>
  );
}

export function GoldLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="ml-1 border-b border-gold font-medium text-brand-600 transition-colors hover:border-noir hover:text-noir">
      {children}
    </Link>
  );
}

/**
 * Six single-digit underline boxes for an authenticator code. Typing advances, Backspace goes
 * back, and pasting a whole code fills every box.
 */
export function OtpInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  // Empty boxes are kept as spaces in `value`, so clearing a middle digit does not shift the rest.
  // A complete code is six digits with no spaces.
  const digits = Array.from({ length: 6 }, (_, i) => (value[i] ?? "").trim());

  function setAt(index: number, digit: string) {
    const next = digits.slice();
    next[index] = digit;
    onChange(next.map((d) => d || " ").join("").trimEnd());
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>, index: number) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      refs.current[index - 1]?.focus();
      setAt(index - 1, "");
    }
    if (e.key === "ArrowLeft" && index > 0) refs.current[index - 1]?.focus();
    if (e.key === "ArrowRight" && index < 5) refs.current[index + 1]?.focus();
  }

  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const code = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!code) return;
    e.preventDefault();
    onChange(code);
    refs.current[Math.min(code.length, 5)]?.focus();
  }

  return (
    <div className="flex items-center justify-between gap-3" role="group" aria-label="Authentication code">
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={digit}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          autoFocus={i === 0}
          maxLength={1}
          aria-label={`Digit ${i + 1}`}
          onPaste={onPaste}
          onKeyDown={(e) => onKeyDown(e, i)}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, "").slice(-1);
            setAt(i, d);
            if (d && i < 5) refs.current[i + 1]?.focus();
          }}
          className={`h-14 w-12 rounded-none border-0 border-b bg-transparent text-center font-label text-[28px] font-bold text-noir outline-none ring-0 transition-colors focus:border-b-2 focus:border-gold focus:bg-gold/5 focus:ring-0 ${
            digit ? "border-noir" : "border-neutral-300"
          }`}
        />
      ))}
    </div>
  );
}

/** A large thin-line status icon for a result screen: gold for success, oxblood for a problem. */
export function StatusIcon({ name, tone = "gold" }: { name: string; tone?: "gold" | "danger" | "muted" }) {
  const colour = tone === "gold" ? "border-gold text-gold" : tone === "danger" ? "border-danger-500 text-danger-500" : "border-neutral-400 text-neutral-500";
  return (
    <span className={`flex h-14 w-14 items-center justify-center rounded-full border ${colour}`}>
      <Icon name={name} size={26} weight={300} />
    </span>
  );
}

/** The new-password rules as a live checklist, each ticking gold as it is met. */
export function PasswordChecklist({ password }: { password: string }) {
  const rules = [
    { label: "At least 12 characters", met: password.length >= 12 },
    { label: "Upper and lower case", met: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { label: "A number or symbol", met: /[\d\W_]/.test(password) },
  ];
  return (
    <ul className="space-y-2" aria-label="Password guidance">
      {rules.map((rule) => (
        <li key={rule.label} className={`flex items-center gap-2.5 text-body-sm transition-colors ${rule.met ? "text-noir" : "text-neutral-500"}`}>
          <Icon name={rule.met ? "check" : "radio_button_unchecked"} size={15} weight={rule.met ? 700 : 300} className={rule.met ? "text-gold" : "text-neutral-400"} />
          {rule.label}
        </li>
      ))}
    </ul>
  );
}
