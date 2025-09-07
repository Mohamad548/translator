import React from 'react';

interface HeaderProps {
    onPrint: () => void;
    isPrintEnabled: boolean;
    isAppendMode: boolean;
    onToggleAppendMode: () => void;
    isAppendToggleEnabled: boolean;
}

const Header: React.FC<HeaderProps> = ({ onPrint, isPrintEnabled, isAppendMode, onToggleAppendMode, isAppendToggleEnabled }) => {
    return (
        <header className="print:hidden p-4 bg-white dark:bg-slate-700/50 backdrop-blur-sm rounded-xl shadow-lg border border-slate-200 dark:border-slate-600 flex flex-col sm:flex-row justify-between items-center sticky top-4 z-10">
            <div className="flex items-center mb-4 sm:mb-0">
                <i className="fas fa-file-invoice text-3xl text-indigo-500 mr-3"></i>
                <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">DocuMorph AI</h1>
            </div>
            <div className="flex items-center space-x-2">
                 <div className="flex items-center space-x-2 pr-2 border-r border-slate-300 dark:border-slate-500">
                    <label htmlFor="append-toggle" className="text-sm font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">Append Mode</label>
                    <button
                        id="append-toggle"
                        role="switch"
                        aria-checked={isAppendMode}
                        onClick={onToggleAppendMode}
                        className={`${
                            isAppendMode ? 'bg-indigo-600' : 'bg-gray-300 dark:bg-gray-600'
                        } relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed`}
                        disabled={!isAppendToggleEnabled}
                    >
                        <span
                            className={`${
                                isAppendMode ? 'translate-x-6' : 'translate-x-1'
                            } inline-block h-4 w-4 transform rounded-full bg-white transition-transform`}
                        />
                    </button>
                </div>
                <button
                    onClick={onPrint}
                    disabled={!isPrintEnabled}
                    className="flex items-center px-4 py-2 bg-blue-500 text-white font-semibold rounded-lg shadow-md hover:bg-blue-600 disabled:bg-gray-400 dark:disabled:bg-gray-600 disabled:cursor-not-allowed transition-colors duration-300"
                >
                    <i className="fas fa-print mr-2"></i>
                    Print
                </button>
            </div>
        </header>
    );
}

export default Header;