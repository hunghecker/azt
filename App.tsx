
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ViewState, Exam, ExamSubmission } from './types';
import { CreateExam } from './components/CreateExam';
import { TakeExam } from './components/TakeExam';
import { Leaderboard } from './components/Leaderboard';
import { Button } from './components/Button';
import { syncExamToCloud, fetchExamFromCloud, syncSubmissionToCloud, deleteExamFromCloud } from './services/syncService';
import { 
  BookOpen, Plus, Trophy, Sun, Moon, Search, Lock, AlertCircle, 
  Calendar, Key, Share2, Trash2, User, Check, BarChart3, 
  GraduationCap, Download, Upload, RefreshCw, Globe, Loader2
} from 'lucide-react';

type Theme = 'light' | 'dark' | 'system';

const TEACHER_SESSION_DURATION = 12 * 60 * 60 * 1000;

const App: React.FC = () => {
  const [view, setView] = useState<ViewState>(ViewState.DASHBOARD);
  const [exams, setExams] = useState<Exam[]>(() => {
    const saved = localStorage.getItem('azota_exams');
    return saved ? JSON.parse(saved) : [];
  });

  const [submissions, setSubmissions] = useState<ExamSubmission[]>(() => {
    const saved = localStorage.getItem('azota_submissions');
    return saved ? JSON.parse(saved) : [];
  });

  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [isSearchingCloud, setIsSearchingCloud] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);
  
  const [role, setRole] = useState<'teacher' | 'student'>(() => {
    if (typeof window === 'undefined') return 'student';
    const savedRole = (localStorage.getItem('azota_role') as any);
    const authTime = localStorage.getItem('azota_auth_time');
    if (savedRole === 'teacher' && authTime) {
      const now = Date.now();
      if (now - parseInt(authTime) < TEACHER_SESSION_DURATION) {
        return 'teacher';
      }
    }
    return 'student';
  });
  
  const [studentName, setStudentName] = useState<string>(() => {
    return localStorage.getItem('azota_student_name') || '';
  });

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showNameModal, setShowNameModal] = useState(false);
  const [tempName, setTempName] = useState('');
  const [password, setPassword] = useState('');
  const [searchKey, setSearchKey] = useState('');
  const [searchError, setSearchError] = useState('');
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('theme') as Theme) || 'system';
    }
    return 'system';
  });

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  useEffect(() => {
    localStorage.setItem('azota_exams', JSON.stringify(exams));
  }, [exams]);

  useEffect(() => {
    localStorage.setItem('azota_submissions', JSON.stringify(submissions));
  }, [submissions]);

  useEffect(() => {
    localStorage.setItem('azota_role', role);
    if (role === 'student' && !studentName) {
      setShowNameModal(true);
    }
  }, [role, studentName]);

  useEffect(() => {
    const root = window.document.documentElement;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      root.classList.remove('light', 'dark');
      if (theme === 'system') root.classList.add(mediaQuery.matches ? 'dark' : 'light');
      else root.classList.add(theme);
    };
    applyTheme();
    localStorage.setItem('theme', theme);
  }, [theme]);

  const handleSaveName = () => {
    if (tempName.trim()) {
      setStudentName(tempName.trim());
      localStorage.setItem('azota_student_name', tempName.trim());
      setShowNameModal(false);
    }
  };

  const handleAuth = () => {
    if (password === '180608') {
      setRole('teacher');
      localStorage.setItem('azota_auth_time', Date.now().toString());
      setShowAuthModal(false);
      setPassword('');
      setToast({ message: "Xác minh giáo viên thành công!", type: 'success' });
    } else {
      setToast({ message: "Mật khẩu không chính xác.", type: 'error' });
    }
  };

  const switchRole = (newRole: 'teacher' | 'student') => {
    if (newRole === 'teacher') {
      const authTime = localStorage.getItem('azota_auth_time');
      const now = Date.now();
      if (authTime && (now - parseInt(authTime) < TEACHER_SESSION_DURATION)) {
        setRole('teacher');
      } else {
        setShowAuthModal(true);
      }
    } else {
      setRole('student');
    }
  };

  const handleSaveExam = async (exam: Exam) => {
    setExams([exam, ...exams]);
    setView(ViewState.DASHBOARD);
    setToast({ message: "Đang đồng bộ đề thi lên máy chủ...", type: 'success' });
    
    const success = await syncExamToCloud(exam);
    if (success) {
      setToast({ message: "Đề thi đã được phát hành toàn cầu!", type: 'success' });
    } else {
      setToast({ message: "Lưu máy chủ thất bại, đề chỉ có hiệu lực trên máy này.", type: 'error' });
    }
  };

  const handleDeleteExam = async (exam: Exam) => {
    if (!confirm(`Bạn có chắc muốn xoá đề "${exam.title}" khỏi hệ thống Cloud?`)) return;
    
    setIsDeleting(exam.id);
    setToast({ message: "Đang xoá đề thi khỏi máy chủ...", type: 'success' });
    
    const success = await deleteExamFromCloud(exam.accessKey);
    
    if (success) {
      setExams(exams.filter(e => e.id !== exam.id));
      setToast({ message: "Đã xoá đề thi thành công!", type: 'success' });
    } else {
      setToast({ message: "Lỗi khi xoá đề trên máy chủ. Vui lòng kiểm tra kết nối.", type: 'error' });
    }
    setIsDeleting(null);
  };

  const handleExamSubmit = async (submission: ExamSubmission) => {
    setSubmissions(prev => [submission, ...prev]);
    setToast({ message: "Nộp bài thành công!", type: 'success' });
    await syncSubmissionToCloud(submission);
  };

  const handleStudentSearch = async () => {
    if (!studentName) {
      setShowNameModal(true);
      return;
    }
    setSearchError('');
    const key = searchKey.toUpperCase().trim();
    if (!key) return;

    let found = exams.find(e => e.accessKey === key);
    
    if (!found) {
      setIsSearchingCloud(true);
      const cloudExam = await fetchExamFromCloud(key);
      setIsSearchingCloud(false);
      
      if (cloudExam) {
        found = cloudExam;
        setExams(prev => [cloudExam, ...prev]);
      }
    }

    if (!found) {
      setSearchError("Mã đề thi không tồn tại trên hệ thống.");
      return;
    }

    if (found.status !== 'published') {
      setSearchError("Đề thi này đang được giáo viên bảo trì.");
      return;
    }

    if (found.expiresAt && found.expiresAt < Date.now()) {
      setSearchError("Đề thi này đã hết hạn nộp bài.");
      return;
    }

    setActiveExam(found);
    setView(ViewState.TAKE_EXAM);
  };

  const stats = useMemo(() => {
    if (role === 'teacher') {
      return {
        totalExams: exams.length,
        totalParticipants: submissions.length,
        avgScore: submissions.length > 0 
          ? (submissions.reduce((acc, s) => acc + (s.score / s.totalQuestions * 10), 0) / submissions.length).toFixed(1)
          : 0
      };
    } else {
      const mySubmissions = submissions.filter(s => s.studentName === studentName);
      return {
        myTests: mySubmissions.length,
        myAvgScore: mySubmissions.length > 0
          ? (mySubmissions.reduce((acc, s) => acc + (s.score / s.totalQuestions * 10), 0) / mySubmissions.length).toFixed(1)
          : 0
      };
    }
  }, [role, exams, submissions, studentName]);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 transition-colors duration-200 flex flex-col">
      {toast && (
        <div className={`fixed top-20 right-4 z-[100] p-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-slide-up border ${toast.type === 'success' ? 'bg-green-500 text-white border-green-400' : 'bg-red-500 text-white border-red-400'}`}>
          {toast.type === 'success' ? <Check className="w-5 h-5"/> : <AlertCircle className="w-5 h-5"/>}
          <span className="font-bold text-sm">{toast.message}</span>
        </div>
      )}

      {showNameModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-md z-[60] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-[2.5rem] shadow-2xl p-10 max-w-md w-full border dark:border-gray-800 animate-slide-up">
            <div className="flex flex-col items-center text-center mb-8">
              <div className="w-20 h-20 bg-azota-lightBlue dark:bg-blue-900/30 text-azota-blue rounded-3xl flex items-center justify-center mb-6 shadow-inner">
                <User className="w-10 h-10" />
              </div>
              <h2 className="text-2xl font-black dark:text-white uppercase tracking-tight">Chào bạn mới!</h2>
              <p className="text-gray-500 dark:text-gray-400 mt-2 font-medium">Vui lòng nhập tên của bạn để bắt đầu.</p>
            </div>
            <input 
              type="text" 
              className="w-full p-5 mb-8 rounded-2xl border-2 dark:bg-gray-800 dark:border-gray-700 font-bold text-lg outline-none focus:border-blue-500"
              placeholder="Họ và tên..."
              value={tempName}
              onChange={(e) => setTempName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSaveName()}
            />
            <Button className="w-full py-4 rounded-2xl text-lg font-black" onClick={handleSaveName}>VÀO HỆ THỐNG</Button>
          </div>
        </div>
      )}

      {showAuthModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-3xl p-8 max-w-md w-full animate-scale-in">
            <h2 className="text-2xl font-bold mb-4 text-center">Xác minh Giáo viên</h2>
            <input 
              type="password" 
              className="w-full p-4 rounded-2xl border dark:bg-gray-800 mb-6 text-center text-xl tracking-widest"
              placeholder="Mật khẩu"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAuth()}
            />
            <div className="flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => setShowAuthModal(false)}>Hủy</Button>
              <Button className="flex-1" onClick={handleAuth}>Xác nhận</Button>
            </div>
          </div>
        </div>
      )}

      <nav className="bg-white dark:bg-gray-900 border-b dark:border-gray-800 sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 h-16 flex justify-between items-center">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => setView(ViewState.DASHBOARD)}>
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white font-black text-xl shadow-lg">A</div>
            <span className="font-bold text-xl dark:text-white tracking-tighter">Azota<span className="text-blue-600">Cloud</span></span>
          </div>
          <div className="flex items-center gap-4">
            <button onClick={() => setView(ViewState.LEADERBOARD)} className="text-gray-500 dark:text-gray-400 hover:text-blue-600 transition-colors">
              <Trophy className="w-5 h-5" />
            </button>
            <div className="flex bg-gray-100 dark:bg-gray-800 rounded-xl p-1">
              <button onClick={() => switchRole('teacher')} className={`px-4 py-1.5 rounded-lg text-xs font-bold ${role === 'teacher' ? 'bg-white dark:bg-gray-700 text-blue-600' : 'text-gray-500'}`}>GIÁO VIÊN</button>
              <button onClick={() => switchRole('student')} className={`px-4 py-1.5 rounded-lg text-xs font-bold ${role === 'student' ? 'bg-white dark:bg-gray-700 text-blue-600' : 'text-gray-500'}`}>HỌC SINH</button>
            </div>
            <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="p-2 text-gray-500 dark:text-gray-400">
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </nav>

      <main className="flex-1 overflow-y-auto">
        {view === ViewState.LEADERBOARD && <Leaderboard />}

        {view === ViewState.DASHBOARD && (
          <div className="max-w-7xl mx-auto px-4 py-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <h1 className="text-3xl font-black dark:text-white tracking-tight">
                  {role === 'teacher' ? 'Quản lý Đề thi Cloud' : `Chào ${studentName}!`}
                </h1>
                <div className="flex items-center gap-2 text-gray-500 mt-1 font-medium">
                  <Globe className="w-4 h-4 text-blue-500" />
                  <span>Chế độ: Đồng bộ trực tuyến toàn cầu</span>
                </div>
              </div>
              {role === 'teacher' && (
                <Button onClick={() => setView(ViewState.CREATE_EXAM)} className="py-3 px-6 shadow-xl shadow-blue-500/20">
                  <Plus className="w-5 h-5" /> TẠO ĐỀ THI MỚI
                </Button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
               <div className="bg-white dark:bg-gray-900 p-6 rounded-3xl border dark:border-gray-800 shadow-sm">
                  <p className="text-xs font-bold text-gray-400 uppercase mb-2">Đề thi của bạn</p>
                  <p className="text-4xl font-black dark:text-white">{(stats as any).totalExams || (stats as any).myTests}</p>
               </div>
               <div className="bg-white dark:bg-gray-900 p-6 rounded-3xl border dark:border-gray-800 shadow-sm col-span-2">
                  <p className="text-xs font-bold text-gray-400 uppercase mb-2">Điểm trung bình</p>
                  <p className="text-4xl font-black dark:text-white">{(stats as any).avgScore || (stats as any).myAvgScore} <span className="text-sm text-gray-400">/ 10</span></p>
               </div>
            </div>

            {role === 'student' && (
              <div className="max-w-2xl mx-auto mb-16">
                <div className="bg-white dark:bg-gray-900 p-10 rounded-[2.5rem] shadow-2xl border dark:border-gray-800 text-center">
                  <h3 className="text-2xl font-bold dark:text-white mb-6">Vào thi bằng mã đề</h3>
                  <div className="flex flex-col sm:flex-row gap-4">
                    <input 
                      type="text" 
                      placeholder="MÃ ĐỀ THI (Ví dụ: ABC123)" 
                      className="flex-1 p-5 rounded-2xl border dark:bg-gray-800 dark:border-gray-700 text-center font-mono text-3xl font-bold tracking-widest outline-none focus:ring-4 focus:ring-blue-500/20 uppercase"
                      value={searchKey}
                      onChange={(e) => setSearchKey(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleStudentSearch()}
                    />
                    <Button className="h-auto px-10 text-lg font-bold" onClick={handleStudentSearch} isLoading={isSearchingCloud}>
                      {isSearchingCloud ? 'ĐANG TẢI...' : 'BẮT ĐẦU'}
                    </Button>
                  </div>
                  {searchError && <p className="mt-4 text-red-500 font-bold animate-shake">{searchError}</p>}
                  <p className="mt-6 text-gray-400 text-xs italic">Hệ thống sẽ tự động tìm đề trên máy chủ nếu không có sẵn trên thiết bị này.</p>
                </div>
              </div>
            )}

            {role === 'teacher' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {exams.map((exam) => (
                  <div key={exam.id} className="bg-white dark:bg-gray-900 rounded-[2rem] border dark:border-gray-800 p-8 hover:shadow-2xl transition-all group">
                    <div className="flex justify-between items-start mb-6">
                       <span className="bg-green-100 text-green-600 px-2 py-0.5 rounded text-[10px] font-bold uppercase flex items-center gap-1">
                         <Globe className="w-3 h-3"/> Trực tuyến
                       </span>
                       <button 
                        disabled={isDeleting === exam.id}
                        onClick={() => handleDeleteExam(exam)} 
                        className={`text-gray-300 hover:text-red-500 p-1 transition-colors ${isDeleting === exam.id ? 'animate-pulse cursor-wait' : ''}`}
                       >
                        {isDeleting === exam.id ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5"/>}
                       </button>
                    </div>
                    <h3 className="text-xl font-bold dark:text-white mb-6 line-clamp-1">{exam.title}</h3>
                    <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-2xl mb-6">
                       <p className="text-[10px] text-gray-400 font-bold uppercase mb-1">Mã truy cập toàn cầu</p>
                       <div className="flex justify-between items-center">
                          <span className="font-mono font-black text-blue-600 text-2xl">{exam.accessKey}</span>
                          <button onClick={() => {
                            navigator.clipboard.writeText(exam.accessKey);
                            setToast({ message: "Đã copy mã đề!", type: 'success' });
                          }}><Share2 className="w-4 h-4 text-gray-400"/></button>
                       </div>
                    </div>
                    <Button variant="secondary" className="w-full" onClick={() => { setActiveExam(exam); setView(ViewState.TAKE_EXAM); }}>Xem đề</Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {view === ViewState.CREATE_EXAM && <CreateExam onSave={handleSaveExam} onCancel={() => setView(ViewState.DASHBOARD)} />}
        {view === ViewState.TAKE_EXAM && activeExam && <TakeExam exam={activeExam} onSubmit={handleExamSubmit} onExit={() => setView(ViewState.DASHBOARD)} />}
      </main>
    </div>
  );
};

export default App;
