import { useState } from 'react';
import { Heart, LockKeyhole, Sprout } from 'lucide-react';

const slides = [
  {
    eyebrow: 'A SPACE THAT IS YOURS',
    title: 'Your story deserves a beautiful space.',
    body: 'CHERRY helps you preserve memories, thoughts and moments that matter.',
    icon: Sprout,
    button: 'Get Started'
  },
  {
    eyebrow: 'PRIVATE BY DESIGN',
    title: 'Private by design',
    body: 'Your data is encrypted and only you can access it. Always.',
    icon: LockKeyhole,
    button: 'Next'
  },
  {
    eyebrow: 'MADE TO LAST',
    title: 'Memories that last forever.',
    body: 'Organize, rediscover and relive your special moments anytime.',
    icon: Heart,
    button: "Let's Go"
  }
];

export default function WelcomeScreen({ onComplete }) {
  const [activeSlide, setActiveSlide] = useState(0);
  const slide = slides[activeSlide];
  const Icon = slide.icon;

  function advance() {
    if (activeSlide < slides.length - 1) {
      setActiveSlide(current => current + 1);
      return;
    }

    onComplete?.();
  }

  return (
    <main className="cherry-welcome-screen onboarding-screen">
      <section className={`welcome-card onboarding-card onboarding-slide-${activeSlide + 1}`}>
        <div className="onboarding-wordmark" aria-label="CHERRY">
          <Sprout size={24} strokeWidth={1.5} />
          <span>CHERRY</span>
        </div>

        <div className="onboarding-art" aria-hidden="true">
          <span className="onboarding-leaf onboarding-leaf-one" />
          <span className="onboarding-leaf onboarding-leaf-two" />
          <span className="onboarding-leaf onboarding-leaf-three" />
          <div className="onboarding-icon"><Icon size={34} strokeWidth={1.5} /></div>
          <span className="onboarding-berry onboarding-berry-one" />
          <span className="onboarding-berry onboarding-berry-two" />
        </div>

        <div className="onboarding-copy">
          <span className="onboarding-eyebrow">{slide.eyebrow}</span>
          <h1>{slide.title}</h1>
          <p>{slide.body}</p>
        </div>

        <div className="onboarding-progress" aria-label={`Step ${activeSlide + 1} of ${slides.length}`}>
          {slides.map((item, index) => (
            <span key={item.eyebrow} className={index === activeSlide ? 'active' : ''} />
          ))}
        </div>

        <button type="button" className="primary-button onboarding-continue" onClick={advance}>
          {slide.button}
        </button>

        {activeSlide > 0 && (
          <button type="button" className="onboarding-skip" onClick={() => setActiveSlide(0)}>
            Back to the beginning
          </button>
        )}
      </section>
    </main>
  );
}
