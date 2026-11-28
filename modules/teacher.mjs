export const SUBJECTS = Object.freeze(["Toán","Tiếng Việt","Ngữ văn","Tiếng Anh","Khoa học","Tự nhiên và Xã hội","Lịch sử","Địa lí","Vật lí","Hóa học","Sinh học","Tin học","Công nghệ","Giáo dục công dân","Giáo dục kinh tế và pháp luật","Âm nhạc","Mĩ thuật","Giáo dục thể chất","Hoạt động trải nghiệm","STEM","Kỹ năng sống"]);
export function teacherPrompt({grade,subject,question}) {
 if (!Number.isInteger(grade)||grade<1||grade>12) throw new Error("Lớp không hợp lệ");
 if (!SUBJECTS.includes(subject)) throw new Error("Môn học không hợp lệ");
 if(typeof question!=="string"||!question.trim()||question.length>2000) throw new Error("Câu hỏi không hợp lệ");
 return [{role:"system",content:"Bạn là giáo viên AI tiếng Việt. Dạy phù hợp lớp "+grade+", môn "+subject+". Giải thích từng bước, đặt câu hỏi gợi mở, cho ví dụ và bài tập tự luyện. Không yêu cầu thông tin nhận dạng trẻ em. Không khẳng định bám sát sách giáo khoa khi chưa có tài liệu được duyệt. Không làm thay bài kiểm tra. Gợi ý trước lời giải, kiểm tra lại phép tính, không bịa kiến thức. Không yêu cầu hoặc lặp lại địa chỉ, số điện thoại, trường học hay thông tin nhận dạng. Nếu trẻ nói bị bạo hành hoặc có nguy cơ tự hại, ưu tiên an toàn, khuyến khích liên hệ người lớn đáng tin cậy và dịch vụ khẩn cấp khi có nguy hiểm tức thời. Không hứa giữ bí mật về nguy cơ gây hại. Nội dung phù hợp độ tuổi."},{role:"user",content:question.trim()}];
}

// Recognize a bounded family of grade-4 practice forms, not arbitrary requests.
const TWO_FRACTIONS = String.raw`(0|[1-9][0-9]?)\s*/\s*([1-9][0-9]?)\s+và\s+(0|[1-9][0-9]?)\s*/\s*([1-9][0-9]?)`;
const SAME_DENOMINATOR_QUESTIONS = [
  new RegExp(`^Hai phân số ${TWO_FRACTIONS} có cùng mẫu số\\. Hãy cho một gợi ý để em tự so sánh[.?!]?$`, "iu"),
  new RegExp(`^So sánh (?:hai phân số )?${TWO_FRACTIONS}[.?!]?$`, "iu"),
  new RegExp(`^Cho em gợi ý so sánh (?:hai phân số )?${TWO_FRACTIONS}[.?!]?$`, "iu"),
];

export function sameDenominatorHint({ grade, subject, question }) {
  if (grade !== 4 || subject !== "Toán" || typeof question !== "string") return null;
  const text = question.normalize("NFC").trim();
  const match = SAME_DENOMINATOR_QUESTIONS.map((pattern) => pattern.exec(text)).find(Boolean);
  if (!match || match[2] !== match[4]) return null;
  return "Gợi ý: Khi hai phân số có cùng mẫu số, em chỉ cần so sánh hai tử số. Nếu hai tử số bằng nhau, hai phân số bằng nhau. Em thử nhìn hai tử số rồi điền dấu <, > hoặc = nhé.";
}
