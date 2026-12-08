import type { ResourceAttrs } from '../data/types';
import { ACCESS_CATEGORIES, formatLabel, statusLabel } from '../data/access';
import type { AccessAnswer } from '../data/types';
import { resourceMeta } from '../graph/cardSections';
import RichText from './RichText';

/** A resource on its card: the link, what kind it is and how long it takes, and what access it provides (Decision 64). */
export default function ResourceInfo({ attrs, headingId }: { attrs: ResourceAttrs; headingId: string }) {
  const access = attrs.access;
  const listed = (want: AccessAnswer) =>
    ACCESS_CATEGORIES.map((c) => ({ ...c, capabilities: c.capabilities.filter((x) => access?.answers[x.key] === want) })).filter(
      (c) => c.capabilities.length,
    );
  const provides = listed('yes');
  const rest = (['no', 'unsure'] as const).map((k) => ({ k, groups: listed(k) }));
  const count = (groups: ReturnType<typeof listed>) => groups.reduce((n, c) => n + c.capabilities.length, 0);
  return (
    <div className="rel-block">
      <a className="concept-resource-link" href={attrs.link} target="_blank" rel="noreferrer">
        Open resource ↗
      </a>
      <p className="concept-resource-meta">{resourceMeta(attrs)}</p>
      <section className="resource-access" aria-labelledby={headingId}>
        <h3 className="block-heading" id={headingId}>
          Access
        </h3>
        {access ? (
          <>
            <p className="resource-access-meta">
              <span className={`access-status-chip access-status-${access.status}`}>{statusLabel(access.status)}</span>
              {formatLabel(access.format)}
            </p>
            {provides.length ? (
              provides.map((c) => (
                <div key={c.key} className="resource-access-group">
                  <p className="resource-access-category">{c.label}</p>
                  <ul className="resource-access-list">
                    {c.capabilities.map((x) => (
                      <li key={x.key}>
                        <span aria-hidden>✓ </span>
                        {x.label}
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            ) : (
              <p className="concept-empty">Nothing confirmed yet.</p>
            )}
            {rest.some((r) => r.groups.length) && (
              <details className="resource-access-more">
                <summary>
                  {[
                    count(rest[0].groups) ? `Doesn't provide (${count(rest[0].groups)})` : '',
                    count(rest[1].groups) ? `Not sure (${count(rest[1].groups)})` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </summary>
                {rest
                  .filter((r) => r.groups.length)
                  .map((r) => (
                    <div key={r.k}>
                      <p className="resource-access-category">{r.k === 'no' ? "Doesn't provide" : 'Not sure'}</p>
                      <ul className="resource-access-list resource-access-list-muted">
                        {r.groups.flatMap((c) => c.capabilities).map((x) => (
                          <li key={x.key}>
                            <span aria-hidden>{r.k === 'no' ? '✗ ' : '? '}</span>
                            {x.label}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </details>
            )}
          </>
        ) : (
          <p className="concept-empty">Not assessed yet.</p>
        )}
        {attrs.accessibility && <RichText source={attrs.accessibility} />}
      </section>
    </div>
  );
}
