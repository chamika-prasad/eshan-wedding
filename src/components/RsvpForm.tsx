import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { IconHeart, IconEnvelope, IconGlass, IconCup, IconNone, IconArrowLeft } from './Icons';
import { submitRsvp, partyCountsEnabled, MIN_GUESTS, MAX_GUESTS } from '../rsvpSubmit';
import type { Attending, Drink } from '../rsvpSubmit';
import { couple, rsvpConfig, rsvpDeadlineDisplay } from '../weddingData';

/** Whether to ask for party size + drinker count, or a single drink choice. */
const USE_COUNTS = partyCountsEnabled();

/** One question per screen, so nothing feels like a form to fill in. */
type Step = 'name' | 'attending' | 'guests' | 'drinks';

type Status = 'asking' | 'submitting' | 'done' | 'already';

const STORAGE_KEY = 'mv-wedding-rsvp';

interface StoredReply {
  fullName: string;
  attending: Attending;
}

/** localStorage throws in some private-browsing modes — never let that break the form. */
function readStoredReply(): StoredReply | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'fullName' in parsed &&
      'attending' in parsed
    ) {
      const { fullName, attending } = parsed as Record<string, unknown>;
      if (typeof fullName === 'string' && (attending === 'yes' || attending === 'no')) {
        return { fullName, attending };
      }
    }
    return null;
  } catch {
    return null;
  }
}

function storeReply(reply: StoredReply): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reply));
  } catch {
    /* not important enough to bother the guest about */
  }
}

/**
 * Keeps a name to name-shaped characters as it's typed: any letter in any
 * script (so Sinhala and Tamil are fine), plus the spaces, hyphens,
 * apostrophes and full stops real names use. Digits and symbols are dropped
 * rather than rejected, so nobody gets an error for a stray keypress.
 */
function cleanName(value: string): string {
  return value.replace(/[^\p{L}\p{M}\s'’.-]/gu, '');
}

/** A name has to contain at least one actual letter, not just punctuation. */
function hasLetter(value: string): boolean {
  return /\p{L}/u.test(value);
}

const GUEST_LABELS: Record<number, string> = {
  1: 'Just me',
  2: 'Two of us',
  3: 'Three',
  4: 'Four',
};

interface DrinkOption {
  count: number;
  title: string;
  sub: string;
}

/**
 * How many columns the drink options should sit in, so a row is never left
 * with a single orphan tile. 2 options → 2 across, 4 → a tidy 2×2, 5 → 3+2.
 */
function drinkColumns(optionCount: number): number {
  if (optionCount <= 3) return optionCount;
  return optionCount === 4 ? 2 : 3;
}

/** "None / 1 of 3 / All 3", worded to match the party size they just chose. */
function drinkOptions(guests: number): DrinkOption[] {
  return Array.from({ length: guests + 1 }, (_, count) => {
    if (count === 0) return { count, title: 'None', sub: 'Soft drinks only' };
    if (count === guests) {
      return {
        count,
        title: guests === 1 ? 'Yes' : `All ${guests}`,
        sub: guests === 1 ? 'A drink for me' : 'Everyone',
      };
    }
    return {
      count,
      title: `${count} of ${guests}`,
      sub: `${guests - count} on soft drinks`,
    };
  });
}

export default function RsvpForm() {
  const [step, setStep] = useState<Step>('name');
  const [status, setStatus] = useState<Status>('asking');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [attending, setAttending] = useState<Attending | null>(null);
  const [guests, setGuests] = useState(MIN_GUESTS);
  const [alcoholicCount, setAlcoholicCount] = useState<number | null>(null);
  const [drink, setDrink] = useState<Drink | null>(null);
  const [honeypot, setHoneypot] = useState('');

  const [previousReply, setPreviousReply] = useState<StoredReply | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const firstRef = useRef<HTMLInputElement>(null);

  /** Typing is the guest fixing the problem — stop telling them about it. */
  const editName = (setter: (value: string) => void) => (value: string) => {
    setter(cleanName(value));
    setNameError(null);
  };

  useEffect(() => {
    const stored = readStoredReply();
    if (stored) {
      setPreviousReply(stored);
      setStatus('already');
    }
  }, []);

  const fullName = `${firstName.trim()} ${lastName.trim()}`.trim();

  const send = async (finalAttending: Attending) => {
    if (status === 'submitting') return;

    // A bot filled the hidden field — look successful, save nothing.
    if (honeypot !== '') {
      setStatus('done');
      return;
    }

    setStatus('submitting');
    setSubmitError(null);

    try {
      await submitRsvp({
        fullName,
        attending: finalAttending,
        drink,
        guests,
        alcoholicCount: alcoholicCount ?? 0,
      });
      storeReply({ fullName, attending: finalAttending });
      setStatus('done');
    } catch {
      setStatus('asking');
      setSubmitError('We couldn’t send that — please check your connection and try again.');
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (step === 'name') {
      if (firstName.trim().length < 2 || !hasLetter(firstName)) {
        setNameError('Please tell us your first name.');
        firstRef.current?.focus();
        return;
      }
      if (!hasLetter(lastName)) {
        setNameError('Please add your last name too.');
        return;
      }
      setNameError(null);
      setStep('attending');
      return;
    }

    if (step === 'attending') {
      if (attending === null) return;
      // Declining is the whole answer — send it and show the farewell.
      if (attending === 'no') {
        void send('no');
        return;
      }
      setStep(USE_COUNTS ? 'guests' : 'drinks');
      return;
    }

    if (step === 'guests') {
      setStep('drinks');
      return;
    }

    // Final step.
    void send('yes');
  };

  const back = () => {
    setSubmitError(null);
    if (step === 'attending') setStep('name');
    else if (step === 'guests') setStep('attending');
    else if (step === 'drinks') setStep(USE_COUNTS ? 'guests' : 'attending');
  };

  const chooseGuests = (n: number) => {
    setGuests(n);
    // Never leave more drinkers than people in the party.
    setAlcoholicCount((current) => (current === null ? null : Math.min(current, n)));
  };

  // ---------- finished states ----------

  if (status === 'already') {
    // The stored reply tells us whether they accepted, so a guest who
    // declined isn't told "see you on the day".
    const declinedBefore = previousReply?.attending === 'no';
    return (
      <div className="rsvp-panel">
        <IconHeart />
        <p className="rsvp-panel-title">
          {previousReply ? `Thank you, ${previousReply.fullName}!` : 'Thank you!'}
        </p>
        <p className="rsvp-panel-body">
          {declinedBefore
            ? 'We’ve already got your reply. We’ll miss you on the day!'
            : 'We’ve already got your reply. See you on the day!'}
        </p>
      </div>
    );
  }

  if (status === 'done') {
    const declined = attending === 'no';
    return (
      <div className="rsvp-panel">
        <IconHeart />
        <p className="rsvp-panel-title">
          {declined ? 'We’ll miss you' : 'Thank you — we can’t wait!'}
        </p>
        <p className="rsvp-panel-body">
          {declined
            ? `Thank you for replying — we understand, and we’ll be thinking of you. We hope to see you soon after the celebrations. With love, ${couple.bride} & ${couple.groom}`
            : `Your reply is in. See you on the day! — ${couple.bride} & ${couple.groom}`}
        </p>
      </div>
    );
  }

  // ---------- the questions ----------

  const sending = status === 'submitting';
  const stepTitle =
    step === 'name'
      ? 'We would love to know…'
      : step === 'attending'
        ? 'Will you join us?'
        : step === 'guests'
          ? 'How many of you are coming?'
          : USE_COUNTS
            ? 'How many of you drink?'
            : 'What would you like to drink?';

  const canContinue =
    step === 'name' ||
    (step === 'attending' && attending !== null) ||
    step === 'guests' ||
    (step === 'drinks' && (USE_COUNTS ? alcoholicCount !== null : drink !== null));

  return (
    <form className="rsvp-form" onSubmit={handleSubmit} noValidate>
      {/* Honeypot: invisible to guests, irresistible to bots. */}
      <div className="rsvp-hp" aria-hidden="true">
        <label htmlFor="rsvp-website">Website</label>
        <input
          id="rsvp-website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      {/* `key` restarts the fade each time the question changes. */}
      <div className="rsvp-step" key={step}>
        <p className="step-title">{stepTitle}</p>

        {step === 'name' && (
          <>
            <div className="field">
              <label className="field-label" htmlFor="rsvp-first">
                First name
              </label>
              <input
                id="rsvp-first"
                ref={firstRef}
                className={`field-input ${nameError ? 'has-error' : ''}`}
                type="text"
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => editName(setFirstName)(e.target.value)}
                aria-invalid={nameError !== null}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="rsvp-last">
                Last name
              </label>
              <input
                id="rsvp-last"
                className={`field-input ${nameError ? 'has-error' : ''}`}
                type="text"
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => editName(setLastName)(e.target.value)}
                aria-invalid={nameError !== null}
              />
            </div>

            {nameError && (
              <p className="field-error" role="alert">
                {nameError}
              </p>
            )}
          </>
        )}

        {step === 'attending' && (
          <div className="choices">
            {(['yes', 'no'] as const).map((value) => (
              <label className="choice" key={value}>
                <input
                  type="radio"
                  name="attending"
                  value={value}
                  checked={attending === value}
                  onChange={() => setAttending(value)}
                />
                <span className="choice-box">
                  {value === 'yes' ? (
                    <IconHeart className="choice-icon" />
                  ) : (
                    <IconEnvelope className="choice-icon" />
                  )}
                  <span className="choice-title">
                    {value === 'yes'
                      ? rsvpConfig.options.attendingYes
                      : rsvpConfig.options.attendingNo}
                  </span>
                  <span className="choice-sub">
                    {value === 'yes' ? 'I’ll be there' : 'Sadly can’t make it'}
                  </span>
                </span>
              </label>
            ))}
          </div>
        )}

        {step === 'guests' && (
          <div className="count-grid">
            {Array.from({ length: MAX_GUESTS }, (_, i) => i + MIN_GUESTS).map((n) => (
              <label className="count" key={n}>
                <input
                  type="radio"
                  name="guests"
                  value={n}
                  checked={guests === n}
                  onChange={() => chooseGuests(n)}
                />
                <span className="count-box">
                  <span className="count-number">{n}</span>
                  <span className="count-label">{GUEST_LABELS[n] ?? n}</span>
                </span>
              </label>
            ))}
          </div>
        )}

        {step === 'drinks' &&
          (USE_COUNTS ? (
            <div
              className="count-grid count-grid--drinks"
              style={
                {
                  '--cols': drinkColumns(guests + 1),
                } as CSSProperties & Record<'--cols', number>
              }
            >
              {drinkOptions(guests).map((option) => (
                <label className="count" key={option.count}>
                  <input
                    type="radio"
                    name="drinkers"
                    value={option.count}
                    checked={alcoholicCount === option.count}
                    onChange={() => setAlcoholicCount(option.count)}
                  />
                  <span className="count-box">
                    {option.count === 0 ? (
                      <IconNone className="count-icon" />
                    ) : (
                      <IconGlass className="count-icon" />
                    )}
                    <span className="count-title">{option.title}</span>
                    <span className="count-label">{option.sub}</span>
                  </span>
                </label>
              ))}
            </div>
          ) : (
            <div className="choices">
              {(['alcoholic', 'non-alcoholic'] as const).map((value) => (
                <label className="choice" key={value}>
                  <input
                    type="radio"
                    name="drink"
                    value={value}
                    checked={drink === value}
                    onChange={() => setDrink(value)}
                  />
                  <span className="choice-box">
                    {value === 'alcoholic' ? (
                      <IconGlass className="choice-icon" />
                    ) : (
                      <IconCup className="choice-icon" />
                    )}
                    <span className="choice-title">
                      {value === 'alcoholic'
                        ? rsvpConfig.options.drinkAlcoholic
                        : rsvpConfig.options.drinkNonAlcoholic}
                    </span>
                    <span className="choice-sub">
                      {value === 'alcoholic' ? 'I’ll have a drink' : 'Soft drinks for me'}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          ))}
      </div>

      {submitError && (
        <p className="form-error" role="alert">
          {submitError}
        </p>
      )}

      <button
        className="btn btn--solid rsvp-submit"
        type="submit"
        disabled={sending || !canContinue}
      >
        {sending
          ? 'Sending…'
          : step === 'drinks' || (step === 'attending' && attending === 'no')
            ? 'Send RSVP'
            : 'Continue'}
      </button>

      {step !== 'name' && !sending && (
        <button type="button" className="step-back" onClick={back}>
          <IconArrowLeft />
          Back
        </button>
      )}

      <p className="rsvp-note">Kindly respond by {rsvpDeadlineDisplay}</p>
    </form>
  );
}
