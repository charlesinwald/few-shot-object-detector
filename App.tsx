import React, { useState } from 'react';
import TrainingPanel from './components/TrainingPanel';
import DetectionPanel from './components/DetectionPanel';
import { TrainingExample } from './types';
import { Layers } from 'lucide-react';

const App: React.FC = () => {
  const [examples, setExamples] = useState<TrainingExample[]>([]);
  const [mobileTab, setMobileTab] = useState<'train' | 'detect'>('train');

  return (
    <div className="flex flex-col md:flex-row h-screen w-screen overflow-hidden bg-slate-100">
      
      {/* Sidebar / Left Panel (Training) */}
      <div className={`
        ${mobileTab === 'train' ? 'flex' : 'hidden'} 
        md:flex md:w-80 lg:w-96 h-full flex-col z-10
      `}>
        <TrainingPanel examples={examples} setExamples={setExamples} />
      </div>

      {/* Main Content / Right Panel (Detection) */}
      <div className={`
        ${mobileTab === 'detect' ? 'flex' : 'hidden'} 
        md:flex flex-1 h-full flex-col
      `}>
        <DetectionPanel examples={examples} />
      </div>

      {/* Mobile Bottom Navigation */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex justify-around p-3 z-50 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
        <button
          onClick={() => setMobileTab('train')}
          className={`flex flex-col items-center gap-1 text-xs font-medium ${mobileTab === 'train' ? 'text-indigo-600' : 'text-slate-400'}`}
        >
          <Layers className="w-5 h-5" />
          Training
        </button>
        <button
          onClick={() => setMobileTab('detect')}
          className={`flex flex-col items-center gap-1 text-xs font-medium ${mobileTab === 'detect' ? 'text-indigo-600' : 'text-slate-400'}`}
        >
          <div className="relative">
            <span className="w-5 h-5 flex items-center justify-center border-2 border-current rounded">
              <span className="w-1.5 h-1.5 bg-current rounded-full"></span>
            </span>
            {examples.length > 0 && (
               <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"></span>
            )}
          </div>
          Detect
        </button>
      </div>

    </div>
  );
};

export default App;