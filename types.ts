
export type QuestionType = 'MULTIPLE_CHOICE' | 'TRUE_FALSE';
export type ExamStatus = 'draft' | 'published' | 'archived';

export interface Question {
  id: string;
  type: QuestionType;
  text: string;
  imageUrl?: string; // Lưu trữ base64 hoặc URL ảnh minh họa
  options: string[]; 
  correctAnswerIndex?: number; 
  correctAnswerBooleans?: boolean[]; 
  explanation?: string;
}

export interface Exam {
  id: string;
  title: string;
  description: string;
  createdAt: number;
  questions: Question[];
  durationMinutes: number;
  status: ExamStatus;
  accessKey: string;
  expiresAt?: number; // timestamp
}

export interface ExamSubmission {
  id: string;
  examId: string;
  examTitle: string;
  studentName: string;
  score: number;
  totalQuestions: number;
  submittedAt: number;
}

export enum ViewState {
  DASHBOARD = 'DASHBOARD',
  CREATE_EXAM = 'CREATE_EXAM',
  TAKE_EXAM = 'TAKE_EXAM',
  LEADERBOARD = 'LEADERBOARD',
  RESULT_VIEW = 'RESULT_VIEW'
}