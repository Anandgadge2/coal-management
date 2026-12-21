'use client';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowRight,
  ArrowUpRight,
  ArrowLeft,
  Pause,
  Play,
  ChevronDown,
  Boxes,
  Truck,
  Scale,
  Menu,
  X,
} from 'lucide-react';
import { Brand } from '@/components/Brand';

const slides = [
  {
    image: '/haul.webp',
    label: 'Dispatch',
    alt: 'Loaded haul truck on a mine road',
    title: 'Coal logistics,',
    accent: 'from pit to gate.',
    body: 'Coordinate supply, truck dispatch and weighbridge records across one shared workspace.',
    credit: 'Omid Roshan',
    source:
      'https://unsplash.com/photos/caterpillar-haul-truck-in-rocky-quarry-Evss0Whf5OI',
  },
  {
    image: '/loading.webp',
    label: 'Allocation',
    alt: 'Excavator loading a haul truck',
    title: 'Plan supply.',
    accent: 'Track demand.',
    body: 'Publish lifting windows, follow buyer requests in receipt order and see the tonnes still available.',
    credit: 'Vladimir Patkachakov',
    source:
      'https://unsplash.com/photos/yellow-and-black-truck-on-road-near-mountain-during-daytime-Mx6Xmf_nbRk',
  },
  {
    image: '/pit.webp',
    label: 'Reconciliation',
    alt: 'Wide view of machinery working in an open mine',
    title: 'Every lift,',
    accent: 'accounted for.',
    body: 'Compare the weight on each slip with reserved tonnes and review exceptions against the lifting ledger.',
    credit: 'Tim Altmann',
    source:
      'https://unsplash.com/photos/a-large-open-pit-with-machinery-in-the-middle-of-it-bdrrcW3t2uM',
  },
];
const steps = [
  {
    icon: Boxes,
    title: 'Supply & allocation',
    text: 'Publish a listing or request coal. Track the receipt through review and approval.',
    anchor: 'supply',
  },
  {
    icon: Truck,
    title: 'Fleet & gate passes',
    text: 'Assign a vehicle and driver, issue a trip pass and check it at the gate.',
    anchor: 'dispatch',
  },
  {
    icon: Scale,
    title: 'Weighbridge & reports',
    text: 'Record the net weight, investigate exceptions and download the lifting statement.',
    anchor: 'weights',
  },
];
export function Landing({ destination }: { destination: string }) {
  const [index, select] = useState(0);
  const [paused, pause] = useState(true);
  const [menu, open] = useState(false);
  const start = useRef<number | null>(null);
  const slide = slides[index]!;
  const enter = destination === '/login' ? 'Sign in' : 'My workspace';
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => pause(preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      if (!document.hidden) select((n) => (n + 1) % slides.length);
    }, 8000);
    return () => clearInterval(timer);
  }, [paused]);
  function show(n: number) {
    pause(true);
    select((n + slides.length) % slides.length);
  }
  return (
    <div
      className="landing"
      onKeyDown={(e) => {
        if (e.key === 'Escape') open(false);
      }}
    >
      <header>
        <Link href="/" aria-label="CoalFlow home">
          <Brand />
        </Link>
        <nav className={menu ? 'expanded' : ''} onClick={() => open(false)}>
          <a href="#overview">Home</a>
          <a href="#workflow">How it works</a>
          <Link href="/guide">Field guide</Link>
        </nav>
        <Link className="amber" href={destination}>
          {enter} <ArrowUpRight size={17} />
        </Link>
        <button
          className="navSwitch"
          aria-label="Toggle navigation"
          aria-expanded={menu}
          onClick={() => open(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
      </header>
      <main>
        <section
          id="overview"
          className="showcase"
          aria-label="CoalFlow operations"
          aria-roledescription="carousel"
          onTouchStart={(e) => (start.current = e.touches[0]?.clientX ?? null)}
          onTouchEnd={(e) => {
            const x = e.changedTouches[0]?.clientX;
            if (
              start.current != null &&
              x != null &&
              Math.abs(x - start.current) > 60
            )
              show(index + (x < start.current ? 1 : -1));
            start.current = null;
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') show(index + 1);
            if (e.key === 'ArrowLeft') show(index - 1);
          }}
        >
          {slides.map((s, i) => (
            <div
              className={'scene ' + (i === index ? 'current' : '')}
              key={s.image}
              aria-hidden={i !== index}
            >
              <Image
                src={s.image}
                alt={s.alt}
                fill
                sizes="100vw"
                preload={i === 0}
              />
            </div>
          ))}
          <div className="copy" aria-live={paused ? 'polite' : 'off'}>
            <div key={slide.label}>
              <p className="eyebrow">Coal operations platform</p>
              <h1>
                {slide.title}
                <br />
                <span>{slide.accent}</span>
              </h1>
              <p>{slide.body}</p>
            </div>
            <div className="homeActions">
              <Link href={destination} className="amber">
                {destination === '/login'
                  ? 'Enter workspace'
                  : 'Return to workspace'}
                <ArrowRight size={18} />
              </Link>
              <a href="#workflow">
                How it works <ChevronDown size={16} />
              </a>
            </div>
          </div>
          <div className="deck">
            <div className="arrows">
              <button
                aria-label="Previous slide"
                onClick={() => show(index - 1)}
              >
                <ArrowLeft />
              </button>
              <button aria-label="Next slide" onClick={() => show(index + 1)}>
                <ArrowRight />
              </button>
              <button
                aria-label={paused ? 'Play slideshow' : 'Pause slideshow'}
                onClick={() => pause(!paused)}
              >
                {paused ? <Play size={16} /> : <Pause size={16} />}
              </button>
              <span>0{index + 1} / 03</span>
            </div>
            <div className="thumbs">
              {slides.map((s, i) => (
                <button
                  key={s.label}
                  aria-pressed={i === index}
                  aria-label={'Show ' + s.label}
                  onClick={() => show(i)}
                >
                  <Image src={s.image} alt="" width={96} height={56} />
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        </section>
        <section id="workflow">
          <p className="eyebrow">How it works</p>
          <h2>Follow a shipment</h2>
          <div className="stepGrid">
            {steps.map(({ icon: Icon, title, text, anchor }, i) => (
              <a key={anchor} href={'/guide#' + anchor}>
                <div>
                  <Icon size={26} />
                  <span>0{i + 1}</span>
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
                <strong>
                  View steps <ArrowRight size={16} />
                </strong>
              </a>
            ))}
          </div>
        </section>
      </main>
      <footer>
        <Brand />
        <small>
          Photography from Unsplash ·{' '}
          {slides.map((s) => (
            <a key={s.credit} href={s.source}>
              {s.credit}
            </a>
          ))}
        </small>
        <a href="#overview">Back to top ↑</a>
      </footer>
    </div>
  );
}
