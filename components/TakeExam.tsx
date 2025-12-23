
import React, { useState, useEffect, useCallback } from 'react';
import { Exam, ExamSubmission, Question } from '../types';
import { Button } from './Button';
import { getAIExplanation } from '../services/geminiService';
import { 
  Clock, ArrowLeft, Maximize2, ZoomIn, ZoomOut, 
  Check, X as XIcon, RotateCcw, ChevronRight, 
  Sparkles, Loader2, Star, AlertCircle, X, Image as ImageIcon
} from 'lucide-react';

interface TakeExamProps {
  exam: Exam;
  onSubmit: (submission: ExamSubmission) => void;
  onExit: () => void;
}

export const TakeExam: React.FC<TakeExamProps> = ({ exam, onSubmit, onExit }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [timeLeft, setTimeLeft] = useState(exam.durationMinutes * 60);
  const [isFinished, setIsFinished] = useState(false);
  const [showResultToast, setShowResultToast] = useState<{ show: boolean; isCorrect: boolean } | null>(null);
  
  const [aiExplanations, setAiExplanations] = useState<Record<string, string>>({});
  const [loadingAI, setLoadingAI] = useState(false);

  const currentQuestion = exam.questions[currentIndex];

  useEffect(() => {
    if (isFinished) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          handleAutoSubmit();
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isFinished]);

  const formatTime = (seconds: number) => {
    const hh = Math.floor(seconds / 3600);
    const mm = Math.floor((seconds % 3600) / 60);
    const ss = seconds % 60;
    return `${hh.toString().padStart(2, '0')} : ${mm.toString().padStart(2, '0')} : ${ss.toString().padStart(2, '0')}`;
  };

  const calculateScore = () => {
    return Object.entries(answers).reduce((acc, [id, ans]) => {
      const q = exam.questions.find(q => q.id === id);
      return acc + (q?.correctAnswerIndex === ans ? 1 : 0);
    }, 0);
  };

  const handleAutoSubmit = () => {
    if (isFinished) return;
    finishExam();
  };

  const finishExam = () => {
    const score = calculateScore();
    const submission: ExamSubmission = {
      id: `sub-${Date.now()}`,
      examId: exam.id,
      examTitle: exam.title,
      studentName: localStorage.getItem('azota_student_name') || 'Ẩn danh',
      score: score,
      totalQuestions: exam.questions.length,
      submittedAt: Date.now()
    };
    
    onSubmit(submission);
    setIsFinished(true);
  };

  const handleAnswerSelect = useCallback((optionIndex: number) => {
    if (answers[currentQuestion.id] !== undefined) return;
    
    const isCorrect = currentQuestion.correctAnswerIndex === optionIndex;
    setAnswers(prev => ({ ...prev, [currentQuestion.id]: optionIndex }));
    setShowResultToast({ show: true, isCorrect });
  }, [currentQuestion, answers]);

  const goToNext = () => {
    setShowResultToast(null);
    if (currentIndex < exam.questions.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      finishExam();
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isFinished) return;
      if (['1', '2', '3', '4'].includes(e.key)) {
        handleAnswerSelect(parseInt(e.key) - 1);
      } else if (e.key === 'Enter') {
        if (showResultToast?.show) goToNext();
      } else if (e.key === 'Escape') {
        setShowResultToast(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, showResultToast, isFinished, handleAnswerSelect]);

  const handleAIExplain = async () => {
    setLoadingAI(true);
    try {
      const exp = await getAIExplanation(currentQuestion, answers[currentQuestion.id]);
      setAiExplanations(prev => ({ ...prev, [currentQuestion.id]: exp }));
    } finally {
      setLoadingAI(false);
    }
  };

  const currentAnswer = answers[currentQuestion.id];
  const isCorrect = currentAnswer === currentQuestion.correctAnswerIndex;

  if (isFinished) {
    const scoreVal = calculateScore();
    const finalScore = (scoreVal / exam.questions.length * 10).toFixed(1);
    
    return (
      <div className="min-h-screen bg-white dark:bg-gray-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="w-24 h-24 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mb-6 shadow-xl shadow-blue-500/10">
          <Check className="w-12 h-12 text-blue-600" />
        </div>
        <h1 className="text-3xl font-black mb-2 uppercase dark:text-white">Hoàn thành bài thi!</h1>
        <p className="text-gray-500 dark:text-gray-400 mb-8">Bạn đã trả lời đúng {scoreVal}/{exam.questions.length} câu hỏi.</p>
        <div className="text-7xl font-black text-blue-600 mb-4">{finalScore}</div>
        <div className="text-xs font-black text-gray-400 uppercase tracking-[0.3em] mb-12">ĐIỂM HỆ 10</div>
        <Button onClick={onExit} className="px-12 py-4 text-lg">VỀ TRANG CHỦ</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f0f2f5] dark:bg-gray-950 flex flex-col font-sans select-none">
      <header className="h-14 bg-white dark:bg-gray-900 border-b dark:border-gray-800 flex items-center justify-between px-4 sticky top-0 z-50">
        <button onClick={onExit} className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg">
          <ArrowLeft className="w-5 h-5 text-gray-500" />
        </button>
        
        <div className="flex items-center gap-2 font-mono text-gray-700 dark:text-gray-300">
          <Clock className="w-5 h-5 text-gray-400" />
          <span className="font-bold">{formatTime(timeLeft)}</span>
        </div>

        <div className="flex items-center gap-1">
          <button className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-400"><ZoomOut className="w-5 h-5"/></button>
          <button className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-400"><ZoomIn className="w-5 h-5"/></button>
          <button className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg text-gray-400"><Maximize2 className="w-5 h-5"/></button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto pb-32">
        <div className="max-w-3xl mx-auto px-4 py-6">
          <h2 className="text-center font-bold text-gray-700 dark:text-gray-300 mb-6">{exam.title}</h2>

          <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border dark:border-gray-800 overflow-hidden">
            <div className="p-6 sm:p-8">
              <div className="text-sm font-bold text-gray-400 mb-4 uppercase tracking-wider">Câu {currentIndex + 1}</div>
              <div className="text-lg font-bold text-gray-800 dark:text-gray-100 mb-6 leading-relaxed">
                {currentQuestion.text}
              </div>

              {currentQuestion.imageUrl && (
                <div className="mb-8 flex justify-center bg-gray-50 dark:bg-gray-800/50 p-4 rounded-2xl border dark:border-gray-700">
                   <img src={currentQuestion.imageUrl} alt="minh hoa" className="max-h-80 object-contain rounded-lg shadow-sm" />
                </div>
              )}

              <div className="space-y-4">
                <div className="flex items-center justify-center gap-4 mb-6">
                   <div className="h-[1px] bg-gray-100 dark:bg-gray-800 flex-1"></div>
                   <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Chọn đáp án đúng</span>
                   <div className="h-[1px] bg-gray-100 dark:bg-gray-800 flex-1"></div>
                </div>

                {currentQuestion.options.map((opt, idx) => {
                  const isSelected = currentAnswer === idx;
                  const isTrulyCorrect = currentQuestion.correctAnswerIndex === idx;
                  
                  let btnStyle = "border-gray-200 dark:border-gray-700 hover:border-blue-400";
                  let circleStyle = "bg-white text-gray-500 border-gray-200";

                  if (currentAnswer !== undefined) {
                    if (isTrulyCorrect) {
                      btnStyle = "border-green-500 bg-green-50/30 dark:bg-green-900/10";
                      circleStyle = "bg-green-500 text-white border-green-500 shadow-lg shadow-green-500/20";
                    } else if (isSelected) {
                      btnStyle = "border-red-500 bg-red-50/30 dark:bg-red-900/10";
                      circleStyle = "bg-red-500 text-white border-red-500 shadow-lg shadow-red-500/20";
                    } else {
                      btnStyle = "opacity-50 border-gray-100 dark:border-gray-800";
                    }
                  } else if (isSelected) {
                    btnStyle = "border-blue-500 bg-blue-50/30";
                    circleStyle = "bg-blue-600 text-white border-blue-600";
                  }

                  return (
                    <button 
                      key={idx}
                      disabled={currentAnswer !== undefined}
                      onClick={() => handleAnswerSelect(idx)}
                      className={`w-full flex items-center gap-4 p-3 rounded-2xl border-2 transition-all group ${btnStyle}`}
                    >
                      <div className={`w-10 h-10 rounded-full border-2 flex items-center justify-center font-bold shrink-0 transition-transform group-active:scale-90 ${circleStyle}`}>
                        {String.fromCharCode(65 + idx)}
                      </div>
                      <div className="text-left font-medium text-gray-700 dark:text-gray-200">{opt}</div>
                    </button>
                  );
                })}
              </div>

              {currentAnswer !== undefined && (
                <div className="mt-8 animate-slide-up">
                  {showResultToast?.show && (
                    <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 border-2 shadow-xl border-gray-100 dark:border-gray-700 relative mb-6">
                      <button onClick={() => setShowResultToast(null)} className="absolute top-4 right-4 text-gray-300 hover:text-gray-500"><X className="w-5 h-5"/></button>
                      <div className="flex items-start gap-4">
                        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${isCorrect ? 'bg-orange-100 text-orange-500' : 'bg-red-100 text-red-500'}`}>
                          {isCorrect ? <Star className="w-8 h-8 fill-current" /> : <AlertCircle className="w-8 h-8" />}
                        </div>
                        <div>
                          <h3 className={`text-xl font-black ${isCorrect ? 'text-orange-600' : 'text-red-600'}`}>
                            {isCorrect ? 'Làm tốt lắm' : 'Sai rồi, đừng nản nhé!'}
                          </h3>
                          <p className="text-sm text-gray-500 mt-1 font-medium">
                            {isCorrect ? 'Hãy giữ vững phong độ. Tiến lên!' : 'Cố gắng xem lại kiến thức và tiếp tục thôi.'}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {!aiExplanations[currentQuestion.id] ? (
                    <button 
                      onClick={handleAIExplain}
                      disabled={loadingAI}
                      className="flex items-center justify-center gap-2 w-full py-4 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-2xl font-black text-sm hover:bg-blue-100 transition-colors disabled:opacity-50"
                    >
                      {loadingAI ? <Loader2 className="w-5 h-5 animate-spin"/> : <Sparkles className="w-5 h-5"/>}
                      {loadingAI ? 'AI ĐANG GIẢI THÍCH...' : 'XEM GIẢI THÍCH CHI TIẾT BẰNG AI'}
                    </button>
                  ) : (
                    <div className="bg-blue-600/5 dark:bg-blue-600/10 p-6 rounded-2xl border-2 border-blue-100 dark:border-blue-900/30 text-blue-900 dark:text-blue-100 leading-relaxed text-sm italic">
                       <div className="flex items-center gap-2 mb-3 text-blue-600 font-black uppercase text-[10px] tracking-widest">
                         <Sparkles className="w-4 h-4" /> AI Explanation
                       </div>
                       {aiExplanations[currentQuestion.id]}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="h-20 bg-white dark:bg-gray-900 border-t dark:border-gray-800 sticky bottom-0 z-50 px-4 flex items-center justify-between">
        <button onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))} className="p-3 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
          <RotateCcw className="w-6 h-6" />
        </button>

        <div className="flex items-center gap-2 font-bold text-gray-600 dark:text-gray-300">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-50 dark:bg-gray-800 rounded-xl border dark:border-gray-700">
            <span className="text-blue-600">Câu {currentIndex + 1}</span>
            <span className="text-gray-300">/</span>
            <span>{exam.questions.length}</span>
          </div>
        </div>

        <button 
          onClick={goToNext}
          className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-2xl font-black shadow-lg shadow-blue-500/30 flex items-center gap-2 group transition-all"
        >
          {currentIndex === exam.questions.length - 1 ? 'NỘP BÀI' : 'CÂU TIẾP THEO'}
          <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
        </button>
      </footer>
    </div>
  );
};