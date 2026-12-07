// Three-segment bar motif adapted from the AWM letterhead.
export function AwmBar({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`flex h-1 w-full overflow-hidden ${className}`}
    >
      <span className="h-full w-[45%] bg-[#E8505B]" />
      <span className="h-full w-[20%] bg-[#E9C6B9]" />
      <span className="h-full w-[35%] bg-[#4D6875]" />
    </div>
  );
}
