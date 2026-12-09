import FormTextInput from '../Ui/Inputs/FormTextInput.tsx';
import {type SubmitHandler, useFormContext} from 'react-hook-form';
import type {RegisterInputType} from '../../schemas/AuthSchemas.ts';
import SubmitButton from '../Ui/buttons/SubmitButton.tsx';

type Props = {
  onSubmit: SubmitHandler<any>;
  errorMessage: string | null;
  successMessage: string | null;
};

function SignUpForm({onSubmit, errorMessage, successMessage}: Props) {
  const {handleSubmit} = useFormContext<RegisterInputType>();

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="mb-4 grid w-96 gap-5 rounded-2xl bg-[#EDE9E6] p-6"
    >
      <FormTextInput
        label={'Email'}
        htmlFor={'email'}
        type={'email'}
        placeholder={'email'}
        autoComplete="email"
        required={true}
      />
      <FormTextInput
        label={'Password'}
        htmlFor={'password'}
        type={'password'}
        placeholder={'password'}
        autoComplete="new-password"
        required={true}
      />
      <FormTextInput
        label={'Confirm Password'}
        htmlFor={'confirmPassword'}
        type={'password'}
        placeholder={'password'}
        autoComplete="new-password"
        required={true}
      />
      {errorMessage && (
        <div className="text-center text-red-500">{errorMessage}</div>
      )}
      {successMessage && (
        <div className="text-center text-green-700">{successMessage}</div>
      )}
      <SubmitButton label="Sign Up" />
    </form>
  );
}

export default SignUpForm;
