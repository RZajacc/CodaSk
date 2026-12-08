import {useState} from 'react';
import NewQuestionForm from '../../../../components/forms/NewQuestionForm';
import AssignTags from '../../../../components/questions/AssignTags';
import type {Tag, questionInput} from '../../../../types/askQuestionTypes';
import {validateInputs} from '../../../../utils/QuestionValidator';

function AskQuestion() {
  // TODO: Implement addQuestion mutation and handle its response/errors
  const postQuestion = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // TODO: Use validator for ZOD messages
    const errArr = validateInputs(questionInput);
  };

  return (
    <div className="h-full min-h-screen">
      <NewQuestionForm
        tagData={tagData ? tagData : undefined}
        questionInput={questionInput}
        setQuestionInput={setQuestionInput}
        setFilteredTags={setFilteredTags}
        postQuestion={postQuestion}
        errorArr={errorArr}
        postQCalled={postQCalled}
      />

      {/* <>
          <div className="container mx-auto mt-10 mb-6 w-8/12 text-center">
            <p className="text-3xl text-red-600">{'Error'}</p>
          </div>
        </> */}
    </div>
  );
}

export default AskQuestion;
