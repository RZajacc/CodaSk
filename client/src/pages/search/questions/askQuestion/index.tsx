import {zodResolver} from '@hookform/resolvers/zod';
import {FormProvider, type SubmitHandler, useForm} from 'react-hook-form';
import QuestionForm from '../../../../components/forms/QuestionForm';
import {useAuth} from '../../../../context/AuthContext';
import {
  askQuestionSchema,
  type AskQuestionInputType,
} from '../../../../schemas/QuestionSchemas';

function AskQuestion() {
  // Get the authenticated user from the context
  const {user} = useAuth();

  // If no user is authenticated, return null to prevent rendering the form
  if (!user) return null;

  // Initialize the form methods with react-hook-form and zod resolver
  const methods = useForm<AskQuestionInputType>({
    resolver: zodResolver(askQuestionSchema),
    defaultValues: {
      author: user._id,
    },
  });

  const postQuestion: SubmitHandler<AskQuestionInputType> = (data) => {
    console.log('Form data:', data);
    // TODO: Implement addQuestion mutation and handle its response/errors
  };

  const errors = methods.formState.errors;

  console.log('Form errors:', errors);
  return (
    <div className="h-full min-h-screen">
      <FormProvider {...methods}>
        <QuestionForm postQuestion={postQuestion} />
      </FormProvider>

      {/* <>
          <div className="container mx-auto mt-10 mb-6 w-8/12 text-center">
            <p className="text-3xl text-red-600">{'Error'}</p>
          </div>
        </> */}
    </div>
  );
}

export default AskQuestion;
