'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { getAuthHeaders } from '@/lib/auth-headers';
import type { DailyTask } from '@/features/track/TrackRoadmapPage';
import { coachReply, resumeHref, type CoachContext } from './coach-context';
import { recognitionConstructor, type Recognition } from './voice';
import styles from './coach.module.css';

const api = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/+$/, '');

export function LearningCoach() {
  const { data, status } = useSession();
  const pathname = usePathname();
  const userId = data?.user?.id;
  if (status !== 'authenticated' || !userId) return null;
  return (
    <Coach
      key={`${userId}:${pathname}`}
      userId={userId}
      token={data?.user?.apiToken}
      pathname={pathname}
    />
  );
}

function Coach({ userId, token, pathname }: { userId: string; token?: string; pathname: string }) {
  const [open, setOpen] = useState(false);
  const [context, setContext] = useState<CoachContext>();
  const [quickChallenge, setQuickChallenge] = useState<{ title: string; href: string }>();
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState('');
  const [malayalam, setMalayalam] = useState(false);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState('');
  const [scope, setScope] = useState<'page' | 'mission'>('mission');
  const [ready, setReady] = useState(false);
  const [contextRevision, setContextRevision] = useState(0);
  const recognition = useRef<Recognition | null>(null);
  const request = useRef<AbortController | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    function attach(event: Event) {
      request.current?.abort();
      setQuickChallenge(undefined);
      const detail = (event as CustomEvent<CoachContext | undefined>).detail;
      if (detail) {
        setContext(detail);
        setReady(true);
        setScope('mission');
        setReply('');
        if (detail.open !== false) setOpen(true);
      } else {
        setContext(undefined);
        setReady(false);
        setReply('');
        setContextRevision((value) => value + 1);
      }
    }
    window.addEventListener('csa:coach-context', attach);
    return () => {
      window.removeEventListener('csa:coach-context', attach);
      recognition.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, []);
  useEffect(() => {
    if (open) closeButton.current?.focus();
  }, [open]);
  useEffect(() => {
    if (!open || ready) return;
    const controller = new AbortController();
    request.current = controller;
    const current = new URLSearchParams(window.location.search);
    const id = current.get('roadmapId');
    const query = id ? '?' + new URLSearchParams({ roadmapId: id }) : '';
    void fetch(`${api}/api/v1/roadmap${query}`, {
      headers: getAuthHeaders(userId, token),
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('Could not load the saved mission.');
        const data: { id?: string; milestones?: { id: string; dailyTasks?: DailyTask[] }[] } =
          await response.json();
        const missions = (data.milestones ?? []).flatMap((sprint) =>
          (sprint.dailyTasks ?? [])
            .filter((task) => !task.isCompleted)
            .map((task) => ({ sprint, task })),
        );
        const selected =
          missions.find(
            ({ task, sprint }) =>
              task.id === current.get('taskId') && sprint.id === current.get('milestoneId'),
          ) ??
          missions.find(({ task }) =>
            task.steps?.some((step) => step.complete || step.firstAttemptAt),
          ) ??
          missions[0];
        if (!controller.signal.aborted && data.id && selected) {
          const step = selected.task.steps?.find((item) => !item.complete);
          setContext({
            title: selected.task.title,
            step,
            href: resumeHref(data.id, selected.sprint.id, selected.task.id, step?.id),
          });
          const quick = missions.find(({ task }) => {
            const next = task.steps?.find((item) => !item.complete);
            return next?.id === 'predict-overlap-v1' || Boolean(next?.choices);
          });
          if (quick) {
            const next = quick.task.steps.find((item) => !item.complete);
            if (next) setQuickChallenge({
              title: next.title,
              href: resumeHref(data.id, quick.sprint.id, quick.task.id, next.id),
            });
          }
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setNotice('Could not load your saved mission.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setReady(true);
      });
    return () => controller.abort();
  }, [open, ready, userId, token, contextRevision]);

  function answer(intent: 'hint' | 'next' | 'explain') {
    if (scope === 'page' && (pathname === '/experience' || pathname === '/explore')) {
      const profile = pathname === '/experience';
      setReply(
        malayalam
          ? profile
            ? 'Experience-ൽ നിങ്ങളുടെ skills-ഉം പ്രവൃത്തിപരിചയവും തിരുത്താം.'
            : 'Explore-ൽ താൽപര്യമുള്ള role തുറന്ന് അതിന്റെ bridge skills പരിശോധിക്കൂ.'
          : profile
            ? 'Update your experience and skills here. New roadmaps use the updated profile when you select a new role.'
            : 'Open a role to compare its bridge skills with your experience. Select it to start the roadmap.',
      );
    } else setReply(coachReply(intent, context, malayalam));
  }

  function listen() {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const Constructor = recognitionConstructor();
    setNotice('');
    if (!Constructor) {
      setNotice('Speech input is unavailable in this browser. Type your question below.');
      return;
    }
    const session = new Constructor();
    recognition.current = session;
    session.lang = 'ml-IN';
    session.onresult = (event) => setQuestion(event.results[0][0].transcript);
    session.onerror = () => {
      setNotice('Could not transcribe speech. Try again or type your question.');
      setListening(false);
    };
    session.onend = () => setListening(false);
    try {
      session.start();
      setListening(true);
    } catch {
      setNotice('Microphone unavailable. You can still use text.');
    }
  }

  function speak() {
    const voice = window.speechSynthesis
      ?.getVoices()
      .find((item) => item.lang.toLowerCase().startsWith(malayalam ? 'ml' : 'en'));
    if (!voice) {
      setNotice('A voice for this language is unavailable on this device.');
      return;
    }
    const speech = new SpeechSynthesisUtterance(reply);
    speech.voice = voice;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);
  }

  function close() {
    request.current?.abort();
    recognition.current?.abort();
    window.speechSynthesis?.cancel();
    setOpen(false);
    opener.current?.focus();
  }

  return (
    <div className={styles.coach}>
      <button
        ref={opener}
        type="button"
        aria-expanded={open}
        aria-controls="learning-coach"
        onClick={() => {
          if (open) close();
          else {
            setScope(pathname === '/explore' || pathname === '/experience' ? 'page' : 'mission');
            setOpen(true);
          }
        }}
      >
        Ask assistant
      </button>
      {open && (
        <section
          id="learning-coach"
          className={styles.panel}
          aria-label="Learning assistant"
          onKeyDown={(event) => {
            if (event.key === 'Escape') close();
          }}
        >
          <header>
            <h2>Learning assistant</h2>
            <button ref={closeButton} type="button" onClick={close}>
              Close
            </button>
          </header>
          {(pathname === '/experience' || pathname === '/explore') && (
            <label>
              Helping with{' '}
              <select
                value={scope}
                onChange={(event) => {
                  setScope(event.target.value === 'page' ? 'page' : 'mission');
                  setReply('');
                }}
              >
                <option value="page">This page</option>
                <option value="mission">My mission</option>
              </select>
            </label>
          )}
          {scope === 'mission' && (
            <p>
              {!ready
                ? 'Finding your saved mission…'
                : context
                  ? `${context.title}${context.step ? ` · ${context.step.title}` : ''}`
                  : 'No unfinished mission found.'}
            </p>
          )}
          <label>
            Reply language{' '}
            <select
              value={malayalam ? 'ml' : 'en'}
              onChange={(event) => {
                setMalayalam(event.target.value === 'ml');
                setReply('');
              }}
            >
              <option value="en">English</option>
              <option value="ml">മലയാളം</option>
            </select>
          </label>
          <div className={styles.actions}>
            <button type="button" disabled={!ready} onClick={() => answer('hint')}>
              Give me a hint
            </button>
            <button type="button" disabled={!ready} onClick={() => answer('explain')}>
              Explain this result
            </button>
            {context && <a href={context.href}>Resume mission</a>}
            {scope === 'mission' && quickChallenge && quickChallenge.href !== context?.href &&
              <a href={quickChallenge.href}>Try a short challenge</a>}
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (scope === 'mission' && quickChallenge && /short|quick|minutes?|മിനിറ്റ്/i.test(question)) {
                setReply(malayalam ? `ചുരുങ്ങിയ challenge: ${quickChallenge.title}.` : `Try “${quickChallenge.title}” for a short practice session.`);
                return;
              }
              answer(
                /resume|next|stopp|നിർത്ത|തുടര/i.test(question)
                  ? 'next'
                  : /hint|സൂചന/i.test(question)
                    ? 'hint'
                    : 'explain',
              );
            }}
          >
            <label>
              Question or transcript{' '}
              <textarea
                value={question}
                maxLength={500}
                onChange={(event) => setQuestion(event.target.value)}
              />
            </label>
            <small>
              Voice uses your browser’s speech service. Review the transcript before asking.
            </small>
            <div className={styles.actions}>
              <button
                type="button"
                aria-pressed={listening}
                onClick={() => {
                  setMalayalam(true);
                  listen();
                }}
              >
                {listening ? 'Stop listening' : 'Speak Malayalam'}
              </button>
              <button type="submit" disabled={!ready || !question.trim()}>
                Ask
              </button>
            </div>
          </form>
          {notice && <p role="status">{notice}</p>}
          {reply && (
            <div aria-live="polite">
              <p lang={malayalam ? 'ml' : 'en'}>{reply}</p>
              <button type="button" onClick={speak}>
                Read aloud
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
