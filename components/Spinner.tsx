import React from 'react';

interface SpinnerProps {
    message: string;
}

const Spinner: React.FC<SpinnerProps> = ({ message }) => {
  return (
    <div className="flex flex-col items-center justify-center text-center p-8 mt-8 bg-white dark:bg-slate-700 rounded-lg shadow-md border border-slate-200 dark:border-slate-600">
      <div className="w-12 h-12 border-4 border-t-transparent border-indigo-500 rounded-full animate-spin"></div>
      <p className="mt-4 text-lg font-semibold text-slate-600 dark:text-slate-300">{message}</p>
    </div>
  );
};

export default Spinner;
