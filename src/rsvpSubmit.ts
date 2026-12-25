import { rsvpConfig } from './weddingData';

export type Attending = 'yes' | 'no';
export type Drink = 'alcoholic' | 'non-alcoholic';

/** Most bookings are one person; a few bring a partner or family. */
export const MIN_GUESTS = 1;
export const MAX_GUESTS = 4;

export interface RsvpAnswers {
  fullName: string;
  attending: Attending;
  /** Single drink choice. Used only when party counts are switched off. */
  drink: Drink | null;
  /** Party size. Used only when party counts are switched on. */
  guests: number;
  /** How many of the party will have alcoholic drinks. */
  alcoholicCount: number;
}

const ENTRY_PATTERN = /^entry\.\d+$/;

/** A real Google field id, not a placeholder like `entry.0000000000`. */
function isRealFieldId(id: string | null): id is string {
  return id !== null && ENTRY_PATTERN.test(id) && !/^entry\.0+$/.test(id);
}

/**
 * True when the Google Form has questions for party size and drinker count,
 * which switches the form from "Alcoholic / Non-alcoholic" to "how many of
 * you" plus "how many will drink". Both ids must be present, so a
 * half-finished setup can never silently drop half the answer.
 */
export function partyCountsEnabled(): boolean {
  const { guests, alcoholic } = rsvpConfig.fields;
  return isRealFieldId(guests) && isRealFieldId(alcoholic) && guests !== alcoholic;
}

/** The field ids actually used for a submission, given the current config. */
function activeFieldIds(): (string | null)[] {
  const { fullName, attending, drink, guests, alcoholic } = rsvpConfig.fields;
  return partyCountsEnabled()
    ? [fullName, attending, guests, alcoholic]
    : [fullName, attending, drink];
}

/**
 * Checks every id in use is real and — critically — different from the
 * others.
 *
 * They're sent as form keys, so two questions sharing an id means the second
 * answer silently overwrites the first and that column arrives empty in the
 * Sheet. Combined with `no-cors` (see below) nobody would ever find out, so
 * we refuse to submit at all rather than quietly lose replies.
 */
function fieldIdsAreValid(): boolean {
  const ids = activeFieldIds();
  return ids.every(isRealFieldId) && new Set(ids).size === ids.length;
}

/**
 * True once the Google Form details in weddingData.ts are filled in and
 * usable. While this is false the RSVP section shows a plain link instead
 * of a form that would drop answers on the floor.
 */
export function isRsvpConfigured(): boolean {
  return Boolean(rsvpConfig.endpoint) && fieldIdsAreValid();
}

/**
 * Posts one reply to the Google Form behind the invitation.
 *
 * Google doesn't send CORS headers on `formResponse`, so this goes out as a
 * `no-cors` request: the browser sends it but hides the reply from us. That
 * means a resolved promise proves the request *left the device*, not that
 * Google stored it — which is why every question on the Google Form must be
 * left optional (a rejected-because-required submission would look identical
 * to a successful one from here). A real network failure still rejects.
 */
export async function submitRsvp(answers: RsvpAnswers): Promise<void> {
  const { endpoint, fields, options } = rsvpConfig;

  if (!endpoint) {
    throw new Error('RSVP form is not configured: set rsvpConfig.endpoint in weddingData.ts');
  }
  if (!fieldIdsAreValid()) {
    throw new Error(
      'RSVP field ids are wrong: rsvpConfig.fields needs different "entry.NNNN" ids from your pre-filled link'
    );
  }

  const body = new URLSearchParams();
  body.set(fields.fullName, answers.fullName);
  body.set(
    fields.attending,
    answers.attending === 'yes' ? options.attendingYes : options.attendingNo
  );

  // Guests who aren't coming send nothing further — no party size, no
  // drinks — rather than sending zeroes that look like real answers.
  if (answers.attending === 'yes') {
    if (partyCountsEnabled()) {
      body.set(fields.guests as string, String(answers.guests));
      body.set(fields.alcoholic as string, String(answers.alcoholicCount));
    } else if (answers.drink && fields.drink) {
      body.set(
        fields.drink,
        answers.drink === 'alcoholic' ? options.drinkAlcoholic : options.drinkNonAlcoholic
      );
    }
  }

  await fetch(endpoint, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
}
