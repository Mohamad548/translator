import React from 'react';

interface ErrorMessageProps {
    message: string;
}

const ErrorMessage: React.FC<ErrorMessageProps> = ({ message }) => {
    return (
        <div className="mt-8 p-4 bg-red-100 dark:bg-red-900/50 border-l-4 border-red-500 text-red-700 dark:text-red-300 rounded-r-lg" role="alert">
            <div className="flex items-center">
                <i className="fas fa-exclamation-triangle text-xl mr-3"></i>
                <div>
                    <p className="font-bold">An Error Occurred</p>
                    <p>{message}</p>
                </div>
            </div>
        </div>
    );
};

export default ErrorMessage;
