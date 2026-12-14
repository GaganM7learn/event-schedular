import React, { useId } from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, className = '', id, required, ...props }, ref) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;

    return (
      <div className="space-y-1.5">
        <label htmlFor={inputId} className="block text-xs sm:text-sm font-medium text-[#0f3d46]">
          {label}
          {required && <span className="text-[#c0392b] ml-0.5">*</span>}
        </label>
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          className={`w-full h-10 px-3 rounded-xl bg-white border text-sm text-[#0f3d46] placeholder:text-[#7da3ab] transition-colors focus:outline-none focus:ring-2 focus:ring-[#13c5c5]/60 ${
            error
              ? 'border-[#d64545] focus:border-[#d64545]'
              : 'border-[#bfe3ea] focus:border-[#13c5c5]'
          } ${className}`}
          {...props}
        />
        {error ? (
          <p className="text-xs text-[#c0392b]" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p className="text-xs text-[#4b747d]">{helperText}</p>
        ) : null}
      </div>
    );
  },
);

Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  helperText?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, helperText, className = '', id, required, rows = 3, ...props }, ref) => {
    const generatedId = useId();
    const textareaId = id ?? generatedId;

    return (
      <div className="space-y-1.5">
        <label htmlFor={textareaId} className="block text-xs sm:text-sm font-medium text-[#0f3d46]">
          {label}
          {required && <span className="text-[#c0392b] ml-0.5">*</span>}
        </label>
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          required={required}
          aria-invalid={Boolean(error)}
          className={`w-full px-3 py-2 rounded-xl bg-white border text-sm text-[#0f3d46] placeholder:text-[#7da3ab] transition-colors focus:outline-none focus:ring-2 focus:ring-[#13c5c5]/60 ${
            error
              ? 'border-[#d64545] focus:border-[#d64545]'
              : 'border-[#bfe3ea] focus:border-[#13c5c5]'
          } ${className}`}
          {...props}
        />
        {error ? (
          <p className="text-xs text-[#c0392b]" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p className="text-xs text-[#4b747d]">{helperText}</p>
        ) : null}
      </div>
    );
  },
);

Textarea.displayName = 'Textarea';
