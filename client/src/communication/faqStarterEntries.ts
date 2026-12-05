import type { FaqEntryInput } from "./faqService";

/**
 * "Hazır sorularla başla" (U6, karar 2026-12-05). Dershanelerde sık sorulan
 * sorular, okurları işaretli ama CEVAPSIZ ve TASLAK olarak eklenir: cevabı
 * kurum kendine göre yazar ve yayına alır. Hazır cevap yok; genel bir cevap
 * kuruma uymayabilir ve veliye yanlış bilgi gider (eski 4.13 ilkesi).
 */
const STUDENTS_AND_GUARDIANS = {
  students: true,
  guardians: true,
  teachers: false,
};
const GUARDIANS = { students: false, guardians: true, teachers: false };
const TEACHERS = { students: false, guardians: false, teachers: true };

const draft = (
  category: FaqEntryInput["category"],
  question: string,
  audience: FaqEntryInput["audience"],
  sortOrder: number
): FaqEntryInput => ({
  category,
  question,
  answer: "",
  audience,
  isPublished: false,
  sortOrder,
});

export const FAQ_STARTER_ENTRIES: readonly FaqEntryInput[] = [
  draft(
    "registration",
    "Kayıt yenileme ne zaman ve nasıl yapılır?",
    GUARDIANS,
    10
  ),
  draft(
    "registration",
    "Sınıf ya da şube değişikliği yapılabilir mi?",
    STUDENTS_AND_GUARDIANS,
    20
  ),
  draft(
    "payment",
    "Taksit tutarımı ve tarihlerimi nereden görebilirim?",
    GUARDIANS,
    10
  ),
  draft("payment", "Ödemeyi hangi yollarla yapabilirim?", GUARDIANS, 20),
  draft(
    "lessons",
    "Kaçırdığım dersin telafisi nasıl yapılır?",
    STUDENTS_AND_GUARDIANS,
    10
  ),
  draft("lessons", "Devamsızlık hakkım ne kadar?", STUDENTS_AND_GUARDIANS, 20),
  draft(
    "lessons",
    "Ders programı değişince nasıl haberim olur?",
    STUDENTS_AND_GUARDIANS,
    30
  ),
  draft(
    "exams",
    "Deneme sınavı sonuçları ne zaman açıklanır?",
    STUDENTS_AND_GUARDIANS,
    10
  ),
  draft(
    "exams",
    "Kaçırdığım denemeye sonradan girebilir miyim?",
    STUDENTS_AND_GUARDIANS,
    20
  ),
  draft("other", "Kuruma nasıl ulaşabilirim?", STUDENTS_AND_GUARDIANS, 10),
  draft("other", "İzin ya da rapor bildirimini nasıl yaparım?", TEACHERS, 20),
];
