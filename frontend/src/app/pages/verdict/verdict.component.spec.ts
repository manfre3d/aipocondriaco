import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ConsultationStore } from '../../core/consultation.store';
import { Portrait } from '../../core/models';
import { VerdictComponent } from './verdict.component';

const PORTRAIT: Portrait = { image_url: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', title: 'Sindrome del gomito ribelle', description: 'Un individuo alto.' };

describe('VerdictComponent', () => {
  const scores = signal<number[]>([]);
  const portrait = signal<Portrait | null>(null);
  const painting = signal(false);
  const verdictReady = signal(false);
  const error = signal<string | null>(null);
  let paintPortrait: jasmine.Spy;
  let reset: jasmine.Spy;
  let navigate: jasmine.Spy;
  let fixture: ComponentFixture<VerdictComponent>;

  const page = () => fixture.nativeElement as HTMLElement;
  const text = () => page().textContent?.replace(/\s+/g, ' ') ?? '';
  const button = (label: string) =>
    Array.from(page().querySelectorAll('button')).find((el) => el.textContent?.trim() === label);
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const open = async (values: number[], ready = values.length > 0) => {
    scores.set(values);
    verdictReady.set(ready);
    fixture = TestBed.createComponent(VerdictComponent);
    await settle();
  };

  beforeEach(() => {
    portrait.set(null);
    painting.set(false);
    error.set(null);
    paintPortrait = jasmine.createSpy('paintPortrait').and.callFake(async () => portrait.set(PORTRAIT));
    reset = jasmine.createSpy('reset').and.resolveTo(true);
    const store = {
      scores, portrait, painting, verdictReady, error, paintPortrait, reset,
      score: () => scores().at(-1) ?? null,
    };
    TestBed.configureTestingModule({
      imports: [VerdictComponent],
      providers: [provideRouter([]), { provide: ConsultationStore, useValue: store }],
    });
    navigate = spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
  });

  it('shows the last score, its zone and every measurement', async () => {
    await open([64, 41, 17, 3]);
    expect(page().querySelector('.score')?.textContent).toBe('3/100');
    expect(page().querySelector('.zone')?.textContent).toBe('Spacciato');
    expect(text()).toContain('dopo 4 messaggi');
    expect(text()).toContain('Salute per messaggio: 64, 41, 17, 3.');
    expect(page().querySelector('app-gauge svg')?.getAttribute('aria-label')).toContain('3 su 100');
  });

  it('uses the singular after one message', async () => {
    await open([82]);
    expect(page().querySelector('h1')?.textContent).toMatch(/dopo 1 messaggio$/);
    expect(page().querySelector('.zone')?.textContent).toBe('Florido');
    expect(text()).toContain('Salute per messaggio: 82.');
  });

  it('treats zero as a score', async () => {
    await open([0]);
    expect(page().querySelector('.score')?.textContent).toBe('0/100');
  });

  it('leads to the consultation when nothing was measured', async () => {
    await open([]);
    expect(page().querySelector('h1')).not.toBeNull();
    expect(page().querySelector('a')?.getAttribute('href')).toBe('/consulto');
    expect(page().querySelector('app-gauge')).toBeNull();
    expect(paintPortrait).not.toHaveBeenCalled();
  });

  it('paints the portrait on entry', async () => {
    await open([3]);
    expect(paintPortrait).toHaveBeenCalledTimes(1);
    expect(page().querySelector('img')?.getAttribute('src')).toBe(PORTRAIT.image_url);
    expect(text()).toContain(PORTRAIT.title);
    expect(text()).toContain(PORTRAIT.description);
  });

  it('waits for a measurement in progress before painting', async () => {
    await open([64], false);
    expect(paintPortrait).not.toHaveBeenCalled();
    verdictReady.set(true);
    await settle();
    expect(paintPortrait).toHaveBeenCalledTimes(1);
  });

  it('holds the reset while the portrait is being painted', async () => {
    paintPortrait.and.callFake(() => {
      painting.set(true);
      return new Promise(() => {});
    });
    await open([3]);
    expect(text()).toContain('Il ritrattista è al lavoro');
    expect(button('Nuovo consulto')?.disabled).toBeTrue();
  });

  it('reports a failed portrait and lets the reader retry', async () => {
    paintPortrait.and.callFake(async () => error.set('Pennelli posati.'));
    await open([3]);
    expect(text()).toContain('Pennelli posati.');

    paintPortrait.and.callFake(async () => {
      error.set(null);
      portrait.set(PORTRAIT);
    });
    button('Richiamate il ritrattista')?.click();
    await settle();
    expect(text()).not.toContain('Pennelli posati.');
    expect(page().querySelector('img')).not.toBeNull();
  });

  it('offers to reload an image that does not load', async () => {
    await open([3]);
    page().querySelector('img')?.dispatchEvent(new Event('error'));
    await settle();
    expect(page().querySelector('img')).toBeNull();

    button('Richiamate il ritrattista')?.click();
    await settle();
    expect(page().querySelector('img')).not.toBeNull();
    expect(paintPortrait).toHaveBeenCalledTimes(1);
  });

  it('goes home once the consultation is cleared', async () => {
    await open([3]);
    button('Nuovo consulto')?.click();
    await settle();
    expect(navigate).toHaveBeenCalledOnceWith('/');
  });

  it('stays on the page and explains when the reset fails', async () => {
    reset.and.callFake(async () => {
      error.set('Riprovate.');
      return false;
    });
    await open([3]);
    button('Nuovo consulto')?.click();
    await settle();
    expect(navigate).not.toHaveBeenCalled();
    expect(page().querySelector('.reset-error')?.textContent).toContain('Riprovate.');
    expect(page().querySelector('.score')).not.toBeNull();
  });

  it('does not blame the reset or the portrait for an earlier error', async () => {
    portrait.set(PORTRAIT);
    paintPortrait.and.resolveTo();
    error.set('Il Dottore è svenuto.');
    await open([3]);
    expect(text()).not.toContain('Il Dottore è svenuto.');
  });
});
