export function FormAlert({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="border-danger/30 bg-danger-soft text-danger rounded-xl border px-3.5 py-2.5 text-sm font-medium"
    >
      {message}
    </p>
  );
}
