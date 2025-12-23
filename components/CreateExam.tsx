
import React, { useState, useRef } from 'react';
import { Button } from './Button';
import { parseExamFromText } from '../services/geminiService';
import { Question, Exam, ExamStatus, QuestionType } from '../types';
import { Wand2, Plus, Trash2, CheckCircle2, Save, ArrowLeft, UploadCloud, FileText, X, AlertTriangle, AlertCircle, MessageSquare, Clock, Key, Calendar, Check, X as XIcon, Loader2, Image as ImageIcon } from 'lucide-react';
import mammoth from 'mammoth';

interface CreateExamProps {
  onSave: (exam: Exam) => void;
  onCancel: () => void;
}

const generateAccessKey = () => {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
};

export const CreateExam: React.FC<CreateExamProps> = ({ onSave, onCancel }) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [title, setTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [uploadedFile, setUploadedFile] = useState<{ name: string; data: string; mimeType: string } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [duration, setDuration] = useState<number>(45);
  const [accessKey, setAccessKey] = useState(generateAccessKey());
  const [expiryDate, setExpiryDate] = useState<string>('');
  const [error, setError] = useState('');
  const [showConfirmExit, setShowConfirmExit] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const questionImageRef = useRef<HTMLInputElement>(null);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState<number | null>(null);

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setError('');
    const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'];
    
    if (!allowedTypes.includes(file.type) && !file.name.endsWith('.docx')) {
      setError("Định dạng file không được hỗ trợ. Hãy dùng PDF, Word hoặc Ảnh.");
      return;
    }

    if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || file.name.endsWith('.docx')) {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const arrayBuffer = e.target?.result as ArrayBuffer;
        try {
          const result = await mammoth.extractRawText({ arrayBuffer });
          setRawText((prev) => (prev ? prev + "\n\n" : "") + result.value);
          setUploadedFile({ name: file.name, data: "", mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
        } catch (err) {
          setError("Không thể đọc file Word này. Hãy copy nội dung và dán vào ô văn bản.");
        }
      };
      reader.readAsArrayBuffer(file);
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(',')[1];
      setUploadedFile({ name: file.name, data: base64, mimeType: file.type });
    };
    reader.readAsDataURL(file);
  };

  const handleQuestionImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || activeQuestionIdx === null) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      updateQuestion(activeQuestionIdx, 'imageUrl', base64);
      setActiveQuestionIdx(null);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!rawText.trim() && !uploadedFile) {
      setError("Vui lòng tải file hoặc dán nội dung đề thi.");
      return;
    }
    setError('');
    setIsAnalyzing(true);
    try {
      const parsedQuestions = await parseExamFromText({
        text: rawText,
        fileData: uploadedFile?.data,
        mimeType: uploadedFile?.mimeType
      });
      
      if (parsedQuestions && parsedQuestions.length > 0) {
        setQuestions(parsedQuestions);
        setDuration(Math.max(15, Math.ceil(parsedQuestions.length * 1.5)));
        setStep(2);
      } else {
        setError("AI không tìm thấy câu hỏi nào. Hãy thử tải lên file rõ nét hơn hoặc dán văn bản trực tiếp.");
      }
    } catch (e) {
      setError("Đã xảy ra lỗi trong quá trình AI phân tích đề thi.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveExam = (status: ExamStatus) => {
    if (!title.trim()) {
      setError("Bạn chưa nhập tên đề thi.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    onSave({
      id: Date.now().toString(),
      title,
      description: `Đề thi ${questions.length} câu.`,
      createdAt: Date.now(),
      questions,
      durationMinutes: duration,
      status,
      accessKey,
      expiresAt: expiryDate ? new Date(expiryDate).getTime() : undefined
    });
  };

  const updateQuestion = (idx: number, field: keyof Question, value: any) => {
    const updated = [...questions];
    updated[idx] = { ...updated[idx], [field]: value };
    setQuestions(updated);
  };

  return (
    <div className="max-w-4xl mx-auto p-4 animate-fade-in relative">
      <input 
        type="file" 
        ref={questionImageRef} 
        className="hidden" 
        accept="image/*" 
        onChange={handleQuestionImageUpload} 
      />

      {isAnalyzing && (
        <div className="fixed inset-0 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md z-[100] flex flex-col items-center justify-center text-center p-6">
           <div className="relative">
             <Loader2 className="w-16 h-16 text-blue-600 animate-spin mb-6" />
             <div className="absolute inset-0 flex items-center justify-center">
               <Wand2 className="w-6 h-6 text-blue-400 animate-pulse" />
             </div>
           </div>
           <h2 className="text-2xl font-black dark:text-white mb-2">AI đang số hóa đề thi...</h2>
           <p className="text-gray-500 max-w-sm">Chúng tôi đang quét toàn bộ tài liệu để đảm bảo không bỏ sót bất kỳ câu hỏi nào. Vui lòng đợi trong giây lát.</p>
        </div>
      )}

      {showConfirmExit && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-xl p-8 max-sm w-full border dark:border-gray-700">
            <h3 className="text-xl font-bold flex items-center gap-2 mb-4 text-amber-600"><AlertTriangle className="w-6 h-6"/> Hủy bỏ?</h3>
            <p className="text-gray-600 dark:text-gray-300 mb-8">Nội dung bạn đang chỉnh sửa sẽ không được lưu lại.</p>
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => setShowConfirmExit(false)}>Tiếp tục sửa</Button>
              <Button variant="danger" className="flex-1" onClick={onCancel}>Thoát</Button>
            </div>
          </div>
        </div>
      )}

      <div className="flex items-center gap-4 mb-8">
        <button onClick={() => questions.length > 0 ? setShowConfirmExit(true) : onCancel()} className="p-3 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-2xl transition-all">
          <ArrowLeft className="w-6 h-6" />
        </button>
        <div>
          <h2 className="text-2xl font-black dark:text-white tracking-tight">Thiết kế Đề Thi</h2>
          <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mt-1">Bước {step}: {step === 1 ? 'Tải dữ liệu' : 'Kiểm tra & Xuất bản'}</p>
        </div>
      </div>

      {step === 1 ? (
        <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-xl p-8 border dark:border-gray-700">
          <div className="mb-8">
            <label className="block text-sm font-black text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wider">1. Tải lên đề thi gốc</label>
            <div className="border-2 border-dashed rounded-[2rem] p-12 mb-6 flex flex-col items-center justify-center border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 hover:border-blue-500 hover:bg-blue-50/10 transition-all cursor-pointer group" onClick={() => fileInputRef.current?.click()}>
              {!uploadedFile ? (
                <>
                  <div className="w-20 h-20 bg-blue-100 dark:bg-blue-900/30 text-blue-600 rounded-3xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                    <UploadCloud className="w-10 h-10" />
                  </div>
                  <p className="font-bold text-gray-700 dark:text-gray-200 text-lg">Nhấn để tải tài liệu lên</p>
                  <p className="text-sm text-gray-400 mt-2">Hỗ trợ PDF, Word, PNG, JPG, WebP</p>
                  <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} accept=".pdf,image/*,.docx" />
                </>
              ) : (
                <div className="flex items-center gap-6 w-full max-w-md p-6 bg-white dark:bg-gray-900 rounded-3xl border-2 border-blue-500/20 shadow-lg">
                   <div className="w-14 h-14 bg-blue-50 dark:bg-blue-900/30 rounded-2xl flex items-center justify-center shrink-0">
                     <FileText className="w-8 h-8 text-blue-600" />
                   </div>
                   <div className="flex-1 truncate">
                     <p className="font-black text-gray-800 dark:text-white truncate">{uploadedFile.name}</p>
                     <p className="text-[10px] text-green-500 font-bold uppercase mt-1">Sẵn sàng phân tích</p>
                   </div>
                   <button onClick={(e) => { e.stopPropagation(); setUploadedFile(null); }} className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500 rounded-xl transition-colors">
                     <X className="w-6 h-6"/>
                   </button>
                </div>
              )}
            </div>
            
            <label className="block text-sm font-black text-gray-700 dark:text-gray-300 mb-3 uppercase tracking-wider">2. Hoặc dán nội dung văn bản</label>
            <textarea className="w-full h-64 p-6 border-2 rounded-3xl bg-white dark:bg-gray-900 border-gray-100 dark:border-gray-800 outline-none focus:border-blue-500 transition-all font-mono text-sm leading-relaxed" placeholder="Dán nội dung câu hỏi và đáp án tại đây nếu bạn không có file..." value={rawText} onChange={(e) => setRawText(e.target.value)} />
          </div>

          {error && (
            <div className="flex items-center gap-3 p-5 bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 rounded-2xl mb-8 border border-red-100 dark:border-red-900/30 animate-shake">
              <AlertCircle className="w-6 h-6 shrink-0" />
              <p className="font-bold text-sm">{error}</p>
            </div>
          )}

          <div className="flex justify-end gap-4">
             <Button variant="secondary" className="px-8" onClick={onCancel}>Hủy bỏ</Button>
             <Button onClick={handleAnalyze} className="px-10 py-4 text-lg shadow-xl shadow-blue-500/20">
               <Wand2 className="w-5 h-5 mr-2"/> Bắt đầu số hóa bằng AI
             </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-8 pb-32">
          <div className="bg-white dark:bg-gray-800 p-8 rounded-[2.5rem] shadow-xl border dark:border-gray-700 space-y-6 sticky top-4 z-30">
            <div className="flex flex-col gap-1">
               <span className="text-[10px] font-black text-blue-500 uppercase tracking-[0.2em]">Thông tin đề thi</span>
               <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nhập tên đề thi..." className="w-full text-2xl font-black bg-transparent outline-none border-b-2 border-transparent focus:border-blue-500 py-2 transition-all" />
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-700/30 rounded-2xl border dark:border-gray-600">
                    <Clock className="w-6 h-6 text-blue-500" />
                    <div className="flex flex-col flex-1">
                      <span className="text-[10px] text-gray-400 font-black uppercase">Thời gian (phút)</span>
                      <input type="number" value={duration} onChange={(e) => setDuration(parseInt(e.target.value))} className="bg-transparent w-full outline-none font-bold text-lg" />
                    </div>
                </div>
                <div className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-700/30 rounded-2xl border dark:border-gray-600">
                    <Key className="w-6 h-6 text-purple-500" />
                    <div className="flex flex-col flex-1">
                      <span className="text-[10px] text-gray-400 font-black uppercase">Mã truy cập</span>
                      <input type="text" value={accessKey} className="bg-transparent w-full outline-none font-black text-lg text-purple-600 dark:text-purple-400" readOnly />
                    </div>
                </div>
                <div className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-gray-700/30 rounded-2xl border dark:border-gray-600">
                    <Calendar className="w-6 h-6 text-green-500" />
                    <div className="flex flex-col flex-1 w-full">
                      <span className="text-[10px] text-gray-400 font-black uppercase">Hạn chót</span>
                      <input type="datetime-local" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="bg-transparent w-full outline-none text-xs font-bold" />
                    </div>
                </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="flex items-center justify-between px-4">
               <h3 className="font-black text-gray-800 dark:text-white uppercase tracking-wider">Danh sách {questions.length} câu hỏi</h3>
               <p className="text-[10px] text-gray-400 font-bold italic">* Nhấn biểu tượng ảnh để thêm hình vẽ cho câu hỏi</p>
            </div>
            
            {questions.map((q, qIdx) => (
              <div key={q.id} className="bg-white dark:bg-gray-800 p-8 rounded-[2rem] border-2 dark:border-gray-700 relative shadow-sm hover:shadow-xl hover:border-blue-500/30 transition-all group">
                <div className="absolute top-8 right-8 flex gap-2">
                   <button 
                    onClick={() => { setActiveQuestionIdx(qIdx); questionImageRef.current?.click(); }}
                    className={`p-2 rounded-xl transition-colors ${q.imageUrl ? 'bg-blue-100 text-blue-600' : 'text-gray-300 hover:text-blue-500'}`}
                   >
                     <ImageIcon className="w-6 h-6"/>
                   </button>
                   <button onClick={() => setQuestions(questions.filter((_, i) => i !== qIdx))} className="text-gray-300 hover:text-red-500 p-2 rounded-xl transition-colors"><Trash2 className="w-6 h-6"/></button>
                </div>
                
                <div className="flex flex-wrap items-center gap-4 mb-6">
                  <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-black text-sm shadow-lg shadow-blue-500/20">{qIdx + 1}</div>
                  <select 
                    className="bg-gray-100 dark:bg-gray-700 text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-xl border-none outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                    value={q.type}
                    onChange={(e) => updateQuestion(qIdx, 'type', e.target.value as QuestionType)}
                  >
                    <option value="MULTIPLE_CHOICE">Trắc nghiệm</option>
                    <option value="TRUE_FALSE">Đúng / Sai</option>
                  </select>
                </div>
                
                <div className="space-y-4 mb-8">
                  <textarea className="w-full bg-transparent border-b-2 border-gray-100 dark:border-gray-700 py-3 outline-none focus:border-blue-500 text-xl font-bold leading-relaxed" value={q.text} onChange={(e) => updateQuestion(qIdx, 'text', e.target.value)} placeholder="Nội dung câu hỏi..." />
                  
                  {q.imageUrl && (
                    <div className="relative inline-block group/img">
                      <img src={q.imageUrl} alt="minh hoa" className="max-h-64 rounded-2xl border-2 border-gray-100 dark:border-gray-700 shadow-sm" />
                      <button 
                        onClick={() => updateQuestion(qIdx, 'imageUrl', undefined)}
                        className="absolute -top-2 -right-2 bg-red-500 text-white p-1 rounded-full shadow-lg opacity-0 group-hover/img:opacity-100 transition-opacity"
                      >
                        <X className="w-4 h-4"/>
                      </button>
                    </div>
                  )}
                </div>

                {q.type === 'MULTIPLE_CHOICE' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {q.options.map((opt, oIdx) => (
                      <div key={oIdx} className={`flex items-center gap-4 p-4 rounded-2xl border-2 transition-all ${q.correctAnswerIndex === oIdx ? 'border-green-500 bg-green-50/50 dark:bg-green-900/10' : 'border-gray-50 dark:border-gray-700/50'}`}>
                        <button onClick={() => updateQuestion(qIdx, 'correctAnswerIndex', oIdx)} className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center font-black text-sm shrink-0 transition-all ${q.correctAnswerIndex === oIdx ? 'bg-green-500 border-green-500 text-white shadow-lg' : 'text-gray-400 dark:border-gray-600 hover:border-gray-400'}`}>{String.fromCharCode(65 + oIdx)}</button>
                        <input className="w-full bg-transparent outline-none text-sm font-bold" value={opt} onChange={(e) => { const newOpts = [...q.options]; newOpts[oIdx] = e.target.value; updateQuestion(qIdx, 'options', newOpts); }} placeholder={`Phương án ${String.fromCharCode(65 + oIdx)}...`} />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {q.options.map((opt, oIdx) => (
                      <div key={oIdx} className="p-5 bg-gray-50/50 dark:bg-gray-700/20 rounded-[1.5rem] border-2 border-transparent hover:border-gray-200 dark:hover:border-gray-600 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between transition-all">
                         <div className="flex gap-4 w-full">
                            <span className="font-black text-blue-500 shrink-0 text-lg">{String.fromCharCode(97 + oIdx)})</span>
                            <input className="w-full bg-transparent outline-none text-sm font-bold italic" value={opt} onChange={(e) => { const newOpts = [...q.options]; newOpts[oIdx] = e.target.value; updateQuestion(qIdx, 'options', newOpts); }} placeholder={`Nội dung ý phụ ${String.fromCharCode(97 + oIdx)}...`} />
                         </div>
                         <div className="flex gap-3 shrink-0 self-end md:self-auto">
                            <button 
                              onClick={() => { const newBools = [...(q.correctAnswerBooleans || [true, false, true, false])]; newBools[oIdx] = true; updateQuestion(qIdx, 'correctAnswerBooleans', newBools); }}
                              className={`px-6 py-2 rounded-xl text-[10px] font-black border-2 transition-all flex items-center gap-2 ${q.correctAnswerBooleans?.[oIdx] === true ? 'bg-green-500 text-white border-green-500 shadow-lg' : 'bg-white dark:bg-gray-800 text-gray-400 border-gray-100 dark:border-gray-700'}`}
                            >
                              <Check className="w-4 h-4"/> ĐÚNG
                            </button>
                            <button 
                              onClick={() => { const newBools = [...(q.correctAnswerBooleans || [true, false, true, false])]; newBools[oIdx] = false; updateQuestion(qIdx, 'correctAnswerBooleans', newBools); }}
                              className={`px-6 py-2 rounded-xl text-[10px] font-black border-2 transition-all flex items-center gap-2 ${q.correctAnswerBooleans?.[oIdx] === false ? 'bg-red-500 text-white border-red-500 shadow-lg' : 'bg-white dark:bg-gray-800 text-gray-400 border-gray-100 dark:border-gray-700'}`}
                            >
                              <XIcon className="w-4 h-4"/> SAI
                            </button>
                         </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="mt-8 p-6 bg-blue-50/30 dark:bg-blue-900/10 rounded-3xl flex gap-4 border-2 border-blue-50/50 dark:border-blue-900/20 group-hover:border-blue-500/20 transition-all">
                   <MessageSquare className="w-6 h-6 text-blue-400 mt-1 shrink-0" />
                   <div className="w-full">
                     <span className="text-[10px] font-black text-blue-400 uppercase mb-2 block tracking-widest">Lời giải & Hướng dẫn AI</span>
                     <textarea className="w-full bg-transparent text-sm outline-none italic text-blue-900 dark:text-blue-200 leading-relaxed" value={q.explanation} onChange={(e) => updateQuestion(qIdx, 'explanation', e.target.value)} placeholder="Nhập lời giải hoặc kiến thức trọng tâm..." />
                   </div>
                </div>
              </div>
            ))}
            
            <div className="flex flex-col sm:flex-row gap-6 pt-10">
               <div className="flex gap-4 flex-1">
                 <Button variant="secondary" className="flex-1 py-4 font-black" onClick={() => handleSaveExam('draft')}><Save className="w-5 h-5 mr-2"/> LƯU BẢN NHÁP</Button>
                 <Button variant="ghost" className="px-6 font-black" onClick={() => {
                    const newQ: Question = { id: `q-${Date.now()}`, type: 'MULTIPLE_CHOICE', text: '', options: ['', '', '', ''], correctAnswerIndex: 0, correctAnswerBooleans: [true, false, true, false], explanation: '' };
                    setQuestions([...questions, newQ]);
                 }}><Plus className="w-5 h-5 mr-2"/> THÊM CÂU MỚI</Button>
               </div>
               <Button onClick={() => handleSaveExam('published')} className="flex-[1.5] py-5 text-xl font-black bg-green-600 hover:bg-green-700 shadow-2xl shadow-green-500/20 ring-4 ring-green-500/10"><CheckCircle2 className="w-6 h-6 mr-3"/> XUẤT BẢN ĐỀ THI</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};