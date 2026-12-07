// Three-segment accent bar harmonized with the warm amber-espresso editorial palette.
export function AwmBar({ className = '' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`flex h-1 w-full overflow-hidden ${className}`}
    >
      <span className="h-full w-[45%] bg-[#E28B3A]" />
      <span className="h-full w-[20%] bg-[#C8B9A6]" />
      <span className="h-full w-[35%] bg-[#3B2A20]" />
    </div>
  );
}
