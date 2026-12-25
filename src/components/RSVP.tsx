import Reveal from './Reveal';
import RsvpForm from './RsvpForm';
import { IconGlass } from './Icons';
import { isRsvpConfigured } from '../rsvpSubmit';
import { rsvpFormUrl, rsvpDeadlineDisplay } from '../weddingData';

export default function RSVP() {
  return (
    <section className="section section--peach" id="rsvp">
      <div className="section-inner rsvp">
        <Reveal>
          {/* <span className="eyebrow">Kindly Reply</span> */}
          {/* <h2 className="section-title" style={{ margin: '0 auto 1.1rem' }}>
            Will you join us?
          </h2>
          <p className="section-lede" style={{ margin: '0 auto 2.2rem' }}>
            Please confirm your attendance and let us know your drink
            preference — it helps us plan the day just right.
          </p> */}

          {isRsvpConfigured() ? (
            /* The deadline note lives inside the form, so it disappears
               once the guest has replied. */
            <RsvpForm />
          ) : (
            /* The Google Form isn't wired up yet — fall back to a plain link
               so the invitation is never broken mid-setup. */
            <>
              <a
                className="btn btn--solid"
                href={rsvpFormUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <IconGlass style={{ width: 16, height: 16 }} />
                RSVP &amp; Drink Preference
              </a>
              {/* <p className="rsvp-note">Kindly respond by {rsvpDeadlineDisplay}</p> */}
            </>
          )}
        </Reveal>
      </div>
    </section>
  );
}
