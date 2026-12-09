import {Controller, type SubmitHandler, useFormContext} from 'react-hook-form';
import 'react-quill/dist/quill.snow.css'; // Import Quill styles
import type {AskQuestionInputType} from '../../schemas/QuestionSchemas';
import {quillFormats, quillModules} from '../../types/quillTypes';

import QuillEditor from 'react-quill';
import FormTextInput from '../Ui/Inputs/FormTextInput';

type Props = {
  postQuestion: SubmitHandler<AskQuestionInputType>;
};

function QuestionForm({postQuestion}: Props) {
  const {
    control,
    handleSubmit,
    register,
    formState: {errors},
  } = useFormContext<AskQuestionInputType>();

  const errorArr = [
    errors.author?.message,
    errors.title?.message,
    errors.problem_description?.message,
    errors.solution_tried?.message,
    errors.module?.message,
    errors.github_repo?.message,
    errors.tags?.message,
  ].filter((message): message is string => Boolean(message));

  return (
    <form
      onSubmit={handleSubmit(postQuestion)}
      className="mx-auto mt-10 grid justify-center gap-6 p-2 sm:p-5"
    >
      <h1 className="text-3xl text-[#6741D9]">Ask a question</h1>
      <h3 className="text-xl text-[#6741D9]">
        Short description on guidelines to ask a good question
      </h3>

      {/* Question Title */}
      <FormTextInput
        label="title"
        htmlFor="title"
        type="text"
        placeholder="*What is your question"
        required
      />
      {/* <input
        type="text"
        {...register('title')}
        placeholder="*What is your question"
        className={errors.title ? 'title_err' : 'title_base'}
        // className={
        //   postQCalled
        //     ? questionInput.title == ''
        //       ? 'title_err'
        //       : 'title_ok'
        //     : 'title_base'
        // }
      /> */}

      {/* Problem description */}
      <div
        className={errors.problem_description ? 'quill_err' : 'quill_base'}
        // className={
        //   postQCalled
        //     ? questionInput.problem_description === '' ||
        //       questionInput.problem_description === '<p><br></p>'
        //       ? 'quill_err'
        //       : 'quill_ok'
        //     : 'quill_base'
        // }
      >
        <Controller
          name="problem_description"
          control={control}
          render={({field: {value, onChange, onBlur}}) => (
            <QuillEditor
              value={value}
              onChange={onChange}
              onBlur={onBlur}
              placeholder="*Describe your problem in details..."
              modules={quillModules}
              formats={quillFormats}
            />
          )}
        />
      </div>

      {/* Solutions tried */}
      <div
        className={errors.solution_tried ? 'quill_err' : 'quill_base'}
        // className={
        //   postQCalled
        //     ? questionInput.solution_tried === '' ||
        //       questionInput.solution_tried === '<p><br></p>'
        //       ? 'quill_err'
        //       : 'quill_ok'
        //     : 'quill_base'
        // }
      >
        <Controller
          name="solution_tried"
          control={control}
          render={({field: {value, onChange, onBlur}}) => (
            <QuillEditor
              value={value}
              onChange={onChange}
              onBlur={onBlur}
              placeholder="*What solution(s) did you try?"
              modules={quillModules}
              formats={quillFormats}
            />
          )}
        />
      </div>

      {/* Course type and module */}
      <div className="grid grid-cols-2 gap-4">
        <select
          name="course_type"
          id="course_type"
          className={'coursetype_base'}
          // className={
          //   postQCalled
          //     ? questionInput.course_type == 'none'
          //       ? 'coursetype_err'
          //       : 'coursetype_ok'
          //     : 'coursetype_base'
          // }
        >
          <option value="none">*Course type</option>
          <option value="Web Development">Web Development</option>
          <option value="Data Analytics">Data Science</option>
        </select>
        <select
          {...register('module')}
          id="module"
          className="shadow-custom rounded-lg bg-[#EDE9E6] p-1 text-[#6741D9]"
        >
          <option value="none">Select Module</option>
          <option value="MODULE 1">Module 1</option>
          <option value="MODULE 2">Module 2</option>
          <option value="MODULE 3">Module 3</option>
        </select>
      </div>

      {/* GitHub Repo */}
      <input
        type="text"
        placeholder="Link your github repo"
        className="shadow-custom ml-1 block rounded-lg bg-[#EDE9E6] p-1 text-[#6741D9]"
        {...register('github_repo')}
      />
      {/* Validation errors */}
      {errorArr &&
        errorArr.map((err, idx) => {
          return (
            <p className="p-1 font-medium text-red-500" key={idx}>
              {err}
            </p>
          );
        })}
      <h3 className="text-xl text-[#6741D9]">* - Required fields</h3>

      {/* Submit and Cancel button */}
      <div className="flex justify-end">
        <button
          type="button"
          className="mx-1 my-1 rounded-xl bg-black px-3 py-[0.10rem] text-white"
        >
          cancel
        </button>
        <input
          type="submit"
          value={'Submit'}
          className="mx-1 my-1 cursor-pointer rounded-xl bg-black px-3 py-[0.10rem] text-white"
        />
      </div>
    </form>
  );
}

export default QuestionForm;
