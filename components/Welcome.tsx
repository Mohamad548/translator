import React from 'react';

const Welcome: React.FC = () => {
    return (
        <div className="text-center p-10 mt-8 bg-white dark:bg-slate-700 rounded-lg shadow-md border border-slate-200 dark:border-slate-600">
            <i className="fas fa-magic-wand-sparkles text-5xl text-indigo-400 mb-4"></i>
            <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-2">Ready to Transform Your Documents</h2>
            <p className="text-slate-500 dark:text-slate-400 max-w-prose mx-auto">
                Upload an image or a PDF, or paste an image directly onto the page to begin. The AI will create a digital, translatable, and printable version for you.
            </p>
        </div>
    );
};

export default Welcome;