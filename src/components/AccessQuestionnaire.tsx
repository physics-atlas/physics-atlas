import { useEffect } from 'react';
import { ACCESS_ANSWERS, ACCESS_FORMATS, ACCESS_STATUSES, FORMAT_FROM_MEDIA, accessQuestions, formatLabel, isAccessAnswer } from '../data/access';
import type { Draft } from '../community/draft';

/**
 * An educational resource's access assessment (Decision 64), in three steps:
 * what kind of resource it is (which decides the questions), observable
 * questions by kind of access, and how the answers were established. Every
 * question needs an answer; "Not sure" is always one.
 */
export default function AccessQuestionnaire({
  draft,
  update,
  fieldId,
}: {
  draft: Draft;
  update: (change: (d: Draft) => Draft) => void;
  fieldId: (name: string) => string;
}) {
  // A draft saved before the kind was tied to "Kind of resource" may have none yet.
  const tied = FORMAT_FROM_MEDIA[draft.mediaType];
  useEffect(() => {
    if (tied && !draft.accessFormat) update((d) => ({ ...d, accessFormat: tied }));
  }, [tied, draft.accessFormat, update]);
  const categories = accessQuestions(draft.accessFormat);
  const answered = (key: string) => isAccessAnswer(draft.accessAnswers[key] ?? '');
  const total = categories.reduce((n, c) => n + c.capabilities.length, 0);
  const done = categories.reduce((n, c) => n + c.capabilities.filter((x) => answered(x.key)).length, 0);
  const answer = (key: string, value: string) =>
    update((d) => ({ ...d, accessAnswers: { ...d.accessAnswers, [key]: value } }));
  const unsureForRest = (keys: string[]) =>
    update((d) => ({
      ...d,
      accessAnswers: { ...d.accessAnswers, ...Object.fromEntries(keys.filter((k) => !answered(k)).map((k) => [k, 'unsure'])) },
    }));

  return (
    <fieldset className="draft-variables access-questionnaire">
      <legend className="draft-label">Access</legend>
      <p className="draft-hint">
        What access this resource provides, so people can find what suits them. The questions are about what the
        resource does, not about who uses it. Answer what you can see; choose <strong>Not sure</strong> where you
        can't tell. It takes a few minutes.
      </p>

      {/* The kind follows "Kind of resource" above; asked here only when that is "Other". */}
      {draft.mediaType === 'other' ? (
        <>
          <label className="draft-label access-step" htmlFor={fieldId('access')}>
            1. What kind of resource is it?
          </label>
          <select
            id={fieldId('access')}
            className="draft-input"
            value={draft.accessFormat}
            onChange={(e) => update((d) => ({ ...d, accessFormat: e.target.value }))}
          >
            <option value="">Choose…</option>
            {ACCESS_FORMATS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </>
      ) : (
        <p className="draft-hint access-step" id={fieldId('access')}>
          {FORMAT_FROM_MEDIA[draft.mediaType] ? (
            <>
              1. Kind: <strong>{formatLabel(draft.accessFormat || FORMAT_FROM_MEDIA[draft.mediaType])}</strong>, from{' '}
              <strong>Kind of resource</strong> above.
            </>
          ) : (
            <>
              1. Choose the <strong>Kind of resource</strong> above first: the questions depend on it.
            </>
          )}
        </p>
      )}

      {categories.length > 0 && (
        <>
          <p className="draft-label access-step">
            2. Does it provide these? <span className="access-progress">{`${done} of ${total} answered`}</span>
          </p>
          {categories.map((c, i) => {
            const left = c.capabilities.filter((x) => !answered(x.key));
            return (
              <details key={c.key} className="access-category" open={i === 0}>
                <summary>
                  <span className="access-category-name">{c.label}</span>
                  <span className={left.length ? 'access-count' : 'access-count access-count-done'}>
                    {left.length ? `${c.capabilities.length - left.length} of ${c.capabilities.length}` : '✓ All answered'}
                  </span>
                </summary>
                {c.capabilities.map((x) => (
                  <fieldset key={x.key} className="access-question">
                    <legend>{x.question}</legend>
                    <div className="access-answers">
                      {ACCESS_ANSWERS.map((a) => (
                        <label key={a.key} className="access-answer">
                          <input
                            type="radio"
                            name={`${fieldId('access')}-${x.key}`}
                            value={a.key}
                            checked={draft.accessAnswers[x.key] === a.key}
                            onChange={() => answer(x.key, a.key)}
                          />
                          {a.label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ))}
                {left.length > 0 && (
                  <button type="button" className="draft-button" onClick={() => unsureForRest(left.map((x) => x.key))}>
                    {`Not sure for the ${left.length} left in ${c.label.toLowerCase()}`}
                  </button>
                )}
              </details>
            );
          })}
        </>
      )}

      <fieldset className="access-question access-status">
        <legend className="draft-label access-step">3. How were these answers established?</legend>
        {ACCESS_STATUSES.map((s) => (
          <label key={s.key} className="access-status-option">
            <input
              type="radio"
              name={`${fieldId('access')}-status`}
              value={s.key}
              checked={draft.accessStatus === s.key}
              onChange={() => update((d) => ({ ...d, accessStatus: s.key }))}
            />
            <span>
              <strong>{s.label}</strong>
              <span className="draft-hint">{s.description}</span>
            </span>
          </label>
        ))}
        <p className="draft-hint">
          An automatic checker only confirms what it tests; it never makes a whole resource “checked”.
        </p>
      </fieldset>
    </fieldset>
  );
}
