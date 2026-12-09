export default function SubmitButton({label}: {label: string}) {
  return (
    <button
      type="submit"
      className="rounded-full bg-black px-4 py-2 font-bold text-white hover:bg-[#B197FC] motion-safe:transition-colors motion-safe:duration-500"
    >
      {label}
    </button>
  );
}
