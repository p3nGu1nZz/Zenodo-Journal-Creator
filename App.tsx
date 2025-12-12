import React, { useState } from 'react';
import { JournalConfig, FontStyle, GenerationStatus, ZenodoRecord } from './types';
import { GeneratorForm } from './components/GeneratorForm';
import { fetchCommunityRecords, fetchPdfArrayBuffer } from './services/zenodoService';
import { generateEditorial } from './services/geminiService';
import { createJournalPdf } from './services/pdfGenerator';
import { BookOpen, FileText, Download, Check } from './components/Icon';

const App: React.FC = () => {
  const [config, setConfig] = useState<JournalConfig>({
    communityId: 'fais',
    year: new Date().getFullYear(),
    journalTitle: 'Proceedings of FAIS 2025',
    fontStyle: FontStyle.PALATINO,
    includeAbstract: true,
  });

  const [status, setStatus] = useState<GenerationStatus>(GenerationStatus.IDLE);
  const [progressMsg, setProgressMsg] = useState("");
  const [finalPdfUrl, setFinalPdfUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setStatus(GenerationStatus.FETCHING_DATA);
    setFinalPdfUrl(null);
    setError(null);
    
    try {
      // 1. Fetch Metadata
      setProgressMsg("Fetching records from Zenodo API...");
      const records = await fetchCommunityRecords(config.communityId, config.year);
      
      if (records.length === 0) {
        throw new Error(`No records found for community '${config.communityId}' in ${config.year}.`);
      }
      setProgressMsg(`Found ${records.length} articles. Starting download...`);

      // 2. Fetch PDFs (Parallel-ish but limited to avoid browser flooding)
      // Note: In a browser, CORS might block fetching PDFs from certain domains. 
      // Zenodo generally allows it, but redirects can be tricky.
      let successCount = 0;
      for (let i = 0; i < records.length; i++) {
        const rec = records[i];
        if (rec.pdfUrl) {
            setProgressMsg(`Downloading PDF ${i+1}/${records.length}: ${rec.title.substring(0, 20)}...`);
            try {
                const buffer = await fetchPdfArrayBuffer(rec.pdfUrl);
                rec.pdfBuffer = buffer;
                successCount++;
            } catch (e) {
                console.warn(`Could not download PDF for ${rec.title}`, e);
                rec.error = "Download failed (CORS or Network)";
            }
        }
      }

      // 3. Generate Editorial
      setStatus(GenerationStatus.GENERATING_EDITORIAL);
      setProgressMsg("AI Editor is writing the Preface...");
      const editorial = await generateEditorial(config.journalTitle, records);

      // 4. Compile PDF
      setStatus(GenerationStatus.COMPILING_PDF);
      const pdfBytes = await createJournalPdf(config.journalTitle, records, editorial, (msg) => {
        setProgressMsg(msg);
      });

      // 5. Create Blob URL
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setFinalPdfUrl(url);
      setStatus(GenerationStatus.SUCCESS);

    } catch (e: any) {
      console.error(e);
      setError(e.message || "An unexpected error occurred.");
      setStatus(GenerationStatus.ERROR);
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case GenerationStatus.ERROR: return 'bg-red-50 border-red-200 text-red-700';
      case GenerationStatus.SUCCESS: return 'bg-green-50 border-green-200 text-green-700';
      default: return 'bg-white border-slate-200';
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-academic-600 p-2 rounded-lg">
              <BookOpen className="w-6 h-6 text-white" />
            </div>
            <h1 className="text-xl font-serif font-bold text-slate-800">Zenodo Journal Creator</h1>
          </div>
          <div className="text-xs font-mono bg-slate-100 px-2 py-1 rounded text-slate-500 hidden md:block">
            Browser Mode: TypeScript + PDF-Lib
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Input Form */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 text-sm text-blue-800 mb-4">
              <p className="font-medium mb-1">Direct Browser Generation</p>
              <p>
                This tool runs entirely in your browser using TypeScript. It fetches data from Zenodo, asks Gemini to write an editorial, and compiles a PDF volume instantly.
              </p>
            </div>
            <GeneratorForm 
              config={config} 
              setConfig={setConfig} 
              onSubmit={handleGenerate} 
              isLoading={status !== GenerationStatus.IDLE && status !== GenerationStatus.SUCCESS && status !== GenerationStatus.ERROR}
            />
          </div>

          {/* Right Column: Output */}
          <div className="lg:col-span-7">
            
            {status === GenerationStatus.IDLE && (
              <div className="h-full flex flex-col items-center justify-center text-center p-12 border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50 min-h-[400px]">
                <div className="bg-slate-100 p-4 rounded-full mb-4">
                  <FileText className="w-8 h-8 text-slate-400" />
                </div>
                <h3 className="text-lg font-medium text-slate-700 mb-2">Ready to Build Journal</h3>
                <p className="text-slate-500 max-w-xs mx-auto">
                  Click "Generate" to fetch papers, write the editorial, and build the PDF.
                </p>
              </div>
            )}

            {(status === GenerationStatus.FETCHING_DATA || status === GenerationStatus.GENERATING_EDITORIAL || status === GenerationStatus.COMPILING_PDF) && (
               <div className="h-full flex flex-col items-center justify-center text-center p-12 border border-slate-200 rounded-xl bg-white shadow-sm min-h-[400px]">
                 <div className="w-full max-w-md space-y-6">
                    <div className="animate-spin w-12 h-12 border-4 border-academic-200 border-t-academic-600 rounded-full mx-auto"></div>
                    <div>
                      <h3 className="text-lg font-semibold text-slate-800 mb-2">Building Proceedings Volume</h3>
                      <p className="text-slate-500 font-mono text-sm">{progressMsg}</p>
                    </div>
                    
                    {/* Progress Steps */}
                    <div className="flex justify-between items-center text-xs text-slate-400 pt-4 border-t border-slate-100">
                       <span className={status === GenerationStatus.FETCHING_DATA ? "text-academic-600 font-bold" : "text-slate-600"}>1. Zenodo Data</span>
                       <span className={status === GenerationStatus.GENERATING_EDITORIAL ? "text-academic-600 font-bold" : (status === GenerationStatus.COMPILING_PDF ? "text-slate-600" : "text-slate-300")}>2. AI Editorial</span>
                       <span className={status === GenerationStatus.COMPILING_PDF ? "text-academic-600 font-bold" : "text-slate-300"}>3. PDF Merge</span>
                    </div>
                 </div>
               </div>
            )}

            {status === GenerationStatus.ERROR && (
               <div className="h-full flex flex-col items-center justify-center text-center p-12 border border-red-200 rounded-xl bg-red-50 min-h-[400px]">
                 <div className="bg-red-100 p-3 rounded-full mb-4 text-red-600 font-bold">!</div>
                 <h3 className="text-lg font-semibold text-red-800 mb-2">Generation Failed</h3>
                 <p className="text-red-600 max-w-md">{error}</p>
                 <button onClick={() => setStatus(GenerationStatus.IDLE)} className="mt-6 text-sm text-red-700 underline hover:text-red-900">Try Again</button>
               </div>
            )}

            {status === GenerationStatus.SUCCESS && finalPdfUrl && (
              <div className="h-full flex flex-col items-center justify-center text-center p-12 border border-green-200 rounded-xl bg-green-50/50 min-h-[400px]">
                <div className="bg-green-100 p-4 rounded-full mb-6">
                  <Check className="w-10 h-10 text-green-600" />
                </div>
                <h3 className="text-2xl font-serif font-bold text-slate-800 mb-2">Journal Created!</h3>
                <p className="text-slate-600 mb-8 max-w-md">
                  Your proceedings volume has been compiled with an AI-generated editorial, Table of Contents, and merged articles.
                </p>
                
                <a
                  href={finalPdfUrl}
                  download={`Proceedings-${config.communityId}-${config.year}.pdf`}
                  className="flex items-center gap-3 px-8 py-4 bg-academic-600 text-white rounded-xl font-bold shadow-lg hover:bg-academic-700 hover:shadow-xl transition-all transform hover:-translate-y-1"
                >
                  <Download className="w-6 h-6" />
                  Download PDF Volume
                </a>
                
                <button 
                  onClick={() => setStatus(GenerationStatus.IDLE)}
                  className="mt-8 text-slate-500 hover:text-slate-700 text-sm font-medium"
                >
                  Start Over
                </button>
              </div>
            )}

          </div>
        </div>
      </main>
    </div>
  );
};

export default App;