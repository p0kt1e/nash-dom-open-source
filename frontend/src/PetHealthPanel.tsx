import { useEffect, useState, type FormEvent } from 'react';

type Pet = { id: number; name: string };
export type PetHealth = {
  id: number;
  pet_id: number;
  kind: 'vaccination' | 'deworming' | 'parasites';
  last_done_on: string;
  next_due_on: string | null;
};

const procedures: { kind: PetHealth['kind']; title: string }[] = [
  { kind: 'vaccination', title: '💉 Прививка' },
  { kind: 'deworming', title: '💊 От глистов' },
  { kind: 'parasites', title: '🐾 От блох и клещей' },
];

const readableDate = (iso: string | null | undefined) =>
  iso ? new Date(iso + 'T00:00:00').toLocaleDateString('ru-RU') : 'Не указано';

function Procedure({
  pet,
  kind,
  title,
  entry,
  save,
}: {
  pet: Pet;
  kind: PetHealth['kind'];
  title: string;
  entry?: PetHealth;
  save: (petId: number, kind: PetHealth['kind'], last: string, next: string) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [last, setLast] = useState(entry?.last_done_on || '');
  const [next, setNext] = useState(entry?.next_due_on || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) {
      setLast(entry?.last_done_on || '');
      setNext(entry?.next_due_on || '');
    }
  }, [entry?.last_done_on, entry?.next_due_on, editing]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!last || (next && next < last)) return;
    setSaving(true);
    try {
      if (await save(pet.id, kind, last, next)) setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="meal">
      <strong>{title}</strong>
      {!editing ? (
        <>
          <small>Последняя: {readableDate(entry?.last_done_on)}</small>
          <small>Следующая: {readableDate(entry?.next_due_on)}</small>
          <button className="outline" type="button" onClick={() => setEditing(true)}>
            {entry ? 'Изменить даты' : 'Указать даты'}
          </button>
        </>
      ) : (
        <form className="stack" onSubmit={submit}>
          <label>
            Последняя процедура
            <input required type="date" value={last}
              max={new Date().toLocaleDateString('en-CA')}
              onChange={e => setLast(e.target.value)} />
          </label>
          <label>
            Следующая процедура
            <input type="date" value={next} min={last || undefined}
              onChange={e => setNext(e.target.value)} />
          </label>
          <div className="actions">
            <button type="submit" disabled={saving || !last || !!(next && next < last)}>
              {saving ? 'Сохраняем…' : 'Сохранить'}
            </button>
            <button type="button" className="outline" onClick={() => setEditing(false)}>
              Отмена
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function PetHealthPanel({
  pets,
  entries,
  save,
}: {
  pets: Pet[];
  entries: PetHealth[];
  save: (petId: number, kind: PetHealth['kind'], last: string, next: string) => Promise<boolean>;
}) {
  return (
    <section className="card">
      <h2>💗 Прививки и обработки</h2>
      <p className="muted">Укажи последнюю дату и, если известна, следующую по рекомендации ветеринара. Бот напомнит за 7 и за 1 день, а также в день процедуры.</p>
      {pets.map(pet => (
        <div className="pet-health-group" key={pet.id}>
          <h3>🐾 {pet.name}</h3>
          {procedures.map(({ kind, title }) => (
            <Procedure key={kind} pet={pet} kind={kind} title={title}
              entry={entries.find(e => e.pet_id === pet.id && e.kind === kind)}
              save={save} />
          ))}
        </div>
      ))}
      {!pets.length && <p className="muted">Пока нет карточек кошек.</p>}
    </section>
  );
}
