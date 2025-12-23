
import { GoogleGenAI, Type } from "@google/genai";
import { Question } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

interface ParseInput {
  text?: string;
  fileData?: string; // base64 string
  mimeType?: string;
}

export const parseExamFromText = async (input: ParseInput): Promise<Question[]> => {
  const modelId = "gemini-3-flash-preview";
  const parts: any[] = [];

  if (input.fileData && input.mimeType) {
    parts.push({
      inlineData: {
        data: input.fileData,
        mimeType: input.mimeType
      }
    });
  }

  let promptText = `Bạn là một hệ thống số hóa đề thi chuyên nghiệp.
  NHIỆM VỤ: Trích xuất TOÀN BỘ (100%) các câu hỏi từ tài liệu này sang định dạng JSON.
  
  QUY TẮC QUÉT DỮ LIỆU:
  1. QUÉT TỪ ĐẦU ĐẾN CUỐI: Không được bỏ sót câu nào.
  2. NHẬN DIỆN HÌNH ẢNH: Nếu một câu hỏi có kèm hình vẽ (đồ thị, sơ đồ hóa học, hình học), hãy trích xuất nội dung văn bản của câu hỏi và ghi chú vào trường text là "(Câu hỏi có hình minh họa)". 
  3. DẠNG ĐÚNG/SAI: Nhận diện định dạng Đúng/Sai (type: "TRUE_FALSE").
  4. ĐÁP ÁN: Tìm đáp án đúng để điền chính xác.
  5. ĐẢM BẢO SỐ LƯỢNG: Trả về đầy đủ số lượng câu hỏi có trong đề.

  ĐỊNH DẠNG JSON YÊU CẦU:
  [
    {
      "text": "Nội dung câu hỏi",
      "type": "MULTIPLE_CHOICE" | "TRUE_FALSE",
      "options": ["A", "B", "C", "D"],
      "correctAnswerIndex": number,
      "correctAnswerBooleans": [boolean, boolean, boolean, boolean],
      "explanation": "Giải thích chi tiết"
    }
  ]`;

  if (input.text) {
    promptText += `\n\nNỘI DUNG ĐỀ THI DƯỚI ĐÂY:\n${input.text}`;
  }

  parts.push({ text: promptText });

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: { parts },
      config: {
        thinkingConfig: { thinkingBudget: 2000 }, 
        systemInstruction: "Bạn là một máy trích xuất dữ liệu chính xác. Chỉ trả về JSON nguyên bản.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              text: { type: Type.STRING },
              type: { type: Type.STRING, enum: ["MULTIPLE_CHOICE", "TRUE_FALSE"] },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctAnswerIndex: { type: Type.INTEGER },
              correctAnswerBooleans: { type: Type.ARRAY, items: { type: Type.BOOLEAN } },
              explanation: { type: Type.STRING }
            },
            required: ["text", "type", "options"]
          }
        }
      }
    });

    const rawText = response.text || "[]";
    const cleanJson = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
    const parsedData = JSON.parse(cleanJson);
    
    return parsedData.map((q: any, index: number) => ({
      ...q,
      id: `q-${Date.now()}-${index}`,
      type: q.type || 'MULTIPLE_CHOICE',
      options: (q.options && q.options.length >= 4) ? q.options.slice(0, 4) : ["", "", "", ""],
      correctAnswerIndex: q.correctAnswerIndex ?? 0,
      correctAnswerBooleans: q.correctAnswerBooleans ?? [true, false, true, false],
      explanation: q.explanation || "Chưa có lời giải chi tiết."
    }));
  } catch (e) {
    console.error("Lỗi trích xuất đề thi:", e);
    return [];
  }
};

export const getAIExplanation = async (question: Question, userSelection: any): Promise<string> => {
  const modelId = "gemini-3-flash-preview";
  let prompt = `Câu hỏi: ${question.text}\nLoại: ${question.type}\n`;

  if (question.type === 'MULTIPLE_CHOICE') {
    const correctVal = question.options[question.correctAnswerIndex!];
    const userVal = question.options[userSelection as number] || "Chưa chọn";
    prompt += `Học sinh chọn: ${userVal}. Đáp án đúng: ${correctVal}. Giải thích chi tiết.`;
  } else {
    prompt += `Các ý: ${question.options.join(' | ')}\nĐáp án Đúng/Sai: ${question.correctAnswerBooleans?.map(b => b ? 'Đúng' : 'Sai').join(', ')}.`;
  }

  try {
    const response = await ai.models.generateContent({
      model: modelId,
      contents: prompt,
      config: { 
        thinkingConfig: { thinkingBudget: 500 },
        systemInstruction: "Bạn là giáo viên giải đề thi chuyên nghiệp. Giải thích ngắn gọn, dễ hiểu." 
      }
    });
    return response.text || "AI không thể tạo lời giải.";
  } catch (e) {
    return "Lỗi kết nối AI.";
  }
};