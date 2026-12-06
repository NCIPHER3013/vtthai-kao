import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';

const offers = [
  {
    id: 'package',
    name: 'Catering Packages',
    price: '$25 per person',
    details: 'Minimum 10 people. Order at least 2 days ahead. You can swap either main for a dish on our menu; we’ll confirm your total when we quote.',
    rows: [
      ['2 entrées', 'Spring rolls and curry puffs'],
      ['2 mains', 'Cashew beef and green curry chicken'],
      ['Included', 'Steamed rice. Drinks not included.'],
    ],
  },
  {
    id: 'trays',
    name: 'Catering Trays',
    price: 'From $65 per tray',
    details: 'Choose chicken, beef, tofu or vegetables for standard dishes. A 10% deposit secures your date. Free local delivery for catering tray orders over $500, subject to confirmation of your address and date. Regular online orders remain pickup only.',
    rows: [
      ['$65 · 2-litre trays', 'Green, red, yellow or panang curry; tom yum or tom kha; larb, beef salad or som tum; stir-fries; pad Thai, pad see ew or pad kee mao; and fried rice.'],
      ['$75 · premium trays', 'Massaman beef or lamb, red duck curry, or prawn and seafood dishes.'],
      ['$65 · entrée trays, 40 pieces', 'Spring rolls, curry puffs, chicken satay or pumpkin fritters.'],
      ['$75 · entrée trays, 40 pieces', 'Golden bags, fish cakes, prawn spring rolls, prawn dim sims or calamari rings.'],
      ['$25 · steamed jasmine rice', 'Per tray.'],
    ],
  },
  {
    id: 'bento',
    name: 'Individual Bento Boxes',
    price: '$19.90 per box',
    details: 'Full-size meals packed individually for office lunches, school functions and events. Minimum 10 boxes. Order at least 2 days ahead.',
    rows: [['In every box', 'Steamed rice, one main and one entrée.']],
  },
] as const;

const photos = [
  ['red-green-curry-trays', 'Red beef curry and green chicken curry trays'],
  ['entree-platter', 'Mixed Thai entrée platter'],
  ['pad-see-ew-tray', 'Pad see ew noodle tray'],
  ['fried-rice-tray', 'Thai fried rice tray'],
  ['spring-roll-tray', 'Spring rolls with sweet chilli sauce'],
  ['green-curry-tray', 'Green curry tray'],
] as const;

const whatsapp = 'https://wa.me/61452646666';
const control = 'mt-1 w-full rounded-lg border border-white/20 bg-[color:var(--vt-bg)] px-3 py-2 text-[color:var(--vt-text)]';
const button = 'vt-btn-primary inline-block rounded-full px-5 py-2.5 text-sm font-semibold';

function earliestDate() {
  const dateParts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Melbourne', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts();
  const get = (type: string) => Number(dateParts.find((part) => part.type === type)?.value);
  return new Date(Date.UTC(get('year'), get('month') - 1, get('day') + 2)).toISOString().slice(0, 10);
}

export default function CateringPage() {
  const [kind, setKind] = useState<string>('package');
  const [error, setError] = useState('');
  useEffect(() => {
    const previous = document.title;
    document.title = 'Thai Catering in Vermont South | Vermont Thai';
    return () => { document.title = previous; };
  }, []);

  function quote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const read = (key: string) => String(data.get(key) ?? '').trim();
    const offer = offers.find((entry) => entry.id === kind);
    if (!offer || !read('name')) {
      setError('Please enter your name and choose an option.');
      return;
    }
    if (read('date') < earliestDate()) {
      setError('Please choose a date at least 2 days ahead.');
      return;
    }
    if (Number(read('quantity')) < (kind === 'trays' ? 1 : 10)) {
      setError('Packages and bento boxes start at 10. Choose trays for smaller groups.');
      return;
    }
    if (read('service') === 'Check catering delivery' && !read('suburb')) {
      setError('Please enter your suburb so we can check catering delivery.');
      return;
    }
    setError('');
    const lines = [
      'Hi Vermont Thai, I’d like a catering quote.',
      'Name: ' + read('name'),
      'Option: ' + offer.name,
      'Event date: ' + read('date'),
      read('time') && 'Time: ' + read('time'),
      (kind === 'bento' ? 'Boxes: ' : 'Guests: ') + read('quantity'),
      'Service: ' + read('service'),
      read('suburb') && 'Suburb: ' + read('suburb'),
      read('notes') && 'Preferred dishes / dietary requests: ' + read('notes'),
    ];
    window.location.assign(whatsapp + '?text=' + encodeURIComponent(lines.filter(Boolean).join('\n')));
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <p className="vt-overline">Vermont Thai · Catering</p>
      <h1 className="mt-2 text-4xl font-semibold tracking-tight md:text-5xl">Thai Catering in Vermont South</h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[color:var(--vt-muted)]">
        Planning an office lunch, birthday or family get-together? Choose a per-person meal, trays for the table, or individual bento boxes.
      </p>
      <a className={button + ' mt-5'} href={whatsapp + '?text=' + encodeURIComponent('Hi Vermont Thai, I’d like a catering quote. Date: ; guest count: ; suburb: ')} target="_blank" rel="noopener noreferrer">WhatsApp 0452 646 666</a>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {offers.map((offer) => (
          <section key={offer.id} className="vt-glass flex flex-col rounded-2xl p-5">
            <h2 className="text-xl font-semibold">{offer.name}</h2>
            <p className="mt-1 text-lg font-semibold text-[color:var(--vt-accent)]">{offer.price}</p>
            <p className="mt-2 text-sm text-[color:var(--vt-muted)]">{offer.details}</p>
            <dl className="my-4 space-y-3 text-sm">
              {offer.rows.map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd className="text-[color:var(--vt-muted)]">{value}</dd></div>)}
            </dl>
            <a href="#quote" className={button + ' mt-auto self-start'} onClick={() => { setKind(offer.id); setError(''); }}>Get a quote</a>
          </section>
        ))}
      </div>
      <section className="mt-10" aria-label="Catering gallery">
        <h2 className="mb-3 text-xl font-semibold">From the catering menu</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {photos.map(([file, alt]) => <img key={file} src={'/catering/' + file + '.webp'} alt={alt} loading="lazy" decoding="async" className="aspect-[4/3] w-full rounded-xl object-cover" />)}
        </div>
      </section>
      <section id="quote" className="vt-glass mt-10 scroll-mt-24 rounded-2xl p-5 sm:p-7">
        <h2 className="text-xl font-semibold">Get a catering quote</h2>
        <p className="mt-2 text-sm text-[color:var(--vt-muted)]">Tell us your date and what you’d like. This opens a draft in WhatsApp for you to send. Your booking isn’t confirmed until we reply.</p>
        <form className="mt-5 grid gap-4 text-sm sm:grid-cols-2" onSubmit={quote}>
          <label>What would you like?<select className={control} value={kind} onChange={(e) => { setKind(e.target.value); setError(''); }}>{offers.map((offer) => <option key={offer.id} value={offer.id}>{offer.name}</option>)}</select></label>
          <label>Your name<input name="name" required maxLength={100} autoComplete="name" className={control} /></label>
          <label>Event date<input name="date" type="date" min={earliestDate()} required className={control} /></label>
          <label>Event time (optional)<input name="time" type="time" className={control} /></label>
          <label>{kind === 'bento' ? 'Number of boxes' : 'Guest count'}<input name="quantity" type="number" min={kind === 'trays' ? 1 : 10} max={2000} required className={control} /></label>
          <label>Pickup or delivery<select name="service" className={control}><option>Pickup from Vermont Thai</option><option>Check catering delivery</option></select></label>
          <label>Suburb (required for delivery)<input name="suburb" autoComplete="address-level2" maxLength={100} className={control} /></label>
          <label className="sm:col-span-2">Preferred dishes and dietary requests<textarea name="notes" rows={3} maxLength={600} className={control} /></label>
          {error && <p role="alert" className="text-red-300 sm:col-span-2">{error}</p>}
          <div className="sm:col-span-2"><button className={button} type="submit">Continue to WhatsApp</button></div>
        </form>
      </section>
      <p className="mt-6 text-sm text-[color:var(--vt-muted)]">Pickup: 503A Burwood Hwy, Vermont South VIC 3133 · <Link to="/order" className="underline">See our regular menu</Link></p>
    </main>
  );
}
