
import { createClient } from '@supabase/supabase-js';
import { Exam, ExamSubmission } from "../types";

// Thông tin lấy từ Project Settings > API trong Dashboard Supabase của bạn
// ID dự án của bạn là: wtbueltuvrmthbhsvaki
const SUPABASE_URL = "https://wtbueltuvrmthbhsvaki.supabase.co"; 
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind0YnVlbHR1dnJtdGhiaHN2YWtpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjY0MzE4MTEsImV4cCI6MjA4MjAwNzgxMX0.FVdZSAEyoPOJYGk-cfCJidDxHSfRJARDFYpIvq0qM64";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const syncExamToCloud = async (exam: Exam): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('exams')
      .insert([
        { 
          title: exam.title,
          description: exam.description,
          questions: exam.questions,
          duration_minutes: exam.durationMinutes,
          status: exam.status,
          access_key: exam.accessKey,
          expires_at: exam.expiresAt
        }
      ]);
    
    if (error) throw error;
    return true;
  } catch (e) {
    console.error("Supabase Save Error:", e);
    return false;
  }
};

export const deleteExamFromCloud = async (accessKey: string): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('exams')
      .delete()
      .eq('access_key', accessKey);
    
    if (error) throw error;
    return true;
  } catch (e) {
    console.error("Supabase Delete Error:", e);
    return false;
  }
};

export const fetchExamFromCloud = async (accessKey: string): Promise<Exam | null> => {
  try {
    const { data, error } = await supabase
      .from('exams')
      .select('*')
      .eq('access_key', accessKey.toUpperCase())
      .single();

    if (error || !data) return null;

    // Chuyển đổi định dạng từ Database về App Types
    return {
      id: data.id,
      title: data.title,
      description: data.description,
      questions: data.questions,
      durationMinutes: data.duration_minutes,
      status: data.status,
      accessKey: data.access_key,
      expiresAt: data.expires_at,
      createdAt: new Date(data.created_at).getTime()
    };
  } catch (e) {
    console.error("Supabase Fetch Error:", e);
    return null;
  }
};

export const syncSubmissionToCloud = async (submission: ExamSubmission): Promise<void> => {
  try {
    const { error } = await supabase
      .from('submissions')
      .insert([
        {
          exam_id: submission.examId,
          exam_title: submission.examTitle,
          student_name: submission.studentName,
          score: submission.score,
          total_questions: submission.totalQuestions
        }
      ]);
    if (error) throw error;
  } catch (e) {
    console.error("Supabase Submission Error:", e);
  }
};

export const fetchGlobalSubmissions = async (): Promise<ExamSubmission[]> => {
  try {
    const { data, error } = await supabase
      .from('submissions')
      .select('*')
      .order('submitted_at', { ascending: false })
      .limit(50);

    if (error) return [];
    
    return data.map(s => ({
      id: s.id,
      examId: s.exam_id,
      examTitle: s.exam_title,
      studentName: s.student_name,
      score: s.score,
      totalQuestions: s.total_questions,
      submittedAt: new Date(s.submitted_at).getTime()
    }));
  } catch (e) {
    return [];
  }
};
