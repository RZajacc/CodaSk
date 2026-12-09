import FormTextInput from '../Ui/Inputs/FormTextInput.tsx';
import {type SubmitHandler, useFormContext} from 'react-hook-form';
import {type LoginInputType} from '../../schemas/AuthSchemas.ts';
import SubmitButton from '../Ui/buttons/SubmitButton.tsx';

type Props = {
  onSubmit: SubmitHandler<LoginInputType>;
  loginError: string | null;
};

export default function LogInForm({onSubmit, loginError}: Props) {
  const {handleSubmit} = useFormContext<LoginInputType>();

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      data-testid="login-form"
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
        autoComplete="current-password"
        required={true}
      />

      <SubmitButton label="Log In" />

      {loginError && (
        <div className={'text-center text-red-500'}>{loginError}</div>
      )}
    </form>
  );
}
