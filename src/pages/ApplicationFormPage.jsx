import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Loader2, ChevronLeft, ChevronRight, Send, CheckCircle2, FileQuestion, Lock, ClipboardCheck, Clock, AlertCircle, Ban, LayoutList, Layers, RotateCcw, Timer, Bookmark, Download } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import ApplyField from '@/components/apply/ApplyField';
import ApplyReview, { formatAnswer } from '@/components/apply/ApplyReview';
import ApplyStepper from '@/components/apply/ApplyStepper';
import ApplyStatusScreen from '@/components/apply/ApplyStatusScreen';
import ApplyLogin from '@/components/apply/ApplyLogin';
import RespondingAs from '@/components/apply/RespondingAs';
import ApplyIntro from '@/components/apply/ApplyIntro';
import { getRetakeState } from '@/lib/applicationRetake';
import { runAIReview } from '@/lib/applicationAI';
import { evalShowIf, validateField, readPrefillParams } from '@/lib/formLogic';
import { isObjectId } from '@/lib/applicationSlug';
import { sendApplicationUpdateEmail } from '@/lib/userEmails';
const isEmpty = (a) => a === undefined || a === null || a === '' || (Array.isArray(a) && a.length === 0);

export default function ApplicationFormPage() {
  const { id } = useParams();
  const { user, isLoadingAuth } = useAuth();
  const { toast } = useToast();
  const submittingRef = useRef(false);
  const [loadError, setLoadError] = useState(false);
  const [app, setApp] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [settings, setSettings] = useState({});
  const [answers, setAnswers] = useState({});
  const [step, setStep] = useState(-1); // -1 intro, 0..n-1 questions, n review
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [myResponses, setMyResponses] = useState([]);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [blacklisted, setBlacklisted] = useState(false);
  const [forceSinglePage, setForceSinglePage] = useState(null);
  const [remainingSec, setRemainingSec] = useState(null);
  const [bookmarks, setBookmarks] = useState({});
  const retake = getRetakeState(settings, myResponses);

  const toggleBookmark = (qId) => {
    setBookmarks((prev) => ({ ...prev, [qId]: !prev[qId] }));
  };

  const downloadMyAnswers = () => {
    const lines = [
      `${app?.title || 'Application'} — Personal Copy`,
      `Applicant: ${user?.roblox_username || user?.data?.roblox_username || user?.email || 'Member'}`,
      `Date: ${new Date().toLocaleString()}`,
      '----------------------------------------',
      '',
      ...visibleQuestions
        .filter((q) => q.type !== 'section')
        .map((q, i) => `Q${i + 1}: ${q.text}\nAnswer: ${formatAnswer(q, answers[q.id]) || '(Not answered)'}\n`),
    ].join('\n');
    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(app?.slug || 'application').replace(/[^a-z0-9-_]/gi, '-')}-answers.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: 'Downloaded a copy of your answers' });
  };

  const loadApp = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      let a;
      if (!isObjectId(id)) {
        const slugPage = await base44.entities.Application.filter({ slug: id }, { limit: 1 });
        a = slugPage?.items?.[0];
      }
      if (!a) a = await base44.entities.Application.get(id);

      setApp(a);
      const s = JSON.parse(a.settings || '{}');
      const qs = JSON.parse(a.questions || '[]');
      setQuestions(s.shuffleQuestions ? [...qs].sort(() => Math.random() - 0.5) : qs);
      setSettings(s);
      const prefill = readPrefillParams(qs);
      if (Object.keys(prefill).length) setAnswers((prev) => ({ ...prefill, ...prev }));

      if (user?.id) {
        const mine = await base44.entities.ApplicationResponse.filter({ application_id: a.id, created_by_id: user.id }, { sort: '-created_date', limit: 50 });
        setMyResponses(mine?.items || []);

        const rawIds = [user.email, user.roblox_username, user.data?.roblox_username].filter(Boolean);
        const identifiers = Array.from(new Set([...rawIds.map((v) => String(v).trim()), ...rawIds.map((v) => String(v).trim().toLowerCase())]));
        if (identifiers.length) {
          const blPage = await base44.entities.ApplicationBlacklist.filter(
            {
              $or: [
                { identifier: { $in: identifiers } },
                { roblox_username: { $in: identifiers } },
              ],
            },
            { limit: 1 }
          );
          if (blPage?.items?.length) setBlacklisted(true);
        }
      }
    } catch (e) {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { loadApp(); }, [id, user?.id]);

  const visibleQuestions = questions.filter((q) => evalShowIf(q, answers));

  const canonicalAppKey = app?.id || id;
  const draftKey = `apply-draft-${canonicalAppKey}-${user?.id || 'anon'}`;
  const slugDraftKey = app?.slug ? `apply-draft-${app.slug}-${user?.id || 'anon'}` : null;
  useEffect(() => {
    if (settings.disableAutosave || editingId) return;
    const saved = localStorage.getItem(draftKey) || (slugDraftKey ? localStorage.getItem(slugDraftKey) : null);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          setAnswers((prev) => ({ ...parsed, ...prev }));
        }
      } catch {}
    }
  }, [draftKey, slugDraftKey, settings.disableAutosave, editingId]);
  useEffect(() => {
    if (!settings.disableAutosave && !editingId && Object.keys(answers).length) {
      localStorage.setItem(draftKey, JSON.stringify(answers));
      if (slugDraftKey) localStorage.setItem(slugDraftKey, JSON.stringify(answers));
    }
  }, [answers, draftKey, slugDraftKey, settings.disableAutosave, editingId]);

  const total = visibleQuestions.length;
  const answerableQuestions = visibleQuestions.filter((q) => q.type !== 'section');
  const answeredCount = answerableQuestions.filter((q) => !isEmpty(answers[q.id])).length;
  const current = step >= 0 && step < total ? visibleQuestions[step] : null;
  const singlePage = forceSinglePage !== null ? forceSinglePage : Boolean(settings.singlePageMode || (total > 0 && total < 5 && settings.singlePageMode !== false));

  useEffect(() => {
    const mins = Number(settings.timeLimitMinutes) || 0;
    if (!mins || step < 0 || submitted) return;
    if (remainingSec === null) setRemainingSec(mins * 60);
  }, [settings.timeLimitMinutes, step, submitted]);

  useEffect(() => {
    if (remainingSec === null || remainingSec <= 0 || submitted) return;
    const t = setInterval(() => {
      setRemainingSec((s) => (s !== null && s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [remainingSec, submitted]);

  useEffect(() => {
    if (remainingSec === 0 && !submitted && step >= 0 && step < total) {
      setStep(total);
      setError('Time is up! Please accept the terms and submit your current answers.');
      toast({ title: 'Time limit reached', description: 'Moved to review step to submit your answers.' });
    }
  }, [remainingSec, submitted, step, total]);

  const clearDraft = () => {
    localStorage.removeItem(draftKey);
    if (slugDraftKey) localStorage.removeItem(slugDraftKey);
    setAnswers({});
    setError('');
    toast({ title: 'Draft cleared' });
  };

  const termsText = settings.customTermsText?.trim() || 'I confirm my answers are my own original work. I have not used AI assistance, copied from others, or shared these questions unless explicitly permitted. Submitting false or plagiarized content may result in immediate rejection and a ban from future applications.';

  const validateQuestion = (q) => validateField(q, answers[q.id]);

  const goNext = () => {
    if (current && !singlePage) {
      const err = validateQuestion(current);
      if (err) { setError(err); return; }
    }
    setError('');
    setStep((s) => Math.min(s + 1, total));
  };
  const goBack = () => { setError(''); setStep((s) => Math.max(s - 1, -1)); };

  const submit = async () => {
    if (submittingRef.current) return;
    const firstBad = visibleQuestions.findIndex((q) => validateQuestion(q));
    if (firstBad !== -1) { setStep(singlePage ? 0 : firstBad); setError(validateQuestion(visibleQuestions[firstBad])); return; }
    if (!termsAccepted) { setError('Please accept the terms before submitting.'); return; }
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const visibleIds = visibleQuestions.map((q) => q.id);
      if (editingId) {
        const answersToSave = Object.fromEntries(Object.entries(answers).filter(([qid]) => visibleIds.includes(qid)));
        let ai = {};
        if (settings.aiReviewEnabled) {
          ai = await runAIReview(app, answersToSave).catch(() => ({}));
        }
        const updatedResp = await base44.entities.ApplicationResponse.update(editingId, { answers: JSON.stringify(answersToSave), ...ai });
        sendApplicationUpdateEmail({
          response: updatedResp || { id: editingId, submitted_by_email: user?.email, roblox_username: user?.roblox_username || user?.data?.roblox_username, status: 'submitted', application_title: app?.title, application_id: app?.id },
          application: app,
          eventType: 'applicant_edited',
        }).catch(() => {});
      } else {
        const res = await base44.functions.invoke('submitApplication', {
          application_id: app.id,
          answers,
          visible_question_ids: visibleIds,
        });
        if (res?.data?.error) { setError(res.data.error); return; }
        if (res?.data?.response && settings.aiReviewEnabled) {
          const ai = await runAIReview(app, answers).catch(() => ({}));
          if (Object.keys(ai).length) {
            await base44.entities.ApplicationResponse.update(res.data.response.id, ai).catch(() => {});
          }
        }
      }
      localStorage.removeItem(draftKey);
      if (slugDraftKey) localStorage.removeItem(slugDraftKey);
      setSubmitted(true);
    } catch (e) {
      toast({ title: 'Failed to submit', description: e.message, variant: 'destructive' });
    } finally {
      setSubmitting(false);
      submittingRef.current = false;
    }
  };

  const formRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (!submittingRef.current) submit();
        return;
      }
      if (e.key !== 'Enter' || e.shiftKey || e.target.tagName === 'TEXTAREA') return;
      const tag = e.target.tagName;
      if (['BUTTON', 'A', 'SELECT'].includes(tag) || (tag === 'INPUT' && ['checkbox', 'radio'].includes(e.target.type))) return;
      if (!singlePage && step >= 0 && step < total) { e.preventDefault(); goNext(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (loading || isLoadingAuth) {
    return (
      <div className="min-h-screen bg-slate-950 text-white">
        <div className="flex items-center justify-center pt-20 text-slate-400"><Loader2 className="h-6 w-6 animate-spin text-cyan-400 mr-2" /> Loading application…</div>
      </div>
    );
  }
  if (loadError) return <ApplyStatusScreen icon={AlertCircle} tone="slate" title="Couldn't load">Something went wrong loading this application. <button onClick={() => { setLoadError(false); loadApp(); }} className="mt-2 text-cyan-300 hover:underline">Retry</button></ApplyStatusScreen>;
  if (!app) return <ApplyStatusScreen icon={FileQuestion} tone="slate" title="Application not found">This link may be broken or the application was removed.</ApplyStatusScreen>;
  if (!user) return <ApplyLogin app={app} />;
  if (blacklisted) return <ApplyStatusScreen icon={Ban} tone="rose" title="You are restricted">You are not permitted to submit applications. If you believe this is an error, contact a staff member.</ApplyStatusScreen>;
  const allowed = (settings.allowedUsers || []).map((u) => u.toLowerCase());
  const me = [user.email, user.roblox_username, user.data?.roblox_username].filter(Boolean).map((v) => v.toLowerCase());
  if (settings.restrictToUsers && allowed.length && !me.some((v) => allowed.includes(v))) return <ApplyStatusScreen icon={Lock} tone="rose" title="Invite only">"{app.title}" is only open to selected users.</ApplyStatusScreen>;
  const pastClose = app.auto_close_at && new Date(app.auto_close_at) < new Date();
  const limitHit = settings.responseLimit > 0 && (app.response_count || 0) >= settings.responseLimit;
  if (!submitted && (pastClose || limitHit)) return <ApplyStatusScreen icon={Lock} tone="rose" title="Applications closed">"{app.title}" is no longer accepting responses.</ApplyStatusScreen>;
  if (settings.requireRobloxVerification && !(user?.roblox_username || user?.data?.roblox_username)) return <ApplyStatusScreen icon={Lock} tone="cyan" title="Verification required">Link and verify your Roblox account in the portal before applying to "{app.title}".</ApplyStatusScreen>;
  const ageDays = user?.created_date ? (Date.now() - new Date(user.created_date)) / 86400000 : 0;
  if (settings.minAccountAgeDays > 0 && ageDays < settings.minAccountAgeDays) return <ApplyStatusScreen icon={Clock} tone="cyan" title="Account too new">Your account must be at least {settings.minAccountAgeDays} days old to apply to "{app.title}".</ApplyStatusScreen>;
  if (app.status !== 'open') return <ApplyStatusScreen icon={Lock} tone="rose" title="Applications closed">"{app.title}" is not currently accepting responses.</ApplyStatusScreen>;
  if (submitted) return <ApplyStatusScreen icon={CheckCircle2} tone="emerald" title="Application submitted!">{app.success_message || 'Your response has been recorded.'}
    {settings.showResultsSummary && <p className="mt-3 text-sm text-slate-500">{(app.response_count || 0) + (editingId ? 0 : 1)} responses submitted so far.</p>}
    {settings.showSubmitAnother && !settings.oneResponsePerUser && <button onClick={() => { setAnswers({}); setEditingId(null); setSubmitted(false); }} className="mt-4 text-sm text-cyan-300 hover:underline">Submit another response</button>}
  </ApplyStatusScreen>;
  if (!retake.canApply && !editingId && !submitted) {
    const status = <span className="text-cyan-300 capitalize">{retake.latest.status.replace('_', ' ')}</span>;
    return (
      <ApplyStatusScreen icon={Clock} tone="cyan" title={retake.reason === 'cooldown' ? 'Retake on cooldown' : retake.reason === 'max' ? 'No attempts left' : "You've already applied"}>
        {retake.reason === 'cooldown' && <>You can retake "{app.title}" on <span className="text-cyan-300">{retake.availableAt.toLocaleString()}</span>.</>}
        {retake.reason === 'max' && <>You've used all {settings.maxAttempts} attempts for "{app.title}".</>}
        {retake.reason === 'applied' && <>Your response to "{app.title}" is {status}. Check the Applications page for status updates.</>}
        {settings.allowEditing && retake.latest.status === 'submitted' && (
          <button onClick={() => { setAnswers(JSON.parse(retake.latest.answers || '{}')); setEditingId(retake.latest.id); }} className="mt-4 block mx-auto px-4 py-2 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-200 text-sm">Edit your response</button>
        )}
        {retake.latest.applicant_feedback && <p className="mt-4 text-sm text-slate-300 rounded-xl bg-white/5 border border-white/10 p-3 text-left"><span className="text-slate-500">Staff feedback: </span>{retake.latest.applicant_feedback}</p>}
      </ApplyStatusScreen>
    );
  }

  return (
    <div
      className={`min-h-screen bg-slate-950 text-white ${settings.blockCopyPaste ? 'apply-no-select' : ''}`}
      onCopy={settings.blockCopyPaste ? (e) => e.preventDefault() : undefined}
      onCut={settings.blockCopyPaste ? (e) => e.preventDefault() : undefined}
      onContextMenu={settings.blockCopyPaste ? (e) => e.preventDefault() : undefined}
    >
      <main className="max-w-2xl mx-auto px-5 pt-16 pb-24">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <Link to="/applications" className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"><ChevronLeft className="h-4 w-4" /> All applications</Link>
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
            {remainingSec !== null && step >= 0 && (
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-mono font-semibold ${remainingSec <= 60 ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 animate-pulse' : 'bg-amber-500/10 border-amber-500/25 text-amber-300'}`}>
                <Timer className="h-3.5 w-3.5" />
                {Math.floor(remainingSec / 60)}:{String(remainingSec % 60).padStart(2, '0')}
              </span>
            )}
            {!settings.disableAutosave && !editingId && Object.keys(answers).length > 0 && (
              <span className="inline-flex items-center gap-2">
                <span className="text-emerald-400/80">Draft saved</span>
                <button type="button" onClick={clearDraft} className="text-slate-500 hover:text-rose-300 inline-flex items-center gap-0.5" title="Reset saved draft">
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
              </span>
            )}
            {step >= 0 && total > 1 && (
              <button
                type="button"
                onClick={() => {
                  const next = !singlePage;
                  setForceSinglePage(next);
                  if (next && step >= total) setStep(0);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/10 text-slate-300 hover:text-white transition-colors"
                title="Switch between step-by-step and single-page view"
              >
                {singlePage ? <Layers className="h-3.5 w-3.5 text-cyan-400" /> : <LayoutList className="h-3.5 w-3.5 text-cyan-400" />}
                {singlePage ? 'Step-by-step' : 'All on one page'}
              </button>
            )}
            <span>{step < 0 ? `${answerableQuestions.length} question${answerableQuestions.length !== 1 ? 's' : ''}` : singlePage ? `${answeredCount}/${answerableQuestions.length} answered` : step >= total ? 'Review' : `Step ${step + 1} of ${total}`}</span>
          </div>
        </div>

        {settings.showProgressBar === false ? <div className="mb-8" /> : step < 0 ? (
          <div className="h-1.5 rounded-full bg-white/5 mb-8" />
        ) : singlePage ? (
          <div className="h-1.5 rounded-full bg-white/5 mb-8 overflow-hidden">
            <div className="h-full bg-cyan-500 rounded-full transition-all duration-300" style={{ width: `${answerableQuestions.length ? Math.min((answeredCount / answerableQuestions.length) * 100, 100) : 0}%` }} />
          </div>
        ) : (
          <ApplyStepper questions={visibleQuestions} answers={answers} bookmarks={bookmarks} step={step} onJump={(i) => { setError(''); setStep(i); }} />
        )}

        <div ref={formRef} className="rounded-2xl bg-white/[0.03] border border-white/10 p-6 sm:p-10 overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.28)]">
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }}>
              {step < 0 && (
                <ApplyIntro app={app} total={answerableQuestions.length} user={user} retake={retake} hasDraft={Object.keys(answers).length > 0} onStart={goNext} />
              )}

              {singlePage && step >= 0 && step < total && (
                <div className="space-y-8">
                  {visibleQuestions.map((q, i) => (
                    <div key={q.id} className="border-b border-white/5 pb-6 last:border-0">
                      <div className="flex items-start gap-3 mb-4">
                        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300 text-sm font-bold shrink-0">{i + 1}</span>
                        <div>
                          <h2 className="text-lg sm:text-xl font-semibold text-white leading-snug">{q.text}{q.required && <span className="text-rose-400 ml-1">*</span>}</h2>
                          {q.description && <p className="mt-1 text-sm text-slate-400">{q.description}</p>}
                        </div>
                      </div>
                      <ApplyField q={q} value={answers[q.id]} onChange={(v) => { setError(''); setAnswers({ ...answers, [q.id]: v }); }} />
                    </div>
                  ))}
                  {error && <div className="flex items-center gap-2 text-sm text-rose-300"><AlertCircle className="h-4 w-4" /> {error}</div>}
                  <label className="flex items-start gap-3 cursor-pointer rounded-xl bg-white/[0.03] border border-white/10 p-4">
                    <input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/5 text-cyan-500 focus:ring-cyan-500/50 shrink-0" />
                    <span className="text-xs text-slate-400 leading-relaxed">{termsText}</span>
                  </label>
                  <div className="pl-1"><RespondingAs user={user} /></div>
                  <div className="flex items-center justify-between gap-3">
                    <Button variant="ghost" onClick={goBack} className="text-slate-300 hover:text-white hover:bg-white/10"><ChevronLeft className="h-4 w-4 mr-1" /> Back</Button>
                    <Button onClick={submit} disabled={submitting || !termsAccepted} className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white border-0 h-11 px-6">
                      {submitting ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Send className="h-4 w-4 mr-1.5" />} {submitting ? 'Submitting…' : 'Submit application'}
                    </Button>
                  </div>
                </div>
              )}

              {!singlePage && current && (
                <div>
                  <div className="flex items-start justify-between gap-3 mb-5">
                    <div className="flex items-start gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500/15 text-cyan-300 text-sm font-bold shrink-0">{step + 1}</span>
                      <div>
                        <h2 className="text-xl sm:text-2xl font-semibold text-white leading-snug">{current.text}{current.required && <span className="text-rose-400 ml-1">*</span>}</h2>
                        {current.description && <p className="mt-1.5 text-sm text-slate-400">{current.description}</p>}
                      </div>
                    </div>
                    {current.type !== 'section' && (
                      <button
                        type="button"
                        onClick={() => toggleBookmark(current.id)}
                        title="Bookmark this question to review before submitting"
                        className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                          bookmarks[current.id]
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                            : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Bookmark className={`h-3.5 w-3.5 ${bookmarks[current.id] ? 'fill-amber-400 text-amber-400' : ''}`} />
                        <span className="hidden sm:inline">{bookmarks[current.id] ? 'Bookmarked' : 'Review later'}</span>
                      </button>
                    )}
                  </div>
                  <ApplyField q={current} value={answers[current.id]} autoFocus onChange={(v) => { setError(''); setAnswers({ ...answers, [current.id]: v }); }} />
                  {error && <div className="mt-3 flex items-center gap-2 text-sm text-rose-300"><AlertCircle className="h-4 w-4" /> {error}</div>}
                  <div className="mt-8 flex items-center justify-between gap-3">
                    <Button variant="ghost" onClick={goBack} className="text-slate-300 hover:text-white hover:bg-white/10"><ChevronLeft className="h-4 w-4 mr-1" /> Back</Button>
                    <div className="flex items-center gap-3">
                      {!current.required && isEmpty(answers[current.id]) && <button onClick={goNext} className="text-sm text-slate-500 hover:text-slate-300">Skip</button>}
                      <Button onClick={goNext} className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white border-0 h-11 px-6">
                        {step === total - 1 ? 'Review' : 'Next'} <ChevronRight className="h-4 w-4 ml-1" />
                      </Button>
                    </div>
                  </div>
                  <div className="mt-3 text-right text-[11px] text-slate-600">Press Enter ↵ to continue</div>
                </div>
              )}

              {step >= total && total > 0 && (
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                    <div className="flex items-center gap-3">
                      <ClipboardCheck className="h-6 w-6 text-cyan-300" />
                      <h2 className="text-2xl font-semibold text-white">Review your answers</h2>
                    </div>
                    <button
                      type="button"
                      onClick={downloadMyAnswers}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                    >
                      <Download className="h-3.5 w-3.5 text-cyan-400" /> Download copy (.txt)
                    </button>
                  </div>
                  <p className="text-sm text-slate-400 mb-6">{answeredCount} of {answerableQuestions.length} answered · tap any answer to change it.</p>
                  <ApplyReview questions={visibleQuestions} answers={answers} bookmarks={bookmarks} onEdit={(i) => { setError(''); setStep(i); }} />
                  {error && <div className="mt-4 flex items-center gap-2 text-sm text-rose-300"><AlertCircle className="h-4 w-4" /> {error}</div>}
                  <label className="mt-6 flex items-start gap-3 cursor-pointer rounded-xl bg-white/[0.03] border border-white/10 p-4">
                    <input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-white/20 bg-white/5 text-cyan-500 focus:ring-cyan-500/50 shrink-0" />
                    <span className="text-xs text-slate-400 leading-relaxed">{termsText}</span>
                  </label>
                  <div className="mt-2 pl-1"><RespondingAs user={user} /></div>
                  <div className="mt-6 flex items-center justify-between gap-3">
                    <Button variant="ghost" onClick={goBack} className="text-slate-300 hover:text-white hover:bg-white/10"><ChevronLeft className="h-4 w-4 mr-1" /> Back</Button>
                    <Button onClick={submit} disabled={submitting || !termsAccepted} className="bg-gradient-to-r from-cyan-500 to-blue-600 text-white border-0 h-11 px-6">
                      {submitting ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Send className="h-4 w-4 mr-1.5" />} {submitting ? 'Submitting…' : 'Submit application'}
                    </Button>
                    <span className="ml-2 text-[11px] text-slate-600 hidden sm:inline">Ctrl+Enter ↵</span>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
        <p className="mt-6 text-center text-xs text-slate-600">This application was made inside of Dymatic Waves Studios.</p>
      </main>
    </div>
  );
}