interface LoadingIndicatorProps {
  label?: string;
  className?: string;
}

/**
 * Generic accessible loading spinner used while client-side event filters load.
 */
const LoadingIndicator = ({
  label = "Loading events…",
  className = "",
}: LoadingIndicatorProps) => (
  <div
    role="status"
    aria-live="polite"
    className={`flex items-center justify-center gap-2 py-4 text-sm text-gray-500 ${className}`}
  >
    <div
      aria-hidden="true"
      className="h-5 w-5 animate-spin rounded-full border-2 border-gray-300 border-t-pink"
    />
    <span className="sr-only">{label}</span>
  </div>
);

export default LoadingIndicator;
