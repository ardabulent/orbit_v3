/**
 * Benzer soruların doğrulanması ve düzeltilmesi (2026-12-24).
 *
 * Kurum sahibi: öğrenciye "ikinci kontrol tutmadı" uyarısı gösterilmez;
 * yapay zekâ hatayı kendisi düzeltir. Bir soru:
 *   1. cevabı gösterilmeden ayrıca çözülür (kör çözüm);
 *   2. harf tutmazsa en çok 2 düzeltme turu: model soruyu, anahtarı ve kör
 *      çözümü birlikte görüp hatayı bulur; düzeltilen soru yeniden kör çözülür;
 *   3. yine tutmazsa o basamak BAŞTAN üretilir (kurum sahibinin seçimi;
 *      denetime takılırsa bir kez daha) ve kör çözülür; tutmazsa bir
 *      düzeltme turu daha;
 *   4. hâlâ tutmazsa ya da süre dolduysa o soru gösterilmez.
 * Kalite denetimine (`checkQuestion`) takılan soru da doğrudan 3. adıma gider.
 *
 * Model çağrısı dışarıdan verilir (`Ask`): sunucu fonksiyonu harcamayı yazar,
 * birim testi sahte modelle çalışır.
 */

import {
  checkQuestion,
  repairSystemPrompt,
  repairUserMessage,
  SIMILAR_STEPS,
  type SimilarPayload,
  type SimilarQuestion,
  type SimilarStep,
  SINGLE_QUESTION_JSON_SCHEMA,
  singleStepSystemPrompt,
  singleStepUserMessage,
} from "./aiSimilarQuestions.ts";
import {
  readVerifyAnswers,
  type VerifyAnswer,
  VERIFY_JSON_SCHEMA,
  VERIFY_SYSTEM_PROMPT,
  verifyUserMessage,
} from "./aiQuestionPool.ts";

export type AskFeature =
  "question_verify" | "question_repair" | "similar_questions";

export type AskRequest = {
  feature: AskFeature;
  system: string;
  user: string;
  schema: Record<string, unknown>;
};

/** Modeli çağırır, ayrıştırılmış JSON'u döner; hata fırlatabilir. */
export type Ask = (request: AskRequest) => Promise<unknown>;

export const REPAIR_ROUNDS = 2;

export type RepairOptions = {
  /** Bu andan sonra yeni çağrı başlatılmaz (ms, `now()` ile aynı ölçek). */
  deadline: number;
  now: () => number;
  /** Bu kayıt için daha önce verilen sorular (tekrarlanmasın). */
  previous?: string[];
  /** Reddedilen düzeltme/üretim çıktısının sebebi (loga yalnız kod yazılır). */
  onReject?: (stage: "repair" | "single", reason: string) => void;
};

const UNSOLVED: VerifyAnswer = { cozum: "", harf: "-" };

/** Kör çözüm; çağrı ya da biçim bozuksa null. */
export async function solveBlind(
  ask: Ask,
  sorular: SimilarQuestion[]
): Promise<VerifyAnswer[] | null> {
  try {
    const raw = await ask({
      feature: "question_verify",
      system: VERIFY_SYSTEM_PROMPT,
      user: verifyUserMessage(sorular),
      schema: VERIFY_JSON_SCHEMA as unknown as Record<string, unknown>,
    });
    return readVerifyAnswers(raw, sorular.length);
  } catch {
    return null;
  }
}

function firstQuestion(
  raw: unknown,
  basamak: SimilarStep
): SimilarQuestion | { reason: string } {
  const list = ((raw ?? {}) as Record<string, unknown>).sorular;
  if (!Array.isArray(list) || list.length !== 1) return { reason: "count" };
  const check = checkQuestion(list[0], basamak);
  return check.ok ? check.question : { reason: check.reason };
}

async function askOne(
  ask: Ask,
  request: AskRequest,
  basamak: SimilarStep,
  options: RepairOptions
): Promise<SimilarQuestion | null> {
  const stage = request.feature === "question_repair" ? "repair" : "single";
  try {
    const result = firstQuestion(await ask(request), basamak);
    if ("reason" in result) {
      options.onReject?.(stage, result.reason);
      return null;
    }
    return result;
  } catch {
    options.onReject?.(stage, "call_failed");
    return null;
  }
}

/** Kör çözüm tek soruyu tutturdu mu? Tutmadıysa kör çözümün cevabı da döner. */
async function confirm(
  ask: Ask,
  question: SimilarQuestion
): Promise<{ ok: boolean; second: VerifyAnswer }> {
  const answers = await solveBlind(ask, [question]);
  const second = answers?.[0] ?? UNSOLVED;
  return { ok: second.harf === question.dogru, second };
}

async function repairLoop(
  ask: Ask,
  question: SimilarQuestion,
  second: VerifyAnswer,
  rounds: number,
  options: RepairOptions
): Promise<SimilarQuestion | null> {
  let current = question;
  let other = second;
  for (let round = 0; round < rounds; round += 1) {
    if (options.now() >= options.deadline) return null;
    const fixed = await askOne(
      ask,
      {
        feature: "question_repair",
        system: repairSystemPrompt(current.basamak),
        user: repairUserMessage(current, other),
        schema: SINGLE_QUESTION_JSON_SCHEMA as unknown as Record<
          string,
          unknown
        >,
      },
      current.basamak,
      options
    );
    if (!fixed) continue;
    if (options.now() >= options.deadline) return null;
    const result = await confirm(ask, fixed);
    if (result.ok) return fixed;
    current = fixed;
    other = result.second;
  }
  return null;
}

/** Baştan üretim denetime takılırsa kaç kez denenir. */
export const REGENERATE_ATTEMPTS = 2;

async function regenerate(
  ask: Ask,
  payload: SimilarPayload,
  basamak: SimilarStep,
  options: RepairOptions
): Promise<SimilarQuestion | null> {
  let fresh: SimilarQuestion | null = null;
  for (let attempt = 0; attempt < REGENERATE_ATTEMPTS && !fresh; attempt += 1) {
    if (options.now() >= options.deadline) return null;
    fresh = await askOne(
      ask,
      {
        feature: "similar_questions",
        system: singleStepSystemPrompt(basamak),
        user: singleStepUserMessage(payload, basamak, options.previous ?? []),
        schema: SINGLE_QUESTION_JSON_SCHEMA as unknown as Record<
          string,
          unknown
        >,
      },
      basamak,
      options
    );
  }
  if (!fresh || options.now() >= options.deadline) return null;
  const result = await confirm(ask, fresh);
  if (result.ok) return fresh;
  return repairLoop(ask, fresh, result.second, 1, options);
}

/**
 * Üç basamağın her biri için ya kalite denetiminden geçmiş soru ya da null
 * (denetime takıldı) alır; doğrulanmış soruları basamak sırasıyla döner.
 * Gösterilemeyen basamaklar `dropped` içinde.
 */
export async function verifyAndRepair(
  ask: Ask,
  drafts: (SimilarQuestion | null)[],
  payload: SimilarPayload,
  options: RepairOptions
): Promise<{ accepted: SimilarQuestion[]; dropped: SimilarStep[] }> {
  const ready = drafts.filter((q): q is SimilarQuestion => q !== null);
  let answers: VerifyAnswer[] | null = null;
  if (ready.length > 0) {
    answers = await solveBlind(ask, ready);
    // Kör çözüm çağrısı düştüyse bir kez daha; yine olmazsa her soru
    // "çözülemedi" sayılır ve düzeltme turuna girer.
    if (!answers && options.now() < options.deadline) {
      answers = await solveBlind(ask, ready);
    }
  }
  const answerOf = new Map<SimilarQuestion, VerifyAnswer>(
    ready.map((q, index) => [q, answers?.[index] ?? UNSOLVED])
  );

  const results = await Promise.all(
    SIMILAR_STEPS.map(async (basamak, index) => {
      const draft = drafts[index] ?? null;
      if (draft) {
        const second = answerOf.get(draft) ?? UNSOLVED;
        if (second.harf === draft.dogru) return draft;
        const fixed = await repairLoop(
          ask,
          draft,
          second,
          REPAIR_ROUNDS,
          options
        );
        if (fixed) return fixed;
      }
      return regenerate(ask, payload, basamak, options);
    })
  );

  return {
    accepted: results.filter((q): q is SimilarQuestion => q !== null),
    dropped: SIMILAR_STEPS.filter((_, index) => results[index] === null),
  };
}

/**
 * Modelin üç soruluk çıktısını basamak basamak denetler: geçen soru kalır,
 * takılan basamak null olur (baştan üretilecek). Biçim tümden bozuksa üçü de
 * null.
 */
export function draftsFrom(raw: unknown): {
  drafts: (SimilarQuestion | null)[];
  reasons: string[];
} {
  const list = ((raw ?? {}) as Record<string, unknown>).sorular;
  const reasons: string[] = [];
  const drafts = SIMILAR_STEPS.map((basamak, index) => {
    const item = Array.isArray(list) ? list[index] : undefined;
    const check = checkQuestion(item, basamak);
    if (check.ok) return check.question;
    reasons.push(check.reason);
    return null;
  });
  return { drafts, reasons };
}
