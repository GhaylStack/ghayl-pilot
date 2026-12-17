import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  ArrowUp,
  ArrowDown,
  Plus,
  X,
  BookOpen,
  CircleAlert,
  Eye,
  Files,
  Keyboard,
  ListOrdered,
  LockKeyhole,
  Monitor,
  Pencil,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/auth/use-auth";
import { PageHero, ToneIconTile } from "@/components/list";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { appendCommand, previewSequence, rehearse, searchCommands } from "./sequence.mjs";

const errors = {
  empty: "pilot.empty",
  invalid: "pilot.invalid",
  "too-long": "pilot.tooLong",
  "too-many": "pilot.tooMany",
} as const;

export function PilotPage() {
  const { user, permissionsHydrated, impersonation } = useAuth();
  const { t } = useTranslation("common");

  if (!permissionsHydrated) {
    return (
      <div role="status" aria-busy="true" className="space-y-5">
        <span className="sr-only">{t("pilot.loading")}</span>
        <Skeleton className="h-36 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
    );
  }
  if (!user?.permissions.includes("Permissions.Dashboard.View")) {
    return (
      <Card role="alert" data-testid="pilot-denied" className="flex-row items-center gap-3 p-5">
        <ToneIconTile icon={LockKeyhole} tone="warning" />
        <p className="text-sm">{t("pilot.denied")}</p>
      </Card>
    );
  }

  // Remount the in-memory editor if a tenant, subject or impersonation changes.
  const scope = JSON.stringify([user.tenant, user.id, impersonation?.actorTenant, impersonation?.actorUserId]);
  return <PilotWorkspace key={scope} tenant={user.tenant} />;
}

function PilotWorkspace({ tenant }: { tenant?: string }) {
  const { t, i18n } = useTranslation("common");
  const language = i18n.resolvedLanguage?.startsWith("ar") ? "ar" : "en";
  const editor = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [result, setResult] = useState<ReturnType<typeof previewSequence> | null>(null);
  const [query, setQuery] = useState("");
  const matches = searchCommands(query);
  const frames = result?.status === "ready" ? rehearse(text) : [];
  const blocked = result?.status === "blocked";
  const samples = [
    { title: t("pilot.read"), input: t("pilot.sampleRead"), icon: BookOpen },
    { title: t("pilot.files"), input: t("pilot.sampleFiles"), icon: Files },
    { title: t("pilot.tabs"), input: t("pilot.sampleTabs"), icon: Monitor },
  ];

  function illustration(index: number) {
    const frame = frames[index];
    if (!frame || frame.app !== "browser") return null;
    return t("pilot.frame", { tab: frame.tab + 1, zoom: frame.zoom, position: frame.position });
  }

  function preview(value: string) {
    setText(value);
    setResult(previewSequence(value));
  }

  function revise(index: number, direction: -1 | 0 | 1) {
    if (result?.status !== "ready") return;
    const lines = result.steps.map((step) => step.text);
    const [line] = lines.splice(index, 1);
    if (direction) lines.splice(index + direction, 0, line);
    if (lines.length) preview(lines.join("\n"));
    else edit("");
    editor.current?.focus();
  }

  function edit(value: string) {
    setText(value);
    setResult(null);
  }

  return (
    <div className="space-y-5">
      <PageHero
        eyebrow={t("brand.dashboard")}
        tenant={tenant}
        title={t("nav.pilot")}
        subtitle={t("pilot.intro")}
        actions={
          <span className="inline-flex items-center gap-2 rounded-full bg-[var(--color-primary-soft)] px-3 py-1.5 text-xs font-medium text-[var(--color-primary)]">
            <ShieldCheck aria-hidden className="size-4" />
            {t("pilot.local")}
          </span>
        }
      />
      <div className="grid min-w-0 gap-5 lg:grid-cols-2 lg:items-start">
        <Card className="min-w-0 rounded-xl">
          <CardHeader className="gap-3 px-4 pt-5 sm:px-6 sm:pt-6">
            <div className="flex items-center gap-3">
              <ToneIconTile icon={Keyboard} size="md" />
              <label className="font-display text-lg font-semibold" htmlFor="pilot-command">
                {t("pilot.commands")}
              </label>
            </div>
            <CardDescription id="pilot-limit">{t("pilot.limit")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 px-4 sm:px-6">
            <form
              autoComplete="off"
              className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                preview(text);
              }}
            >
              <textarea
                data-testid="pilot-command"
                id="pilot-command"
                ref={editor}
                dir="auto"
                rows={5}
                value={text}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                placeholder={t("pilot.placeholder")}
                aria-invalid={blocked}
                aria-describedby={blocked ? "pilot-limit pilot-error" : "pilot-limit"}
                className="block min-h-40 w-full resize-y rounded-lg border border-[var(--color-input)] bg-[var(--color-background)] px-4 py-3 text-base leading-7 text-[var(--color-foreground)] outline-none placeholder:text-[var(--color-muted-foreground)] focus-visible:ring-2 focus-visible:ring-[var(--color-ring)] aria-invalid:border-[var(--color-destructive)]"
                onChange={(event) => edit(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    preview(text);
                  }
                }}
              />
              {result?.status === "blocked" && (
                <p id="pilot-error" data-testid="pilot-blocked" role="alert" className="flex items-start gap-2 text-sm leading-relaxed text-[var(--color-destructive)]">
                  <CircleAlert aria-hidden className="mt-1 size-4 shrink-0" />
                  {t(errors[result.reason], { line: result.line })}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" size="lg" data-testid="pilot-preview" aria-keyshortcuts="Control+Enter Meta+Enter">
                  <Eye aria-hidden />
                  {t("pilot.preview")}
                </Button>
                <Button
                  variant="ghost"
                  type="button"
                  data-testid="pilot-reset"
                  disabled={!text && !result}
                  onClick={() => {
                    edit("");
                    setQuery("");
                    editor.current?.focus();
                  }}
                >
                  <RotateCcw aria-hidden />
                  {t("pilot.reset")}
                </Button>
              </div>
            </form>
            <section className="space-y-2">
              <label htmlFor="pilot-search" className="block text-sm font-medium">{t("pilot.library")}</label>
              <input
                id="pilot-search"
                data-testid="pilot-search"
                type="search"
                dir="auto"
                autoComplete="off"
                spellCheck={false}
                value={query}
                placeholder={t("pilot.search")}
                onChange={(event) => setQuery(event.target.value)}
                className="w-full rounded-lg border border-[var(--color-input)] bg-[var(--color-background)] px-3 py-2 text-sm"
              />
              <div className="flex flex-wrap gap-2">
                {matches.map((entry) => {
                  const next = appendCommand(text, entry[language]);
                  return (
                    <Button
                      type="button"
                      key={entry.en}
                      data-testid="pilot-add"
                      variant="outline"
                      size="sm"
                      disabled={!next}
                      onClick={() => {
                        if (next) preview(next);
                        editor.current?.focus();
                      }}
                    >
                      <Plus aria-hidden />
                      {entry[language]}
                    </Button>
                  );
                })}
              </div>
              <p role="status" className="text-xs text-[var(--color-muted-foreground)]">
                {!matches.length ? t("pilot.noMatch") : !appendCommand(text, "zoom in") ? t("pilot.limitHint") : null}
              </p>
            </section>
            <p className="border-t border-[var(--color-border)] pt-4 text-xs leading-relaxed text-[var(--color-muted-foreground)]">
              {t("pilot.privacy")}
            </p>
          </CardContent>
        </Card>

        <Card className="min-w-0 rounded-xl" aria-live="polite" aria-atomic="true">
          {result?.status === "ready" ? (
            <>
              <CardHeader className="gap-3 px-4 pt-5 sm:px-6 sm:pt-6">
                <div className="flex items-center gap-3">
                  <ToneIconTile icon={ListOrdered} size="md" tone="success" />
                  <h2 className="font-display text-lg font-semibold">{t("pilot.guide")}</h2>
                </div>
                <CardDescription>{t("pilot.guideHint")}</CardDescription>
              </CardHeader>
              <CardContent className="px-4 sm:px-6">
                <ol data-testid="pilot-result" className="divide-y divide-[var(--color-border)]">
                  {result.steps.map(({ plan }, index) => (
                    <li data-testid="pilot-step" key={index} className="flex items-start gap-3 py-4">
                      <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--color-primary-soft)] text-sm font-semibold tabular-nums text-[var(--color-primary)]">
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-medium leading-7">{plan.summary[language]}</h3>
                        <p className="mt-1 text-sm leading-relaxed text-[var(--color-muted-foreground)]">
                          {plan.guide[language]}
                        </p>
                        <p data-testid="pilot-frame" className="mt-2 text-xs text-[var(--color-primary)]">{illustration(index)}</p>
                        <div className="mt-2 flex gap-1">
                          <Button type="button" variant="ghost" size="sm" disabled={!index}
                            aria-label={t("pilot.up", { step: index + 1 })} onClick={() => revise(index, -1)}>
                            <ArrowUp aria-hidden />
                          </Button>
                          <Button type="button" variant="ghost" size="sm" disabled={index === result.steps.length - 1}
                            aria-label={t("pilot.down", { step: index + 1 })} onClick={() => revise(index, 1)}>
                            <ArrowDown aria-hidden />
                          </Button>
                          <Button type="button" variant="ghost" size="sm"
                            aria-label={t("pilot.remove", { step: index + 1 })} onClick={() => revise(index, 0)}>
                            <X aria-hidden />
                          </Button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setResult(null);
                    editor.current?.focus();
                  }}
                >
                  <Pencil aria-hidden />
                  {t("pilot.edit")}
                </Button>
              </CardContent>
            </>
          ) : (
            <>
              <CardHeader className="gap-3 px-4 pt-5 sm:px-6 sm:pt-6">
                <div className="flex items-center gap-3">
                  <ToneIconTile icon={BookOpen} size="md" tone="saffron" />
                  <h2 className="font-display text-lg font-semibold">{t("pilot.samples")}</h2>
                </div>
                <CardDescription>{t("pilot.sampleHint")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 px-4 sm:px-6">
                {samples.map(({ title, input, icon }) => (
                  <Button
                    key={title}
                    type="button"
                    variant="outline"
                    className="h-auto w-full justify-start gap-3 whitespace-normal rounded-lg py-3 text-start"
                    onClick={() => {
                      preview(input);
                      editor.current?.focus();
                    }}
                  >
                    <ToneIconTile icon={icon} size="md" tone="muted" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{title}</span>
                      <span className="mt-1 block text-xs font-normal leading-relaxed text-[var(--color-muted-foreground)]">
                        {input.split("\n").join(" · ")}
                      </span>
                    </span>
                    <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
                  </Button>
                ))}
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
