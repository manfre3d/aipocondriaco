import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ConsultationStore } from '../../core/consultation.store';
import { Message, PatientRecord } from '../../core/models';
import { ConsultationComponent } from './consultation.component';

const GREETING: Message = { role: 'doctor', text: '<p>Buongiorno.</p>' };

class FakeStore {
  readonly messages = signal<Message[]>([GREETING]);
  readonly scores = signal<number[]>([]);
  readonly record = signal<PatientRecord>({});
  readonly streaming = signal(false);
  readonly measuring = signal(false);
  readonly painting = signal(false);
  readonly error = signal<string | null>(null);
  readonly busy = computed(() => this.streaming() || this.measuring());
  readonly score = computed(() => this.scores().at(-1) ?? null);
  readonly verdictReady = computed(() => this.scores().length > 0 && !this.busy());
  readonly suspended = computed(() => this.messages().some((message) => message.serious));
  readonly clearError = jasmine.createSpy('clearError');
  readonly send = jasmine.createSpy('send').and.resolveTo(true);
  readonly reset = jasmine.createSpy('reset').and.resolveTo(true);
}

describe('ConsultationComponent', () => {
  let store: FakeStore;
  let fixture: ComponentFixture<ConsultationComponent>;
  let page: HTMLElement;

  const find = <T extends HTMLElement>(selector: string) => page.querySelector<T>(selector)!;
  const field = () => find<HTMLTextAreaElement>('textarea');
  const button = (label: string) =>
    Array.from(page.querySelectorAll('button')).find((el) => el.textContent?.trim() === label)!;
  const type = (text: string) => {
    field().value = text;
    field().dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const press = (init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init });
    field().dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };
  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(() => {
    store = new FakeStore();
    TestBed.configureTestingModule({
      imports: [ConsultationComponent],
      providers: [provideRouter([{ path: 'consulto', component: ConsultationComponent }]), { provide: ConsultationStore, useValue: store }],
    });
    fixture = TestBed.createComponent(ConsultationComponent);
    page = fixture.nativeElement;
    fixture.detectChanges();
  });

  describe('sending a symptom', () => {
    it('sends on Enter, clears the field and keeps the focus there', async () => {
      type('Mi prude il gomito');
      expect(press().defaultPrevented).toBeTrue();
      await settle();
      expect(store.send).toHaveBeenCalledOnceWith('Mi prude il gomito');
      expect(field().value).toBe('');
      expect(document.activeElement).toBe(field());
    });

    it('returns the focus to the field after a click on the button', async () => {
      type('gomito');
      button('Invia').focus();
      button('Invia').click();
      await settle();
      expect(store.send).toHaveBeenCalledTimes(1);
      expect(document.activeElement).toBe(field());
    });

    it('leaves Shift+Enter and text composition to the browser', () => {
      type('gomito');
      expect(press({ shiftKey: true }).defaultPrevented).toBeFalse();
      expect(press({ isComposing: true }).defaultPrevented).toBeFalse();
      expect(store.send).not.toHaveBeenCalled();
    });

    it('does not send blank text', () => {
      type('  \n ');
      press();
      expect(store.send).not.toHaveBeenCalled();
      expect(button('Invia').disabled).toBeTrue();
    });

    it('keeps the draft while the doctor is busy', () => {
      type('E poi il ginocchio');
      store.streaming.set(true);
      fixture.detectChanges();
      press();
      expect(store.send).not.toHaveBeenCalled();
      expect(field().value).toBe('E poi il ginocchio');
      expect(field().disabled).toBeFalse();
    });

    it('restores the draft when the message is not delivered', async () => {
      store.send.and.resolveTo(false);
      type('gomito');
      press();
      await settle();
      expect(field().value).toBe('gomito');
    });

    it('does not lose what was typed in the meantime when it restores the draft', async () => {
      let resolveSend!: (delivered: boolean) => void;
      store.send.and.returnValue(new Promise<boolean>((resolve) => (resolveSend = resolve)));
      type('gomito');
      press();
      type('ginocchio');
      resolveSend(false);
      await settle();
      expect(field().value).toBe('gomito\nginocchio');
    });
  });

  describe('dialogue', () => {
    it('never interprets the patient text as HTML', () => {
      const text = '<img src=x onerror=alert(1)> <b>gomito</b>';
      store.messages.set([GREETING, { role: 'patient', text }]);
      fixture.detectChanges();
      const line = find('.line--patient');
      expect(line.querySelector('img, b')).toBeNull();
      expect(line.textContent).toContain(text);
    });

    it('renders the doctor text as HTML', () => {
      store.messages.set([{ role: 'doctor', text: '<h4>Quadro clinico</h4>' }]);
      fixture.detectChanges();
      expect(find('.reply h4').textContent).toBe('Quadro clinico');
    });

    it('marks only serious replies as out of character', () => {
      store.messages.set([GREETING, { role: 'doctor', text: '<p>Chiami il 112.</p>', serious: true }]);
      fixture.detectChanges();
      const serious = page.querySelectorAll('.line--serious');
      expect(serious.length).toBe(1);
      expect(serious[0].textContent).toContain('Fuori dalla commedia');
      expect(serious[0].textContent).toContain('Chiami il 112.');
    });

    it('shows the wait for the first word, then the cursor', () => {
      store.streaming.set(true);
      store.messages.set([GREETING, { role: 'patient', text: 'gomito' }, { role: 'doctor', text: '' }]);
      fixture.detectChanges();
      expect(find('.waiting')).not.toBeNull();

      store.messages.set([GREETING, { role: 'patient', text: 'gomito' }, { role: 'doctor', text: '<p>Ahi' }]);
      fixture.detectChanges();
      expect(find('.waiting')).toBeNull();
      expect(page.querySelectorAll('.reply--streaming').length).toBe(1);
      expect(getComputedStyle(find('.reply--streaming p'), '::after').content).toBe('""');

      store.streaming.set(false);
      fixture.detectChanges();
      expect(find('.reply--streaming')).toBeNull();
    });

    it('announces the reply once, when it is complete', () => {
      const live = () => find('.announcement').textContent!.trim();
      store.streaming.set(true);
      store.messages.set([GREETING, { role: 'doctor', text: '<p>Si sie' }]);
      fixture.detectChanges();
      expect(live()).toBe('Il Dottore sta rispondendo.');

      store.messages.set([GREETING, { role: 'doctor', text: '<p>Si sieda.</p><p>Anzi &amp; no.</p>' }]);
      store.streaming.set(false);
      fixture.detectChanges();
      expect(live()).toBe('Il Dottore: Si sieda. Anzi & no.');
      expect(find('.announcement').getAttribute('aria-live')).toBe('polite');
      expect(find('.libretto').closest('[aria-live]')).toBeNull();
    });

    it('does not announce an old reply again after a failure', () => {
      store.error.set('Il Dottore è svenuto.');
      fixture.detectChanges();
      expect(find('.announcement').textContent!.trim()).toBe('');
      expect(find('[role=alert]').textContent).toContain('Il Dottore è svenuto.');
    });
  });

  describe('scrolling', () => {
    const libretto = () => find('.libretto');
    const atEnd = () => libretto().scrollHeight - libretto().scrollTop - libretto().clientHeight < 2;
    const say = (paragraphs: number) => {
      store.messages.set([{ role: 'doctor', text: '<p>Ahimè.</p>'.repeat(paragraphs) }]);
      fixture.detectChanges();
    };
    const scrollTo = (top: number) => {
      libretto().scrollTop = top;
      libretto().dispatchEvent(new Event('scroll'));
    };

    beforeEach(() => {
      // The page itself must not scroll, whatever the size of the test window.
      page.style.cssText = 'display: block; height: 0; min-height: 0; overflow: hidden';
      libretto().style.cssText = 'height: 200px; max-height: 200px; overflow: auto';
      say(30);
    });

    it('follows the text while the reader is at the end', () => {
      scrollTo(libretto().scrollHeight);
      say(40);
      expect(atEnd()).toBeTrue();
    });

    it('follows inside the router, where only signals refresh the page', async () => {
      const harness = await RouterTestingHarness.create('/consulto');
      page = harness.routeNativeElement!;
      page.style.cssText = 'display: block; height: 0; min-height: 0; overflow: hidden';
      libretto().style.cssText = 'height: 200px; max-height: 200px; overflow: auto';
      scrollTo(libretto().scrollHeight);
      harness.detectChanges();
      store.messages.set([{ role: 'doctor', text: '<p>Ahimè.</p>'.repeat(50) }]);
      harness.detectChanges();
      expect(atEnd()).toBeTrue();
    });

    it('stays put when the reader has scrolled up', () => {
      scrollTo(50);
      say(40);
      expect(libretto().scrollTop).toBe(50);
    });

    it('lets go at the first small movement upwards', () => {
      scrollTo(libretto().scrollHeight);
      const top = libretto().scrollTop - 8;
      scrollTo(top);
      say(40);
      expect(libretto().scrollTop).toBe(top);
    });

    it('is not misled by a scroll event that arrives after the text has grown', () => {
      scrollTo(libretto().scrollHeight);
      libretto().append('Ahimè. '.repeat(500));
      libretto().dispatchEvent(new Event('scroll'));
      say(40);
      expect(atEnd()).toBeTrue();
    });

    it('goes back to the end when the patient sends', async () => {
      scrollTo(50);
      type('gomito');
      press();
      say(40);
      await settle();
      expect(atEnd()).toBeTrue();
    });
  });

  describe('gauge', () => {
    const readout = () => find('.dial__readout').textContent;

    it('rests on 100 without claiming a score before the first measurement', () => {
      expect(find('.needle').style.getPropertyValue('--rotation')).toBe('0deg');
      expect(find('app-gauge').getAttribute('aria-hidden')).toBe('true');
      expect(readout()).not.toMatch(/\d/);
    });

    it('shows the first score without a comparison', () => {
      store.scores.set([58]);
      fixture.detectChanges();
      expect(readout()).toContain('58/100');
      expect(readout()).not.toContain('Era');
      expect(find('app-gauge').getAttribute('aria-hidden')).toBeNull();
    });

    it('recalls the real first score from the second one on', () => {
      store.scores.set([58, 33, 12]);
      fixture.detectChanges();
      expect(readout()).toContain('12/100');
      expect(readout()).toContain('Era 58 al primo messaggio');
    });

    it('says when it is measuring', () => {
      store.scores.set([58, 33]);
      store.measuring.set(true);
      fixture.detectChanges();
      expect(readout()).toContain('Misura in corso');
    });
  });

  it('lists the patient record, or says it is still empty', () => {
    expect(find('.record').textContent).toContain('Ancora bianca');
    store.record.set({ Età: '29 anni', 'Attività fisica': 'Camminata' });
    fixture.detectChanges();
    expect(Array.from(page.querySelectorAll('dt'), (el) => el.textContent)).toEqual(['Età', 'Attività fisica']);
    expect(Array.from(page.querySelectorAll('dd'), (el) => el.textContent)).toEqual(['29 anni', 'Camminata']);
  });

  describe('verdict', () => {
    const verdict = () => button('Ascolta il verdetto');

    it('is disabled until a measurement is available', () => {
      expect(verdict().disabled).toBeTrue();
      store.scores.set([64]);
      store.measuring.set(true);
      fixture.detectChanges();
      expect(verdict().disabled).toBeTrue();
    });

    it('leads to the referto once ready', () => {
      const navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
      store.scores.set([64]);
      fixture.detectChanges();
      verdict().click();
      expect(String(navigate.calls.mostRecent().args[0])).toBe('/referto');
    });

    it('becomes the main action from the fourth score', () => {
      store.scores.set([64, 41, 17]);
      fixture.detectChanges();
      expect(verdict().classList).toContain('btn--quiet');
      expect(button('Invia').classList).not.toContain('btn--quiet');
      store.scores.set([64, 41, 17, 3]);
      fixture.detectChanges();
      expect(verdict().classList).not.toContain('btn--quiet');
      expect(button('Invia').classList).toContain('btn--quiet');
    });
  });

  it('does not push the verdict after a serious reply', () => {
    store.scores.set([64, 41, 17, 3]);
    store.messages.set([GREETING, { role: 'doctor', text: '<p>Chiami il 112.</p>', serious: true }]);
    fixture.detectChanges();
    expect(button('Ascolta il verdetto').classList).toContain('btn--quiet');
    expect(button('Invia').classList).not.toContain('btn--quiet');
  });

  describe('restart', () => {
    it('resets the consultation and the draft', async () => {
      type('gomito');
      button('Ricomincia').click();
      await settle();
      expect(store.reset).toHaveBeenCalledTimes(1);
      expect(field().value).toBe('');
    });

    it('keeps the draft when the reset fails', async () => {
      store.reset.and.resolveTo(false);
      type('gomito');
      button('Ricomincia').click();
      await settle();
      expect(field().value).toBe('gomito');
    });

    it('is not available while the store would refuse it', () => {
      store.painting.set(true);
      fixture.detectChanges();
      expect(button('Ricomincia').disabled).toBeTrue();
    });
  });

  it('always shows that this is not medical advice', () => {
    expect(find('.disclaimer').textContent).toContain('non un consiglio medico');
  });
});
