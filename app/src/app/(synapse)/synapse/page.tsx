import Link from 'next/link';
import { ArrowRight, ArrowUpRight, ArrowDownLeft, Tractor, ArrowLeftRight } from 'lucide-react';
import { listActiveProducers, listActiveDeclarations, listProposals } from '@/server/synapse';

export default async function SynapseOverviewPage() {
  const [producers, declarations, proposals] = await Promise.all([
    listActiveProducers(),
    listActiveDeclarations(),
    listProposals(),
  ]);

  const surpluses = declarations.filter((d) => d.kind === 'surplus');
  const shortages = declarations.filter((d) => d.kind === 'shortage');
  const pendingProposals = proposals.filter((p) => p.status === 'proposed');

  return (
    <main className="ic-content">
      <h1>Regional food network</h1>
      <p className="ic-intro">
        See what producers have to share and where supplies are running short. Each transfer needs
        everyone’s consent.
      </p>
      <section className="ic-placegroup">
        <div>
          <h2>
            <ArrowUpRight size={20} aria-hidden />
            Surpluses
          </h2>
          <p>Food and supplies available in the region.</p>
        </div>
        <div>
          <Link className="ic-place" href="/synapse/declarations?kind=surplus">
            <strong>
              {surpluses.length} available {surpluses.length === 1 ? 'supply' : 'supplies'}
            </strong>
            <ArrowRight size={17} />
          </Link>
          {surpluses.slice(0, 3).map((item) => (
            <Link key={item.id} href={`/synapse/declarations/${item.id}`} className="ic-place">
              <strong>{item.resourceDetail || item.producer.orgName}</strong>
              {item.resourceDetail && item.producer.orgName}
              <ArrowRight size={17} />
            </Link>
          ))}
        </div>
      </section>
      <section className="ic-placegroup">
        <div>
          <h2>
            <ArrowDownLeft size={20} aria-hidden />
            Shortages
          </h2>
          <p>Requests for food or supplies from producers.</p>
        </div>
        <div>
          <Link className="ic-place" href="/synapse/declarations?kind=shortage">
            <strong>
              {shortages.length} open {shortages.length === 1 ? 'request' : 'requests'}
            </strong>
            <ArrowRight size={17} />
          </Link>
          {shortages.slice(0, 3).map((item) => (
            <Link key={item.id} href={`/synapse/declarations/${item.id}`} className="ic-place">
              <strong>{item.resourceDetail || item.producer.orgName}</strong>
              {item.resourceDetail && item.producer.orgName}
              <ArrowRight size={17} />
            </Link>
          ))}
        </div>
      </section>
      <section className="ic-placegroup">
        <div>
          <h2>
            <ArrowLeftRight size={20} aria-hidden />
            Proposed transfers
          </h2>
          <p>Check who has agreed to an allocation.</p>
        </div>
        <div>
          <Link className="ic-place" href="/synapse/allocations">
            <strong>
              {pendingProposals.length} {pendingProposals.length === 1 ? 'proposal' : 'proposals'}{' '}
              awaiting consent
            </strong>
            <ArrowRight size={17} />
          </Link>
        </div>
      </section>
      <section className="ic-placegroup">
        <div>
          <h2>
            <Tractor size={20} aria-hidden />
            Producers
          </h2>
          <p>Find farms and cooperatives in the network.</p>
        </div>
        <div>
          <Link className="ic-place" href="/synapse/producers">
            <strong>
              {producers.length} registered {producers.length === 1 ? 'producer' : 'producers'}
            </strong>
            <ArrowRight size={17} />
          </Link>
        </div>
      </section>
    </main>
  );
}
