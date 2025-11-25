import React, { useRef, useState, useEffect, useCallback } from 'react';
import { DetectedObject, TrainingExample, AppState } from '../types';
import { ScanSearch, UploadCloud, Loader2, AlertCircle, Camera, Image as ImageIcon, StopCircle, PlayCircle } from 'lucide-react';
import { detectCustomObjects } from '../services/geminiService';

interface DetectionPanelProps {
  examples: TrainingExample[];
}

type DetectionMode = 'image' | 'video';

const DetectionPanel: React.FC<DetectionPanelProps> = ({ examples }) => {
  const [mode, setMode] = useState<DetectionMode>('image');
  const [targetImage, setTargetImage] = useState<string | null>(null);
  const [targetMimeType, setTargetMimeType] = useState<string>('');
  const [results, setResults] = useState<DetectedObject[]>([]);
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [errorMsg, setErrorMsg] = useState<string>('');
  
  // Video specific state
  const [isStreaming, setIsStreaming] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const shouldLoopRef = useRef(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setTargetImage(reader.result as string);
      setTargetMimeType(file.type);
      setResults([]);
      setAppState(AppState.IDLE);
      setErrorMsg('');
    };
    reader.readAsDataURL(file);
  };

  // Cleanup stream on unmount
  useEffect(() => {
    return () => {
      stopWebcam();
    };
  }, []);

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setIsStreaming(true);
        setErrorMsg('');
      }
    } catch (err) {
      console.error(err);
      setErrorMsg("Could not access camera. Please check permissions.");
    }
  };

  const stopWebcam = () => {
    shouldLoopRef.current = false;
    setAppState(AppState.IDLE);
    
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
  };

  const captureFrame = (): string | null => {
    if (!videoRef.current || !canvasRef.current) return null;
    
    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    // Match canvas size to video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  };

  const runVideoLoop = async () => {
    if (!shouldLoopRef.current) return;
    
    const frameBase64 = captureFrame();
    if (frameBase64) {
      try {
        const detected = await detectCustomObjects(examples, frameBase64, 'image/jpeg');
        setResults(detected);
      } catch (err) {
        console.error("Frame detection error", err);
        // Don't stop loop on transient error, just log
      }
    }
    
    // Continue loop if still active
    if (shouldLoopRef.current) {
       // Add a small delay to avoid hitting rate limits too hard
       setTimeout(() => {
         requestAnimationFrame(runVideoLoop);
       }, 200); 
    } else {
      setAppState(AppState.IDLE);
    }
  };

  const toggleVideoDetection = () => {
    if (appState === AppState.DETECTING) {
      // Stop
      shouldLoopRef.current = false;
      setAppState(AppState.IDLE);
    } else {
      // Start
      shouldLoopRef.current = true;
      setAppState(AppState.DETECTING);
      runVideoLoop();
    }
  };

  const runDetection = async () => {
    if (!targetImage) return;

    setAppState(AppState.DETECTING);
    setErrorMsg('');
    setResults([]);
    
    try {
      const detected = await detectCustomObjects(examples, targetImage, targetMimeType);
      setResults(detected);
      setAppState(AppState.SUCCESS);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Failed to detect objects. Please try again.");
      setAppState(AppState.ERROR);
    }
  };

  // Switch modes handler
  const switchMode = (newMode: DetectionMode) => {
    setMode(newMode);
    setResults([]);
    setErrorMsg('');
    setAppState(AppState.IDLE);
    
    if (newMode === 'video') {
      startWebcam();
    } else {
      stopWebcam();
    }
  };

  // Render bounding box
  const renderBox = (obj: DetectedObject, index: number) => {
    // Gemini 2.5 returns 0-1000 normalized coordinates
    const { ymin, xmin, ymax, xmax } = obj.box_2d;
    
    // Convert to percentage for CSS
    const top = (ymin / 1000) * 100;
    const left = (xmin / 1000) * 100;
    const height = ((ymax - ymin) / 1000) * 100;
    const width = ((xmax - xmin) / 1000) * 100;

    // Cycle colors
    const colors = [
      'border-red-500 bg-red-500/20 text-red-100',
      'border-green-500 bg-green-500/20 text-green-100',
      'border-blue-500 bg-blue-500/20 text-blue-100',
      'border-yellow-500 bg-yellow-500/20 text-yellow-100',
      'border-purple-500 bg-purple-500/20 text-purple-100',
    ];
    const colorClass = colors[index % colors.length];
    const borderColor = colorClass.split(' ')[0];
    const bgColor = colorClass.split(' ')[1];

    return (
      <div
        key={`${obj.label}-${index}`}
        className={`absolute border-2 ${borderColor} ${bgColor} transition-all duration-300 ease-in-out`}
        style={{
          top: `${top}%`,
          left: `${left}%`,
          width: `${width}%`,
          height: `${height}%`,
        }}
      >
        <span className="absolute -top-7 left-0 px-2 py-1 text-xs font-bold bg-black/70 text-white rounded whitespace-nowrap shadow-sm z-10 pointer-events-none">
          {obj.label}
          {obj.confidence ? ` (${Math.round(obj.confidence * 100)}%)` : ''}
        </span>
      </div>
    );
  };

  const hasTrainingData = examples.length > 0;

  return (
    <div className="flex flex-col h-full bg-slate-100 relative">
      {/* Header Area */}
      <div className="bg-white p-4 shadow-sm border-b border-slate-200 flex flex-col sm:flex-row justify-between items-center z-20 gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <ScanSearch className="w-6 h-6 text-indigo-600" />
            Detection Area
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 flex items-center gap-2">
            {hasTrainingData ? (
              <span className="text-indigo-600 font-medium bg-indigo-50 px-2 py-0.5 rounded-full">Custom Detection Active</span>
            ) : (
              <span className="text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">General Detection Mode</span>
            )}
          </p>
        </div>
        
        <div className="flex bg-slate-100 p-1 rounded-lg">
          <button
            onClick={() => switchMode('image')}
            className={`px-3 py-1.5 rounded-md text-sm font-medium flex items-center gap-2 transition-all ${mode === 'image' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <ImageIcon className="w-4 h-4" />
            Image
          </button>
          <button
            onClick={() => switchMode('video')}
            className={`px-3 py-1.5 rounded-md text-sm font-medium flex items-center gap-2 transition-all ${mode === 'video' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <Camera className="w-4 h-4" />
            Webcam
          </button>
        </div>

        <div className="flex gap-3">
          {mode === 'image' && (
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 font-medium text-sm flex items-center gap-2 transition-colors shadow-sm"
            >
              <UploadCloud className="w-4 h-4" />
              Upload
            </button>
          )}
          
          {mode === 'image' ? (
             <button
             onClick={runDetection}
             disabled={!targetImage || appState === AppState.DETECTING}
             className={`px-6 py-2 rounded-lg text-white font-medium text-sm flex items-center gap-2 transition-all shadow-md
               ${!targetImage || appState === AppState.DETECTING
                 ? 'bg-slate-400 cursor-not-allowed'
                 : 'bg-indigo-600 hover:bg-indigo-700 active:scale-95'
               }
             `}
           >
             {appState === AppState.DETECTING ? (
               <>
                 <Loader2 className="w-4 h-4 animate-spin" />
                 Detecting...
               </>
             ) : (
               <>
                 <ScanSearch className="w-4 h-4" />
                 {hasTrainingData ? 'Detect Custom' : 'Detect All'}
               </>
             )}
           </button>
          ) : (
            <button
             onClick={toggleVideoDetection}
             disabled={!isStreaming}
             className={`px-6 py-2 rounded-lg text-white font-medium text-sm flex items-center gap-2 transition-all shadow-md
               ${!isStreaming
                 ? 'bg-slate-400 cursor-not-allowed'
                 : appState === AppState.DETECTING
                    ? 'bg-red-500 hover:bg-red-600'
                    : 'bg-indigo-600 hover:bg-indigo-700'
               }
             `}
           >
             {appState === AppState.DETECTING ? (
               <>
                 <StopCircle className="w-4 h-4" />
                 Stop
               </>
             ) : (
               <>
                 <PlayCircle className="w-4 h-4" />
                 Start Live
               </>
             )}
           </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden relative flex items-center justify-center p-4 bg-slate-200/50">
        
        {/* Image Mode View */}
        {mode === 'image' && (
          !targetImage ? (
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 rounded-2xl p-12 flex flex-col items-center justify-center text-slate-400 hover:border-indigo-400 hover:text-indigo-500 hover:bg-slate-50 transition-all cursor-pointer w-full max-w-lg h-64 bg-white/50"
            >
              <UploadCloud className="w-12 h-12 mb-4" />
              <p className="font-semibold">Click to upload a target image</p>
              <p className="text-sm mt-2">or drag and drop here</p>
            </div>
          ) : (
            <div className="relative w-full h-full flex items-center justify-center">
              <div className="relative inline-block shadow-2xl rounded-lg overflow-hidden bg-black max-w-full max-h-full">
                <img
                  src={targetImage}
                  alt="Target"
                  className="max-w-full max-h-[calc(100vh-140px)] block object-contain"
                />
                {/* Overlay Bounding Boxes */}
                {results.map((obj, idx) => renderBox(obj, idx))}
              </div>
            </div>
          )
        )}

        {/* Video Mode View */}
        {mode === 'video' && (
          <div className="relative w-full h-full flex items-center justify-center">
             <div className="relative rounded-xl overflow-hidden shadow-xl bg-black aspect-[4/3] h-full max-h-[calc(100vh-140px)]">
                <video 
                  ref={videoRef}
                  autoPlay 
                  playsInline 
                  muted
                  className="w-full h-full object-cover"
                />
                <canvas ref={canvasRef} className="hidden" />
                
                {!isStreaming && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-900 text-white">
                    <div className="text-center">
                      <Camera className="w-12 h-12 mx-auto mb-2 opacity-50" />
                      <p>Starting Camera...</p>
                    </div>
                  </div>
                )}

                {/* Overlay for Video */}
                {isStreaming && (
                   <div className="absolute inset-0 pointer-events-none">
                     {results.map((obj, idx) => renderBox(obj, idx))}
                   </div>
                )}
             </div>
          </div>
        )}
        
        {/* Error Message */}
        {errorMsg && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-red-100 border border-red-200 text-red-700 px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 z-50">
            <AlertCircle className="w-5 h-5" />
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg('')} className="ml-2 hover:bg-red-200 rounded p-1"><span className="sr-only">Dismiss</span>✕</button>
          </div>
        )}

        {/* Results Summary Toast */}
        {appState === AppState.SUCCESS && mode === 'image' && (
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-sm border border-slate-200 text-slate-800 px-6 py-3 rounded-full shadow-xl z-40 animate-in fade-in slide-in-from-bottom-4">
            <p className="font-medium flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500"></span>
              Found {results.length} object{results.length !== 1 ? 's' : ''}
            </p>
          </div>
        )}
      </div>

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/*"
        onChange={handleImageUpload}
      />
    </div>
  );
};

export default DetectionPanel;