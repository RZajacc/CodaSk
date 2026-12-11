import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {ComponentProps} from 'react';
import {FormProvider, useForm} from 'react-hook-form';
import {describe, expect, it, vi} from 'vitest';
import FormTextInput from './FormTextInput';

function TestForm({
  type,
  onSubmit = () => {},
}: {
  type: ComponentProps<typeof FormTextInput>['type'];
  onSubmit?: (values: {field: string}) => void;
}) {
  const methods = useForm<{field: string}>();

  return (
    <FormProvider {...methods}>
      <form onSubmit={methods.handleSubmit(onSubmit)}>
        <FormTextInput
          label="Field"
          htmlFor="field"
          type={type}
          placeholder="Enter a value"
          autoComplete="off"
        />
        <button
          type="button"
          onClick={() => methods.setError('field', {message: 'Invalid value'})}
        >
          Set error
        </button>
        <button type="button" onClick={() => methods.clearErrors('field')}>
          Clear error
        </button>
        <button type="submit" disabled={methods.formState.isSubmitting}>
          Submit
        </button>
      </form>
    </FormProvider>
  );
}

describe('FormTextInput', () => {
  it.each(['text', 'email', 'password', 'textarea'] as const)(
    'associates the label and error with the %s control',
    (type) => {
      render(<TestForm type={type} />);
      const input = screen.getByLabelText('Field');

      expect(input).not.toHaveAttribute('aria-invalid');
      expect(input).not.toHaveAttribute('aria-describedby');
      expect(input).toHaveAttribute('autocomplete', 'off');

      fireEvent.click(screen.getByRole('button', {name: 'Set error'}));
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(input).toHaveAccessibleDescription('Invalid value');

      fireEvent.click(screen.getByRole('button', {name: 'Clear error'}));
      expect(input).not.toHaveAttribute('aria-invalid');
      expect(input).not.toHaveAttribute('aria-describedby');
    }
  );

  it.each(['text', 'email', 'password', 'textarea'] as const)(
    'submits the registered %s value',
    async (type) => {
      const onSubmit = vi.fn();
      render(<TestForm type={type} onSubmit={onSubmit} />);
      fireEvent.change(screen.getByLabelText('Field'), {
        target: {value: 'test@example.com'},
      });
      const submit = screen.getByRole('button', {name: 'Submit'});
      fireEvent.click(submit);
      expect(submit).toBeDisabled();
      await waitFor(() => expect(submit).toBeEnabled());
      expect(onSubmit).toHaveBeenCalledWith(
        {field: 'test@example.com'},
        expect.anything()
      );
    }
  );

  it('uses a non-submit button to toggle password visibility', () => {
    render(<TestForm type="password" />);
    const input = screen.getByLabelText('Field');
    const toggle = screen.getByRole('button', {name: 'Show password'});

    expect(toggle).toHaveAttribute('type', 'button');
    expect(input).toHaveAttribute('type', 'password');
    fireEvent.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    fireEvent.click(screen.getByRole('button', {name: 'Hide password'}));
    expect(input).toHaveAttribute('type', 'password');
  });
});
