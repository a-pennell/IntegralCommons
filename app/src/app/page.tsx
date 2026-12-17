import { ArrowRight, House, MessagesSquare, Sprout, UserRound, Plus } from 'lucide-react';
import { Wordmark } from '@/components/ui/wordmark';
import { StatusStamp } from '@/components/ui/status-stamp';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { eq, and, isNull } from 'drizzle-orm';
import { db } from '@/db';
import { spaces, memberships, neighborhoods, neighborhoodMemberships } from '@/db/schema';
import { requireSession } from '@/server/auth';
import type { Route } from 'next';

export default async function HubPage() {
  const session = await requireSession();
  if (!session.ok) redirect('/login');

  const memberId = session.value.memberId;

  // Load all spaces and neighborhoods the member belongs to, in parallel.
  const [mySpaces, myNeighborhoods] = await Promise.all([
    db
      .select({
        slug: spaces.slug,
        name: spaces.name,
        bootstrapCompletedAt: spaces.bootstrapCompletedAt,
      })
      .from(spaces)
      .innerJoin(
        memberships,
        and(eq(memberships.spaceId, spaces.id), eq(memberships.memberId, memberId)),
      )
      .orderBy(spaces.name),
    db
      .select({
        slug: neighborhoods.slug,
        name: neighborhoods.name,
      })
      .from(neighborhoods)
      .innerJoin(
        neighborhoodMemberships,
        and(
          eq(neighborhoodMemberships.neighborhoodId, neighborhoods.id),
          eq(neighborhoodMemberships.memberId, memberId),
          isNull(neighborhoodMemberships.leftAt),
        ),
      )
      .where(eq(neighborhoods.status, 'active'))
      .orderBy(neighborhoods.name),
  ]);

  // If the member has exactly one space and no neighborhoods, go straight in.
  if (mySpaces.length === 1 && myNeighborhoods.length === 0) {
    redirect(`/spaces/${mySpaces[0]!.slug}` as Route);
  }

  return (
    <>
      <header className="ic-homebar">
        <Wordmark />
        <Link href="/account" className="ic-anchor">
          <UserRound size={17} aria-hidden />
          Account
        </Link>
      </header>
      <main className="ic-home">
        <div className="ic-hubtitle">
          <h1>Your communities</h1>
        </div>
        <section className="ic-placegroup">
          <div>
            <h2>
              <MessagesSquare size={22} aria-hidden />
              CommonGround
            </h2>
            <p>Raise an issue, hear different perspectives and record what the group decides.</p>
          </div>
          <div>
            {mySpaces.map((space) => (
              <Link key={space.slug} className="ic-place" href={`/spaces/${space.slug}` as Route}>
                <strong>{space.name}</strong>
                <StatusStamp status={space.bootstrapCompletedAt ? 'in_session' : 'in_recess'} />
                <ArrowRight size={18} aria-hidden />
              </Link>
            ))}
            {!mySpaces.length && <p>Start a space or ask a member for an invitation.</p>}
            <div className="ic-links">
              <Link href="/spaces/new">
                <Plus size={15} />
                New space
              </Link>
            </div>
          </div>
        </section>
        <section className="ic-placegroup">
          <div>
            <h2>
              <House size={22} aria-hidden />
              Local Commons
            </h2>
            <p>Find tools to borrow, offer a hand or ask a neighbor for help.</p>
          </div>
          <div>
            {myNeighborhoods.map((n) => (
              <Link key={n.slug} className="ic-place" href={`/neighborhoods/${n.slug}` as Route}>
                <strong>{n.name}</strong>
                <ArrowRight size={18} aria-hidden />
              </Link>
            ))}
            <div className="ic-links">
              <Link href="/neighborhoods">Browse neighborhoods</Link>
              <Link href="/neighborhoods/new">
                <Plus size={15} />
                New neighborhood
              </Link>
            </div>
          </div>
        </section>
        <section className="ic-placegroup">
          <div>
            <h2>
              <Sprout size={22} aria-hidden />
              Synapse
            </h2>
            <p>See which farms have food to share and which producers need supplies.</p>
          </div>
          <div>
            <Link href="/synapse" className="ic-place">
              <strong>Regional food network</strong>
              <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
        </section>
      </main>
    </>
  );
}
