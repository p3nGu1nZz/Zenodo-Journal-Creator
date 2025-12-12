import React from 'react';
import { JournalConfig, FontStyle } from '../types';

interface GeneratorFormProps {
  config: JournalConfig;
  setConfig: (config: JournalConfig) => void;
  onSubmit: () => void;
  isLoading: boolean;
}

export const GeneratorForm: React.FC<GeneratorFormProps> = ({ config, setConfig, onSubmit, isLoading }) => {
  
  const handleChange = <K extends keyof JournalConfig>(key: K, value: JournalConfig[K]) => {
    setConfig({ ...config, [key]: value });
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6 md:p-8">
      <h2 className="text-xl font-serif font-semibold text-slate-800 mb-6">Configuration</h2>
      
      <div className="space-y-6">
        {/* Community ID */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Zenodo Community ID
          </label>
          <div className="relative">
            <input
              type="text"
              value={config.communityId}
              onChange={(e) => handleChange('communityId', e.target.value)}
              placeholder="e.g., fais"
              className="w-full px-4 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-academic-500 focus:border-academic-500 transition-all text-slate-800 placeholder-slate-400"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              The identifier found in the community URL: zenodo.org/communities/<strong>id</strong>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Year */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Publication Year
            </label>
            <input
              type="number"
              value={config.year}
              onChange={(e) => handleChange('year', parseInt(e.target.value) || 2025)}
              className="w-full px-4 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-academic-500 focus:border-academic-500 transition-all text-slate-800"
            />
          </div>

          {/* Font Style */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              LaTeX Font Style
            </label>
            <select
              value={config.fontStyle}
              onChange={(e) => handleChange('fontStyle', e.target.value as FontStyle)}
              className="w-full px-4 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-academic-500 focus:border-academic-500 transition-all text-slate-800"
            >
              {Object.values(FontStyle).map((font) => (
                <option key={font} value={font}>{font}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Journal Title */}
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Journal Title
          </label>
          <input
            type="text"
            value={config.journalTitle}
            onChange={(e) => handleChange('journalTitle', e.target.value)}
            placeholder="e.g., FAIS Journal 2025"
            className="w-full px-4 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-academic-500 focus:border-academic-500 transition-all text-slate-800 font-serif"
          />
        </div>

        {/* Checkboxes */}
        <div className="flex items-center">
          <input
            id="include-abstract"
            type="checkbox"
            checked={config.includeAbstract}
            onChange={(e) => handleChange('includeAbstract', e.target.checked)}
            className="h-4 w-4 text-academic-600 focus:ring-academic-500 border-gray-300 rounded"
          />
          <label htmlFor="include-abstract" className="ml-2 block text-sm text-slate-700">
            Try to include abstract in generated LaTeX
          </label>
        </div>

        {/* Submit Button */}
        <div className="pt-2">
          <button
            onClick={onSubmit}
            disabled={isLoading || !config.communityId}
            className={`w-full flex items-center justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-base font-medium text-white transition-all
              ${isLoading || !config.communityId 
                ? 'bg-slate-400 cursor-not-allowed' 
                : 'bg-academic-600 hover:bg-academic-800 hover:shadow-md'
              }`}
          >
            {isLoading ? (
              <>
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Generating Script...
              </>
            ) : (
              'Generate Python Script'
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
