import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  FORM_INPUT,
  FORM_TEXTAREA,
  FormField,
  FormFooter,
  FormStep,
  PRIMARY_BUTTON,
} from "../FormLayout";
import { educationKeys } from "@/education/educationQueries";
import {
  createFeedPost,
  updateFeedPost,
  type FeedPost,
  FEED_AUDIENCE_LABELS,
  FEED_KIND_LABELS,
  type FeedAudience,
  type FeedKind,
} from "@/education/feedService";
import type { Role } from "../types";
import { useWritableClasses } from "../teachingScopeContext";
import { useSubmissionKey } from "@/lib/submissionKey";
import { ChoiceSelect } from "@/components/ChoiceSelect";
import { DateField } from "@/components/DateField";

export type FeedPostFormDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  role: Role;
  classes: { id: string; name: string }[];
  /** Kurum geneli duyuru yazabilir mi: yönetici ya da Y3a duyuru görevlisi. Yalnız deneyim; karar kurallarda. */
  canPostToInstitution?: boolean;
  post?: FeedPost | null;
  onDone?: () => void;
};

export function FeedPostFormDialog({
  open,
  onOpenChange,
  organizationId,
  role,
  classes: allClasses,
  canPostToInstitution = role === "admin",
  post,
  onDone,
}: FeedPostFormDialogProps) {
  // Y2: görevle görünen ama okutulmayan sınıfta yazma düğmesi yok (yalnız deneyim; karar kurallarda).
  const classes = useWritableClasses(allClasses);
  const queryClient = useQueryClient();
  // Çift kayıt engeli (R1b-2): aynı içerik yeniden gönderilirse aynı kimlik.
  const submission = useSubmissionKey();
  const isEditing = Boolean(post?.id);

  const [classId, setClassId] = useState<string>(() =>
    post
      ? (post.classId ?? "")
      : role === "teacher" && !canPostToInstitution
        ? (classes[0]?.id ?? "")
        : ""
  );
  const [title, setTitle] = useState<string>(() => post?.title ?? "");
  const [body, setBody] = useState<string>(() => post?.body ?? "");
  // Hedef kitle ve önemli (karar 2026-09-29). Veritabanı uygular; burada
  // yalnız seçilir.
  const [audience, setAudience] = useState<FeedAudience>(
    () => post?.audience ?? "all"
  );
  const [pinned, setPinned] = useState<boolean>(() => post?.pinned ?? false);
  // Tür ve gün (karar 2026-09-30): sınav duyurusu da burada yapılır; günü
  // olan duyuru Gün Planı takviminde görünür. Genel duyuruda gün isteğe
  // bağlıdır (4.11, 2026-11-30): verilirse o da takvime düşer.
  const [kind, setKind] = useState<FeedKind>(() => post?.kind ?? "general");
  const [eventDate, setEventDate] = useState<string>(
    () => post?.eventDate ?? ""
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!organizationId) return;

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Lütfen bir duyuru başlığı girin.");
      return;
    }

    // ⚠️ Öğretmen kurum geneli duyuru yazamaz (RLS 42501 engeller, UI seçenek vermez)
    if (role === "teacher" && !classId && !canPostToInstitution) {
      setError("Öğretmenler yalnızca okuttukları sınıflara duyuru yazabilir.");
      return;
    }

    if (kind !== "general" && !eventDate) {
      setError(
        `${FEED_KIND_LABELS[kind]} duyurusunun gününü seçin; takvimde o gün görünecek.`
      );
      return;
    }

    setLoading(true);
    setError(null);
    const dayOrNull = eventDate || null;

    try {
      if (isEditing && post?.id) {
        await updateFeedPost(organizationId, post.id, {
          classId: classId ? classId : null,
          title: trimmedTitle,
          body: body.trim() || null,
          audience,
          pinned,
          kind,
          eventDate: dayOrNull,
        });
        toast.success("Duyuru güncellendi", {
          description: `"${trimmedTitle}" başlıklı duyuru başarıyla güncellendi.`,
        });
      } else {
        const content = {
          organizationId,
          classId: classId ? classId : null,
          title: trimmedTitle,
          body: body.trim() || null,
          audience,
          pinned,
          kind,
          eventDate: dayOrNull,
        };
        await createFeedPost({ ...content, id: submission.idFor(content) });
        submission.settle();
        toast.success("Duyuru paylaşıldı", {
          description: `"${trimmedTitle}" başlıklı duyuru başarıyla yayınlandı.`,
        });
      }

      await queryClient.invalidateQueries({
        queryKey: educationKeys.feed(organizationId),
      });

      onOpenChange(false);
      onDone?.();
    } catch (err) {
      // 🔴 Hatayı servis çevirir, ekran yalnız taşır — ikinci kez çevirme (K-23)
      setError(
        err instanceof Error ? err.message : "Duyuru işlemi kaydedilemedi."
      );
    } finally {
      setLoading(false);
    }
  };

  const isTeacherWithoutClasses =
    role === "teacher" && classes.length === 0 && !canPostToInstitution;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-slate-50 sm:max-w-[620px]">
        <form onSubmit={handleSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>
              {isEditing ? "Duyuruyu Düzenle" : "Yeni Duyuru Paylaş"}
            </DialogTitle>
            <DialogDescription>
              {canPostToInstitution
                ? "Kurum geneline veya belirli bir sınıfa yönelik duyuru yayınlayın."
                : "Okuttuğunuz sınıflara yönelik günlük duyuru veya bilgilendirme paylaşın."}
            </DialogDescription>
          </DialogHeader>

          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[12px] font-bold text-rose-700"
            >
              {error}
            </div>
          ) : null}

          {isTeacherWithoutClasses ? (
            <div
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] font-bold text-amber-800"
            >
              Duyuru paylaşabilmek için atanmış olduğunuz en az bir sınıf
              bulunmalıdır.
            </div>
          ) : null}

          <FormStep
            step={1}
            title="Kime ve ne zaman"
            description="Duyurunun hedefi, kimlerin göreceği ve varsa takvim günü."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Duyuru hedefi">
                <ChoiceSelect
                  id="feed-target"
                  value={classId}
                  onChange={e => setClassId(e.target.value)}
                  disabled={loading || isTeacherWithoutClasses}
                  className={FORM_INPUT}
                >
                  {canPostToInstitution ? (
                    <option value="">Kurum Geneli (Tüm Sınıflar)</option>
                  ) : null}
                  {classes.map(cls => (
                    <option key={cls.id} value={cls.id}>
                      {cls.name} Sınıfı
                    </option>
                  ))}
                </ChoiceSelect>
              </FormField>
              <FormField label="Kimler görsün">
                <ChoiceSelect
                  id="feed-audience"
                  value={audience}
                  onChange={e => setAudience(e.target.value as FeedAudience)}
                  disabled={loading || isTeacherWithoutClasses}
                  className={FORM_INPUT}
                >
                  {(Object.keys(FEED_AUDIENCE_LABELS) as FeedAudience[]).map(
                    value => (
                      <option key={value} value={value}>
                        {FEED_AUDIENCE_LABELS[value]}
                      </option>
                    )
                  )}
                </ChoiceSelect>
              </FormField>
              <FormField label="Duyuru türü">
                <ChoiceSelect
                  id="feed-kind"
                  value={kind}
                  onChange={e => setKind(e.target.value as FeedKind)}
                  disabled={loading || isTeacherWithoutClasses}
                  className={FORM_INPUT}
                >
                  {(Object.keys(FEED_KIND_LABELS) as FeedKind[]).map(value => (
                    <option key={value} value={value}>
                      {FEED_KIND_LABELS[value]}
                    </option>
                  ))}
                </ChoiceSelect>
              </FormField>
              <FormField
                label={
                  kind === "general"
                    ? "Takvim günü (isteğe bağlı)"
                    : `${FEED_KIND_LABELS[kind]} günü`
                }
                hint={
                  kind === "general"
                    ? "Gün seçerseniz duyuru Gün Planı takviminde de görünür."
                    : "Bu gün Gün Planı takviminde görünür."
                }
              >
                <DateField
                  id="feed-event-date"
                  value={eventDate}
                  onChange={e => setEventDate(e.target.value)}
                  disabled={loading || isTeacherWithoutClasses}
                  className={FORM_INPUT}
                />
              </FormField>
            </div>
          </FormStep>

          <FormStep
            step={2}
            title="Duyuru"
            description="Başlık zorunlu; metin isteğe bağlı."
          >
            <FormField label={`Başlık * · ${title.length} / 200`}>
              <Input
                id="feed-title"
                value={title}
                onChange={e => setTitle(e.target.value)}
                maxLength={200}
                placeholder="Örn: Yarın yapılacak deneme sınavı hakkında"
                disabled={loading || isTeacherWithoutClasses}
                className={FORM_INPUT}
              />
            </FormField>
            <FormField label="Duyuru metni" hint="İsteğe bağlı.">
              <textarea
                id="feed-body"
                maxLength={5000}
                value={body}
                onChange={e => setBody(e.target.value)}
                rows={4}
                placeholder="Duyuru detaylarını buraya yazabilirsiniz..."
                disabled={loading || isTeacherWithoutClasses}
                className={FORM_TEXTAREA}
              />
            </FormField>
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2.5">
              <input
                type="checkbox"
                checked={pinned}
                onChange={e => setPinned(e.target.checked)}
                disabled={loading || isTeacherWithoutClasses}
                className="h-4 w-4 rounded border-slate-300"
              />
              <span className="text-[13px] font-semibold text-slate-700">
                Önemli — listenin üstünde dursun
              </span>
            </label>
          </FormStep>

          <FormFooter
            onCancel={() => onOpenChange(false)}
            cancelDisabled={loading}
          >
            <button
              type="submit"
              disabled={loading || isTeacherWithoutClasses}
              className={PRIMARY_BUTTON}
            >
              {loading
                ? "Kaydediliyor…"
                : isEditing
                  ? "Değişiklikleri Kaydet"
                  : "Duyuruyu Paylaş"}
            </button>
          </FormFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
