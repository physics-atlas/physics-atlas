import { useEffect, useId, useRef, useState } from 'react';
import { loginHref } from '../community/api';
import type { Me } from '../community/api';
import { ROLE_LABELS, createMap, listMaps } from '../maps/api';
import type { MapSummary } from '../maps/api';
import { isPlainClick, mapHref } from '../lib/pageLinks';

// "My maps" (Decision 50, Phase 2): the personal maps someone is a member of,
// and — for those marked "maps" in community/experts.json — a new one. Each map is
// one row, all of it a link: its title, then its role, size and last change; those
// they own first, then those shared with them (Decision 61).

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** "today", "yesterday", "3 days ago", "2 months ago"… */
function updatedAgo(iso: string, now = Date.now()): string {
  const days = Math.floor((now - Date.parse(iso)) / 86_400_000);
  if (!Number.isFinite(days)) return '';
  const say = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  if (days < 30) return say.format(-Math.max(days, 0), 'day');
  if (days < 365) return say.format(-Math.floor(days / 30), 'month');
  return say.format(-Math.floor(days / 365), 'year');
}

function MapRows({ maps, onOpen, shared }: { maps: MapSummary[]; onOpen: (id: string) => void; shared: boolean }) {
  return (
    <ul className="maps-list">
      {maps.map((m) => (
        <li key={m.id}>
          <a
            className="maps-row"
            href={mapHref(m.id)}
            onClick={(e) => {
              if (!isPlainClick(e)) return;
              e.preventDefault();
              onOpen(m.id);
            }}
          >
            <span className="maps-row-title">{m.title}</span>
            <span className="maps-row-meta">
              <span className={`role-chip role-chip-${m.role}`}>{ROLE_LABELS[m.role]}</span>
              {shared && m.owner && <span>by @{m.owner}</span>}
              {typeof m.concepts === 'number' && <span>{plural(m.concepts, 'concept')}</span>}
              {typeof m.members === 'number' && <span>{plural(m.members, 'member')}</span>}
              {m.updatedAt && <span>updated {updatedAgo(m.updatedAt)}</span>}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

interface MapsViewProps {
  /** Who is signed in; null while unknown or without a backend */
  me: Me | null;
  onOpen: (id: string) => void;
}

export default function MapsView({ me, onOpen }: MapsViewProps) {
  const [maps, setMaps] = useState<MapSummary[] | null>(null);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const signedIn = Boolean(me?.user);
  const owned = maps?.filter((m) => m.role === 'owner') ?? [];
  const shared = maps?.filter((m) => m.role !== 'owner') ?? [];
  const ids = { owned: useId(), shared: useId() };

  useEffect(() => {
    document.title = 'My maps — Physics Atlas';
    headingRef.current?.focus();
  }, []);
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    void listMaps().then((r) => {
      if (!live) return;
      if (r.ok) setMaps(r.value.maps);
      else setError(r.error);
    });
    return () => {
      live = false;
    };
  }, [signedIn]);

  return (
    <div className="feedback-view">
      <div className="feedback-panel maps-view">
        <h1 ref={headingRef} tabIndex={-1}>
          My maps
        </h1>
        <p>
          Personal maps are built on the atlas: they use its concepts as they are, and add their own. Only the people a map’s
          owner adds can open it.
        </p>
        {!me?.configured && <p className="draft-warning">Personal maps need the site’s backend, which isn’t running here.</p>}
        {me?.configured && !signedIn && (
          <p>
            <a className="draft-button community-signin" href={loginHref('/?mode=maps')}>
              Sign in with GitHub
            </a>{' '}
            to see the maps you’re a member of.
          </p>
        )}
        {error && (
          <p className="draft-warning" role="alert">
            {error}
          </p>
        )}
        {signedIn && maps === null && !error && <p>Loading your maps…</p>}
        {maps && maps.length === 0 && <p>You’re not a member of any map yet.</p>}
        {owned.length > 0 && (
          <section className="maps-group" aria-labelledby={ids.owned}>
            <h2 className="map-panel-heading map-section-title" id={ids.owned}>
              Your maps ({owned.length})
            </h2>
            <MapRows maps={owned} onOpen={onOpen} shared={false} />
          </section>
        )}
        {shared.length > 0 && (
          <section className="maps-group" aria-labelledby={ids.shared}>
            <h2 className="map-panel-heading map-section-title" id={ids.shared}>
              Shared with you ({shared.length})
            </h2>
            <MapRows maps={shared} onOpen={onOpen} shared />
          </section>
        )}
        {me?.canMakeMaps && (
          <form
            className="map-panel-row"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!title.trim()) return;
              setBusy(true);
              const r = await createMap(title.trim());
              setBusy(false);
              if (r.ok) onOpen(r.value.id);
              else setError(r.error);
            }}
          >
            <label htmlFor={titleId}>New map’s title</label>
            <input id={titleId} className="draft-input" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
            <button type="submit" className="draft-button draft-button-primary" disabled={busy || !title.trim()}>
              Create
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
