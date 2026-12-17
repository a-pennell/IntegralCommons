import type { Route } from 'next';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Note } from '@/components/ui/note';
import { Wordmark } from '@/components/ui/wordmark';
import { CommonsScene } from '@/components/ui/commons-scene';
import { ArrowRight } from 'lucide-react';
import { requestMagicLinkAction } from './action';

type SearchParams = { sent?: string; error?: string; next?: string; deleted?: string };

export default async function LoginPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const sentTo = params.sent;
  const errorKind = params.error;
  const nextPath = params.next;
  const isDeleted = params.deleted === 'true';

  return (
    <main className="ic-login">
      <section>
        <div className="ic-cover">
          <Wordmark />
          <p>Make decisions and share resources with your neighbors.</p>
          <CommonsScene />
        </div>
        <div className="ic-access">
          <h1>{sentTo ? 'Check your inbox' : 'Sign in'}</h1>
          <p className="ic-intro">
            {sentTo
              ? 'Open the link on this device to sign in.'
              : 'Enter your email to get a one-time sign-in link.'}
          </p>
          {isDeleted ? (
            <div className="mb-8">
              <Note tone="info">
                Your account has been deleted. Your email and name have been removed. Thank you for
                being part of the community.
              </Note>
            </div>
          ) : null}

          {sentTo ? (
            <div className="mb-8">
              <Note>
                A sign-in link has been sent to <strong className="font-medium">{sentTo}</strong>.
                It expires in 15 minutes and can be used once.{' '}
                <a
                  className="underline decoration-[color:var(--color-accent)] underline-offset-4"
                  href={'/login' satisfies Route}
                >
                  Send another
                </a>
                .
              </Note>
            </div>
          ) : null}

          {errorKind ? (
            <div className="mb-8">
              <Note tone="error">{renderErrorMessage(errorKind)}</Note>
            </div>
          ) : null}

          <form action={requestMagicLinkAction}>
            <Field
              id="email"
              name="email"
              label="Email address"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              placeholder="you@example.com"
            />
            {nextPath ? <input type="hidden" name="next" value={nextPath} /> : null}
            <Button type="submit">
              Send sign-in link <ArrowRight size={16} aria-hidden />
            </Button>
          </form>

          <footer>
            <a href="/framework">Read the Governance Framework</a>
          </footer>
        </div>
      </section>
    </main>
  );
}

function renderErrorMessage(kind: string): string {
  switch (kind) {
    case 'rate_limited':
      return 'Too many sign-in attempts for this email in the last hour. Please try again later.';
    case 'dispatch_failed':
      return 'The email could not be sent right now. Please try again in a moment.';
    case 'invalid_email':
      return 'That email address does not look valid.';
    case 'invalid_token':
      return 'That sign-in link is no longer valid. Magic links are single-use and expire fifteen minutes after they are sent.';
    default:
      return 'Something went wrong. Please try again.';
  }
}
