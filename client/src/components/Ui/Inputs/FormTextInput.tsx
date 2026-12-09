import {type ComponentPropsWithoutRef, useId, useState} from 'react';
import {useFormContext} from 'react-hook-form';
import {MdVisibility, MdVisibilityOff} from 'react-icons/md';

type FormInputProps = {
  label: string;
  htmlFor: string;
  placeholder: string;
  required?: boolean;
  autoComplete?: ComponentPropsWithoutRef<'input'>['autoComplete'];
} & (
  | {
      type: 'text' | 'email' | 'password' | 'search' | 'tel' | 'url';
      rows?: never;
    }
  | {type: 'textarea'; rows?: number}
);

export default function FormTextInput({
  label,
  htmlFor,
  type,
  placeholder,
  rows = 5,
  required = false,
  autoComplete,
}: FormInputProps) {
  const [showPassword, setShowPassword] = useState(false);

  const inputId = useId();
  const errorId = `${inputId}-error`;

  const {
    register,
    formState: {errors},
  } = useFormContext();

  const textInputStyle = `shadow-custom rounded-3xl outline-1 outline-offset-0 outline-transparent focus:outline-[#6741D9] focus:shadow-[4px_4px_0_0_#6741D9,0_0_6px_2px_#6741D980] motion-safe:transition-[outline-color,box-shadow] motion-safe:duration-500 text-[#6741D9] p-2 border ${errors && errors[htmlFor] ? 'border-red-500' : 'border-[#6741D9]'} bg-[#EDE9E6] px-3 py-2`;
  const passwordInputStyle = `shadow-custom rounded-3xl outline-1 outline-offset-0 outline-transparent focus-within:outline-[#6741D9] focus-within:shadow-[4px_4px_0_0_#6741D9,0_0_6px_2px_#6741D980] motion-safe:transition-[outline-color,box-shadow] motion-safe:duration-500 text-[#6741D9] border ${errors && errors[htmlFor] ? 'border-red-500' : 'border-[#6741D9]'} bg-[#EDE9E6] px-3 py-2 flex items-center justify-around`;

  const error = errors[htmlFor]?.message as string | undefined;
  const hasError = Boolean(errors[htmlFor]);
  const inputProps = {
    ...register(htmlFor),
    id: inputId,
    'aria-invalid': hasError || undefined,
    'aria-describedby': hasError ? errorId : undefined,
    placeholder,
    required,
    autoComplete,
  };

  return (
    <div className={'grid w-full gap-2'}>
      <label
        className="mb-1 ml-1 font-medium text-[#6741D9] first-letter:capitalize"
        htmlFor={inputId}
      >
        {label}
      </label>

      {type === 'textarea' ? (
        <textarea {...inputProps} rows={rows} className={textInputStyle} />
      ) : type === 'password' ? (
        <div className={passwordInputStyle}>
          <input
            {...inputProps}
            type={showPassword ? 'text' : 'password'}
            className={'grow outline-none'}
          />
          <button
            type="button"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="cursor-pointer hover:animate-pulse focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6741D9]"
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? (
              <MdVisibilityOff aria-hidden="true" size={'22'} />
            ) : (
              <MdVisibility aria-hidden="true" size={'22'} />
            )}
          </button>
        </div>
      ) : (
        <input {...inputProps} type={type} className={textInputStyle} />
      )}

      {/* Validation error */}
      {hasError && (
        <p id={errorId} className={'px-2 text-sm text-red-500 italic'}>
          {error}
        </p>
      )}
    </div>
  );
}
