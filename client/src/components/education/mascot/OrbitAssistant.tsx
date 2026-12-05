import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/useAuth";
import type { EducationRole } from "@/components/educationAccess";
import { isDemoMode } from "@/auth/runtime";
import {
  communicationKeys,
  useFaqEntries,
  useIncomingQuestions,
  useUnreadNotifications,
} from "@/communication/communicationQueries";
import { markNotificationsRead } from "@/communication/notificationService";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { FaqEditor } from "./FaqEditor";
import { FaqReader } from "./FaqReader";
import { IncomingQuestions } from "./IncomingQuestions";
import { listenMascotOpen } from "./mascotEvents";
import {
  MASCOT_TAB_LABELS,
  canAskQuestions,
  mascotTabs,
  receivesQuestions,
  type MascotTab,
} from "./mascotTabs";
import { MyQuestions } from "./MyQuestions";
import { OrbitMascot } from "./OrbitMascot";
import { QuestionForm } from "./QuestionForm";

/**
 * Maskot (U6): her sekmede sağ altta yuvarlak düğme; tıklanınca panel.
 * Telefonda alt menünün üstünde durur ve panel tam ekran açılır;
 * bilgisayarda sağdan dar bir çekmecedir.
 *
 * Nokta: soru alana cevap bekleyen soru, sorana okunmamış cevap bildirimi.
 * Soru/cevap bildirimine tıklanınca zil maskotu açar (`mascotEvents`).
 */
export function OrbitAssistant({ hasBottomNav }: { hasBottomNav: boolean }) {
  const { identity } = useAuth();
  const queryClient = useQueryClient();
  const membership = identity?.membership ?? null;
  const [open, setOpen] = useState(false);
  const [chosenTab, setChosenTab] = useState<MascotTab | null>(null);
  const [askText, setAskText] = useState("");
  const role = membership?.role ?? null;
  const orgWide = membership?.orgWide ?? false;
  const receives =
    role !== null && !isDemoMode && receivesQuestions(role, orgWide);
  const asks = role !== null && !isDemoMode && canAskQuestions(role);
  const incoming = useIncomingQuestions({ enabled: receives });
  const unread = useUnreadNotifications();

  useEffect(
    () =>
      listenMascotOpen(target => {
        setChosenTab(target);
        setOpen(true);
      }),
    []
  );

  const unreadAnswers = asks
    ? (unread.data?.rows ?? []).filter(row => row.kind === "answer")
    : [];
  const waiting = receives
    ? (incoming.data ?? []).filter(question => !question.answeredAt).length
    : 0;
  const hasDot = waiting > 0 || unreadAnswers.length > 0;

  if (!membership || !role) return null;
  const tabs = mascotTabs(role, orgWide);
  const tab = chosenTab && tabs.includes(chosenTab) ? chosenTab : tabs[0];

  // "Sorularım" açıldıysa cevap bildirimleri görülmüş sayılır.
  const showTab = (next: MascotTab) => {
    setChosenTab(next);
    if (next === "mine" && unreadAnswers.length > 0) {
      markNotificationsRead(unreadAnswers.map(row => row.id))
        .then(() =>
          queryClient.invalidateQueries({ queryKey: communicationKeys.all })
        )
        .catch((err: unknown) => {
          console.warn("[maskot] cevap bildirimi okundu sayılamadı", err);
        });
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          if (tab === "mine") showTab("mine");
        }}
        aria-label={
          hasDot
            ? "Yardım: sık sorulan sorular ve sorular (yeni var)"
            : "Yardım: sık sorulan sorular ve sorular"
        }
        className={`fixed right-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-white shadow-lg ring-1 ring-slate-200 transition hover:scale-105 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 dark:bg-slate-800 dark:ring-slate-700 lg:bottom-6 lg:right-6 ${
          hasBottomNav
            ? "bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))]"
            : "bottom-4"
        }`}
      >
        <OrbitMascot className="h-11 w-11" />
        {hasDot ? (
          <span
            aria-hidden
            className="absolute right-0.5 top-0.5 h-3.5 w-3.5 rounded-full bg-rose-500 ring-2 ring-white"
          />
        ) : null}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="inset-0 left-0 top-0 flex h-[100dvh] max-h-none w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none p-0 sm:left-auto sm:right-0 sm:max-w-[420px] sm:border-y-0 sm:border-r-0">
          <header className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 pr-12">
            <OrbitMascot className="h-10 w-10 shrink-0" />
            <div className="min-w-0">
              <DialogTitle className="text-[15px] font-bold text-slate-900">
                Nasıl yardımcı olabilirim?
              </DialogTitle>
              <DialogDescription className="text-[12px] text-slate-500">
                {membership.organizationName}
              </DialogDescription>
            </div>
          </header>

          {tabs.length > 1 ? (
            <nav
              className="flex gap-1 border-b border-slate-200 px-3"
              aria-label="Yardım bölümleri"
            >
              {tabs.map(item => (
                <button
                  key={item}
                  type="button"
                  onClick={() => showTab(item)}
                  aria-current={item === tab ? "page" : undefined}
                  // Seçili çizgi kenarlık değil gölge: katmansız `*{border-color}`
                  // kuralı (#570) kenarlık rengini eziyordu, seçili sekme
                  // ayırt edilmiyordu.
                  className={`border-0 px-2.5 py-2.5 text-[12px] font-bold ${
                    item === tab
                      ? "text-slate-900 shadow-[inset_0_-2px_0_currentColor]"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {MASCOT_TAB_LABELS[item]}
                  {item === "incoming" && waiting > 0 ? (
                    <span className="ml-1 rounded-full bg-rose-500 px-1.5 text-[10px] text-white">
                      {waiting}
                    </span>
                  ) : null}
                </button>
              ))}
            </nav>
          ) : null}

          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            {tabs.length === 1 ? (
              <h2 className="mb-3 text-[13px] font-bold text-slate-800">
                {MASCOT_TAB_LABELS[tab]}
              </h2>
            ) : null}
            {isDemoMode ? (
              <p className="rounded-xl bg-slate-50 px-4 py-6 text-center text-[13px] text-slate-500">
                Demo modunda sık sorulan sorular ve sorular yok; gerçek kurum
                kayıtlarıyla çalışır.
              </p>
            ) : tab === "ask" ? (
              <QuestionForm
                key={askText}
                initialText={askText}
                onSent={() => {
                  setAskText("");
                  showTab("mine");
                }}
              />
            ) : tab === "mine" ? (
              <MyQuestions />
            ) : tab === "incoming" ? (
              <IncomingQuestions isOrgAdmin={orgWide && role === "admin"} />
            ) : (
              <FaqTab
                tab={tab}
                organizationId={membership.organizationId}
                role={role}
                onAsk={
                  asks
                    ? text => {
                        setAskText(text);
                        showTab("ask");
                      }
                    : undefined
                }
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function FaqTab({
  tab,
  organizationId,
  role,
  onAsk,
}: {
  tab: MascotTab;
  organizationId: string;
  role: EducationRole;
  onAsk?: (text: string) => void;
}) {
  const queryClient = useQueryClient();
  const query = useFaqEntries();

  if (query.isPending) {
    return (
      <p role="status" className="text-[12px] text-slate-400">
        Yükleniyor…
      </p>
    );
  }
  if (query.isError) {
    return (
      <div
        role="alert"
        className="rounded-xl bg-rose-50 px-4 py-3 text-[12px] text-rose-700"
      >
        Sık sorulan sorular alınamadı: {query.error.message}{" "}
        <button
          type="button"
          onClick={() => void query.refetch()}
          className="font-bold underline"
        >
          Yeniden dene
        </button>
      </div>
    );
  }
  if (tab === "faq-edit") {
    return (
      <FaqEditor
        entries={query.data}
        organizationId={organizationId}
        onChanged={() =>
          queryClient.invalidateQueries({
            queryKey: communicationKeys.faq(organizationId),
          })
        }
      />
    );
  }
  return <FaqReader entries={query.data} role={role} onAsk={onAsk} />;
}
