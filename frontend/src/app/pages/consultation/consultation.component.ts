import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewChild,
  afterRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, Scroll } from '@angular/router';
import { filter } from 'rxjs';
import { ConsultationStore } from '../../core/consultation.store';
import { zoneFor } from '../../core/zones';
import { GaugeComponent } from '../../shared/gauge/gauge.component';

const SCORES_FOR_VERDICT = 4;
const END_TOLERANCE = 2;

@Component({
  selector: 'app-consultation',
  standalone: true,
  imports: [RouterLink, GaugeComponent],
  templateUrl: './consultation.component.html',
  styleUrl: './consultation.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:scroll)': 'trackReader()', '(window:resize)': 'keepEnd()' },
})
export class ConsultationComponent {
  protected readonly store = inject(ConsultationStore);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  @ViewChild('libretto', { static: true }) private readonly libretto!: ElementRef<HTMLElement>;
  @ViewChild('field', { static: true }) private readonly field!: ElementRef<HTMLTextAreaElement>;

  protected readonly draft = signal('');
  protected readonly canSend = computed(() => !!this.draft().trim() && !this.store.busy());
  protected readonly canReset = computed(() => !this.store.busy() && !this.store.painting());
  protected readonly verdictDue = computed(
    () => this.store.scores().length >= SCORES_FOR_VERDICT && !this.store.suspended(),
  );
  protected readonly recordEntries = computed(() => Object.entries(this.store.record()));

  protected readonly gaugeCaption = computed(() => {
    const scores = this.store.scores();
    if (this.store.measuring()) return 'Misura in corso';
    if (scores.length === 0) return 'In attesa del primo sintomo';
    return scores.length === 1 ? zoneFor(scores[0]).name : `Era ${scores[0]} al primo messaggio`;
  });

  /** Read by screen readers in place of the dialogue, which changes at every streamed fragment. */
  protected readonly announcement = computed(() => {
    if (this.store.streaming()) return 'Il Dottore sta rispondendo.';
    const last = this.store.messages().at(-1);
    if (this.store.error() || last?.role !== 'doctor') return '';
    return `Il Dottore${last.serious ? ', fuori dalla commedia' : ''}: ${plainText(last.text)}`;
  });

  private following = this.store.messages().length > 1;
  private readerPosition = 0;

  constructor() {
    this.store.clearError();
    afterRender(() => {
      this.trackReader();
      this.keepEnd();
    });
    document.fonts.ready.then(() => this.keepEnd());
    // The router scrolls to the top right after this event, a saved consultation resumes from its end.
    inject(Router)
      .events.pipe(filter((event) => event instanceof Scroll), takeUntilDestroyed())
      .subscribe(() => queueMicrotask(() => this.keepEnd()));
  }

  protected onEnter(event: Event): void {
    const { shiftKey, isComposing } = event as KeyboardEvent;
    if (shiftKey || isComposing) return;
    event.preventDefault();
    this.send();
  }

  protected async send(): Promise<void> {
    if (!this.canSend()) return;
    const text = this.draft();
    this.draft.set('');
    this.following = true;
    this.field.nativeElement.focus();
    if (!(await this.store.send(text))) {
      this.draft.update((typedMeanwhile) => (typedMeanwhile ? `${text}\n${typedMeanwhile}` : text));
    }
  }

  protected async restart(): Promise<void> {
    if (!(await this.store.reset())) return;
    this.draft.set('');
    this.field.nativeElement.focus();
  }

  /**
   * On wide screens the libretto scrolls, on small ones the page does: the other never moves.
   * Only a movement upwards lets go of the end, because streamed text can grow before its scroll event arrives.
   */
  protected trackReader(): void {
    const { scrollHeight, scrollTop, clientHeight } = this.libretto.nativeElement;
    const pageBelow = this.host.nativeElement.getBoundingClientRect().bottom - window.innerHeight;
    const below = Math.max(scrollHeight - scrollTop - clientHeight, pageBelow);
    const position = scrollTop + window.scrollY;

    if (below < END_TOLERANCE) this.following = true;
    else if (position < this.readerPosition) this.following = false;
    this.readerPosition = position;
  }

  protected keepEnd(): void {
    if (!this.following) return;
    const libretto = this.libretto.nativeElement;
    libretto.scrollTop = libretto.scrollHeight;
    this.host.nativeElement.scrollIntoView({ block: 'end' });
    this.readerPosition = libretto.scrollTop + window.scrollY;
  }
}

function plainText(html: string): string {
  const spaced = html.replace(/></g, '> <');
  const text = new DOMParser().parseFromString(spaced, 'text/html').body.textContent ?? '';
  return text.replace(/\s+/g, ' ').trim();
}
