'use client';

export default function Select({
  label,
  error,
  options = [],
  placeholder = 'Select an option',
  className = '',
  ...props
}) {
  return (
    <div className={className}>
      {label && (
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          {label}
        </label>
      )}
      <select
        className={`
          w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-gray-900
          focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent
          dark:bg-gray-800 dark:text-white dark:focus:ring-indigo-400
          ${error
            ? 'border-red-300 dark:border-red-600 focus:ring-red-500'
            : 'border-gray-300 dark:border-gray-600'
          }
        `}
        {...props}
      >
        <option value="">{placeholder}</option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && <p className="mt-1.5 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
