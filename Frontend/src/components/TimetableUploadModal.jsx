import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, X, Download, AlertCircle, CheckCircle, FileText, Users } from 'lucide-react';
import { parseTimetableFile, downloadSampleCSV } from '@/utils/timetableParser';
import { toast } from 'sonner';

const TimetableUploadModal = ({ onClose, faculty, onUpdateFaculty }) => {
  const [uploadState, setUploadState] = useState('idle'); // idle, uploading, success, error
  const [uploadProgress, setUploadProgress] = useState(0);
  const [parsedData, setParsedData] = useState(null);
  const [errors, setErrors] = useState([]);
  const [matchedFaculty, setMatchedFaculty] = useState([]);
  const [unmatchedFaculty, setUnmatchedFaculty] = useState([]);
  const fileInputRef = useRef(null);

  const handleFileSelect = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setUploadState('uploading');
    setUploadProgress(0);
    setErrors([]);

    try {
      // Simulate progress
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 100);

      const data = await parseTimetableFile(file);
      clearInterval(progressInterval);
      setUploadProgress(100);

      // Map faculty names to existing faculty
      const facultyNameMap = {};
      faculty.forEach(f => {
        facultyNameMap[f.name.toLowerCase()] = f;
      });

      const matched = [];
      const unmatched = [];

      Object.keys(data).forEach(facultyName => {
        const normalized = facultyName.toLowerCase();
        if (facultyNameMap[normalized]) {
          matched.push({
            faculty: facultyNameMap[normalized],
            schedule: data[facultyName],
            originalName: facultyName
          });
        } else {
          unmatched.push({
            name: facultyName,
            schedule: data[facultyName]
          });
        }
      });

      setParsedData(data);
      setMatchedFaculty(matched);
      setUnmatchedFaculty(unmatched);
      setUploadState('success');

    } catch (error) {
      setErrors([error.message]);
      setUploadState('error');
    }
  };

  const handleUpload = () => {
    if (uploadState === 'success' && matchedFaculty.length > 0) {
      // Update faculty schedules
      const updatedFaculty = faculty.map(f => {
        const match = matchedFaculty.find(m => m.faculty.id === f.id);
        if (match) {
          // Convert schedule format to match frontend structure
          const newSchedule = match.schedule.map((slot, index) => ({
            id: `upload_${Date.now()}_${index}`,
            time: `${slot.startTime} - ${slot.endTime}`,
            location: slot.location,
            activity: slot.activity
          }));
          
          return { ...f, schedule: newSchedule };
        }
        return f;
      });

      onUpdateFaculty(updatedFaculty);
      
      const successMessage = matchedFaculty.length === 1 
        ? `Schedule updated for ${matchedFaculty[0].faculty.name}`
        : `Schedules updated for ${matchedFaculty.length} faculty members`;
      
      toast.success(successMessage);
      
      if (unmatchedFaculty.length > 0) {
        toast.warning(`${unmatchedFaculty.length} faculty members not found in system`);
      }
      
      onClose();
    }
  };

  const resetUpload = () => {
    setUploadState('idle');
    setUploadProgress(0);
    setParsedData(null);
    setErrors([]);
    setMatchedFaculty([]);
    setUnmatchedFaculty([]);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const renderContent = () => {
    switch (uploadState) {
      case 'idle':
        return (
          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center" 
                 style={{ background: 'rgba(255,255,255,0.05)', border: '2px dashed rgba(255,255,255,0.15)' }}>
              <Upload className="w-7 h-7" style={{ color: 'var(--text-muted)' }} />
            </div>
            <p className="text-sm mb-1" style={{ color: 'var(--text-secondary)' }}>
              Drag & drop or click to upload
            </p>
            <p className="text-xs mb-5" style={{ color: 'var(--text-muted)' }}>
              Supports CSV, XLSX files
            </p>
            <div className="flex gap-2 justify-center">
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="btn-primary px-6 py-2.5 text-sm flex items-center gap-2"
              >
                <FileText className="w-4 h-4" /> Choose File
              </button>
              <button 
                onClick={downloadSampleCSV}
                className="px-6 py-2.5 text-sm rounded-xl hover:bg-white/10 transition-colors flex items-center gap-2"
                style={{ color: 'var(--text-secondary)', border: '1px solid rgba(255,255,255,0.1)' }}
              >
                <Download className="w-4 h-4" /> Download Template
              </button>
            </div>
          </div>
        );

      case 'uploading':
        return (
          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center" 
                 style={{ background: 'rgba(255,255,255,0.05)' }}>
              <Upload className="w-7 h-7 animate-pulse" style={{ color: 'var(--text-muted)' }} />
            </div>
            <p className="text-sm mb-3" style={{ color: 'var(--text-secondary)' }}>
              Processing timetable...
            </p>
            <div className="w-full max-w-xs mx-auto">
              <div className="h-2 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.1)' }}>
                <div 
                  className="h-full transition-all duration-300"
                  style={{ 
                    width: `${uploadProgress}%`,
                    background: 'var(--gradient-primary)'
                  }}
                />
              </div>
              <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
                {uploadProgress}% complete
              </p>
            </div>
          </div>
        );

      case 'success':
        return (
          <div className="py-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-full flex items-center justify-center" 
                   style={{ background: 'rgba(34,197,94,0.15)' }}>
                <CheckCircle className="w-5 h-5" style={{ color: '#22c55e' }} />
              </div>
              <div>
                <p className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                  File processed successfully!
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {Object.keys(parsedData).length} faculty schedules found
                </p>
              </div>
            </div>

            {matchedFaculty.length > 0 && (
              <div className="mb-4">
                <div className="flex items-center gap-2 mb-3">
                  <Users className="w-4 h-4" style={{ color: 'var(--text-secondary)' }} />
                  <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                    Matched Faculty ({matchedFaculty.length})
                  </p>
                </div>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {matchedFaculty.map((match, index) => (
                    <div key={index} className="flex items-center justify-between p-2 rounded-lg" 
                         style={{ background: 'rgba(255,255,255,0.03)' }}>
                      <span className="text-xs" style={{ color: 'var(--text-primary)' }}>
                        {match.faculty.name}
                      </span>
                      <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        {match.schedule.length} slots
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {unmatchedFaculty.length > 0 && (
              <div className="mb-4">
                <div className="flex items-center gap-2 mb-3">
                  <AlertCircle className="w-4 h-4" style={{ color: '#f59e0b' }} />
                  <p className="text-sm font-medium" style={{ color: '#f59e0b' }}>
                    Unmatched Faculty ({unmatchedFaculty.length})
                  </p>
                </div>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {unmatchedFaculty.map((unmatched, index) => (
                    <div key={index} className="flex items-center justify-between p-2 rounded-lg" 
                         style={{ background: 'rgba(245,158,11,0.1)' }}>
                      <span className="text-xs" style={{ color: '#f59e0b' }}>
                        {unmatched.name}
                      </span>
                      <span className="text-xs" style={{ color: 'rgba(245,158,11,0.7)' }}>
                        {unmatched.schedule.length} slots
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>
                  These faculty members are not in the system and will be skipped.
                </p>
              </div>
            )}

            <div className="flex gap-2">
              <button 
                onClick={handleUpload}
                className="btn-primary flex-1 py-2.5 text-sm flex items-center justify-center gap-2"
              >
                <CheckCircle className="w-4 h-4" /> Update Schedules
              </button>
              <button 
                onClick={resetUpload}
                className="flex-1 py-2.5 text-sm rounded-xl hover:bg-white/10 transition-colors"
                style={{ color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.1)' }}
              >
                Upload Another
              </button>
            </div>
          </div>
        );

      case 'error':
        return (
          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center" 
                 style={{ background: 'rgba(239,68,68,0.15)' }}>
              <AlertCircle className="w-7 h-7" style={{ color: '#ef4444' }} />
            </div>
            <p className="text-sm font-medium mb-3" style={{ color: 'var(--text-primary)' }}>
              Upload failed
            </p>
            <div className="max-w-xs mx-auto">
              <p className="text-xs mb-4 text-left" style={{ color: 'var(--text-muted)' }}>
                {errors[0]}
              </p>
            </div>
            <div className="flex gap-2">
              <button 
                onClick={resetUpload}
                className="btn-primary flex-1 py-2.5 text-sm"
              >
                Try Again
              </button>
              <button 
                onClick={onClose}
                className="flex-1 py-2.5 text-sm rounded-xl hover:bg-white/10 transition-colors"
                style={{ color: 'var(--text-muted)', border: '1px solid rgba(255,255,255,0.1)' }}
              >
                Cancel
              </button>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }} 
      animate={{ opacity: 1 }} 
      exit={{ opacity: 0 }} 
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <motion.div 
        initial={{ scale: 0.95 }} 
        animate={{ scale: 1 }} 
        exit={{ scale: 0.95 }} 
        className="relative glass-card p-6 w-full max-w-lg max-h-[80vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            Upload Timetable
          </h2>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-lg">
            <X className="w-5 h-5" style={{ color: 'var(--text-muted)' }} />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls"
          onChange={handleFileSelect}
          className="hidden"
        />

        {renderContent()}
      </motion.div>
    </motion.div>
  );
};

export default TimetableUploadModal;
