
import React, { useState, useEffect, useMemo } from 'react';
import { Trophy, Medal, User, Loader2 } from 'lucide-react';
import { ExamSubmission } from '../types';
import { fetchGlobalSubmissions } from '../services/syncService';

export const Leaderboard: React.FC = () => {
  const currentStudentName = localStorage.getItem('azota_student_name') || 'Bạn';
  const [submissions, setSubmissions] = useState<ExamSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    const loadData = async () => {
      const data = await fetchGlobalSubmissions();
      setSubmissions(data);
      setLoading(false);
    };
    loadData();
  }, []);

  const leaders = useMemo(() => {
    const studentStats: Record<string, { tests: number; totalScore: number }> = {};
    
    submissions.forEach(sub => {
      if (!studentStats[sub.studentName]) {
        studentStats[sub.studentName] = { tests: 0, totalScore: 0 };
      }
      studentStats[sub.studentName].tests += 1;
      studentStats[sub.studentName].totalScore += (sub.score / sub.totalQuestions * 10);
    });

    return Object.entries(studentStats)
      .map(([name, stat], idx) => ({
        id: idx,
        name,
        tests: stat.tests,
        score: stat.totalScore / stat.tests,
        isCurrent: name === currentStudentName,
        color: name === currentStudentName ? 'bg-blue-100 text-blue-600' : 'bg-gray-100 text-gray-400'
      }))
      .sort((a, b) => b.score - a.score || b.tests - a.tests)
      .slice(0, 10);
  }, [submissions, currentStudentName]);

  return (
    <div className="max-w-4xl mx-auto p-4 sm:p-8 animate-fade-in">
      <div className="text-center mb-10">
        <div className="inline-flex items-center justify-center p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-3xl mb-4">
          <Trophy className="w-10 h-10 text-yellow-500" />
        </div>
        <h2 className="text-3xl font-black text-gray-800 dark:text-white uppercase tracking-tight">Bảng Xếp Hạng Toàn Cầu</h2>
        <p className="text-gray-500 dark:text-gray-400 mt-2 font-medium">Dữ liệu được đồng bộ trực tiếp từ máy chủ Supabase</p>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-[2.5rem] shadow-2xl border dark:border-gray-800 overflow-hidden">
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 p-6 text-white grid grid-cols-12 gap-4 font-black text-[10px] uppercase tracking-[0.2em]">
           <div className="col-span-2 md:col-span-1 text-center">Hạng</div>
           <div className="col-span-6 md:col-span-7">Học sinh</div>
           <div className="col-span-2 text-center">Đề thi</div>
           <div className="col-span-2 text-center">Điểm TB</div>
        </div>

        <div className="divide-y divide-gray-100 dark:divide-gray-800 min-h-[400px]">
           {loading ? (
             <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                <Loader2 className="w-10 h-10 animate-spin mb-4" />
                <p className="font-bold uppercase tracking-widest text-xs">Đang tải dữ liệu Cloud...</p>
             </div>
           ) : leaders.length > 0 ? (
             leaders.map((user, idx) => (
               <div key={user.id} className={`grid grid-cols-12 gap-4 p-5 items-center ${user.isCurrent ? 'bg-blue-50/50 dark:bg-blue-900/10 border-l-4 border-blue-600' : ''}`}>
                  <div className="col-span-2 md:col-span-1 flex justify-center">
                     {idx < 3 ? <Medal className={`w-7 h-7 ${idx === 0 ? 'text-yellow-400' : idx === 1 ? 'text-gray-400' : 'text-amber-600'}`} /> : <span className="font-black text-gray-300 text-lg">#{idx + 1}</span>}
                  </div>
                  <div className="col-span-6 md:col-span-7 flex items-center gap-4">
                     <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${user.color}`}>
                        <User className="w-5 h-5" />
                     </div>
                     <p className={`font-black tracking-tight ${user.isCurrent ? 'text-blue-600 dark:text-blue-400' : ''}`}>{user.name}</p>
                  </div>
                  <div className="col-span-2 text-center font-black text-gray-500">{user.tests}</div>
                  <div className="col-span-2 text-center">
                     <div className={`inline-block px-3 py-1 rounded-xl font-black text-xs ${user.isCurrent ? 'bg-blue-600 text-white' : 'bg-green-100 text-green-700'}`}>
                        {user.score.toFixed(1)}
                     </div>
                  </div>
               </div>
             ))
           ) : (
             <div className="text-center py-20 text-gray-400">Chưa có ai tham gia thi trên máy chủ.</div>
           )}
        </div>
      </div>
    </div>
  );
};