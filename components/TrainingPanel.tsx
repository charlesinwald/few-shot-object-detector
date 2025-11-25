import React, { useState, useRef } from 'react';
import { TrainingExample } from '../types';
import { Plus, Trash2, Upload, Image as ImageIcon, Sparkles } from 'lucide-react';

interface TrainingPanelProps {
  examples: TrainingExample[];
  setExamples: React.Dispatch<React.SetStateAction<TrainingExample[]>>;
}

const TrainingPanel: React.FC<TrainingPanelProps> = ({ examples, setExamples }) => {
  const [newLabel, setNewLabel] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !newLabel.trim()) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      const newExample: TrainingExample = {
        id: crypto.randomUUID(),
        label: newLabel.trim(),
        base64,
        mimeType: file.type,
      };
      setExamples((prev) => [...prev, newExample]);
      setNewLabel(''); // Reset label input
      if (fileInputRef.current) fileInputRef.current.value = ''; // Reset file input
    };
    reader.readAsDataURL(file);
  };

  const removeExample = (id: string) => {
    setExamples((prev) => prev.filter((ex) => ex.id !== id));
  };

  const handleAddClick = () => {
    if (!newLabel.trim()) {
      alert("Please enter a label name first (e.g., 'Red Apple')");
      return;
    }
    fileInputRef.current?.click();
  };

  return (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 shadow-sm overflow-hidden">
      <div className="p-6 border-b border-slate-100">
        <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
          <Upload className="w-5 h-5 text-indigo-600" />
          Training Data
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Define custom objects to recognize, or leave empty for general detection.
        </p>
      </div>

      <div className="p-4 bg-slate-50 border-b border-slate-200">
        <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
          Add New Class
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Object Name (e.g. My Keys)"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
            onKeyDown={(e) => e.key === 'Enter' && handleAddClick()}
          />
          <button
            onClick={handleAddClick}
            disabled={!newLabel.trim()}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2 text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept="image/*"
          onChange={handleFileUpload}
        />
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {examples.length === 0 ? (
          <div className="text-center py-10">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-8 h-8 text-indigo-400" />
            </div>
            <p className="text-sm text-slate-600 font-medium">Ready for General Detection</p>
            <p className="text-xs text-slate-400 mt-2 px-4">
              The AI will detect common objects automatically. Upload examples here to teach it specific new items.
            </p>
          </div>
        ) : (
          examples.map((ex) => (
            <div
              key={ex.id}
              className="group relative flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-xl hover:border-indigo-200 hover:shadow-md transition-all"
            >
              <div className="w-16 h-16 shrink-0 bg-slate-100 rounded-lg overflow-hidden border border-slate-100">
                <img
                  src={ex.base64}
                  alt={ex.label}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-slate-800 truncate">{ex.label}</h3>
                <p className="text-xs text-slate-400">Training Image</p>
              </div>
              <button
                onClick={() => removeExample(ex.id)}
                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors opacity-0 group-hover:opacity-100"
                title="Remove Example"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
      
      {examples.length > 0 && (
        <div className="p-4 bg-slate-50 border-t border-slate-200 text-xs text-slate-500">
          {examples.length} custom example{examples.length !== 1 ? 's' : ''} loaded
        </div>
      )}
    </div>
  );
};

export default TrainingPanel;