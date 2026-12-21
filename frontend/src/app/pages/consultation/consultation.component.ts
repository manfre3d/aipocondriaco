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
import { RouterLink } from '@angular/router';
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
  host: { '(window:resize)': 'keepEnd()' },
})
export class ConsultationComponent {
  protected readonly store = inject(ConsultationStore);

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

  /** Only a movement upwards lets go of the end, because streamed text can grow before its scroll event arrives. */
  protected trackReader(): void {
    const { scrollHeight, scrollTop, clientHeight } = this.libretto.nativeElement;
    if (scrollHeight - scrollTop - clientHeight < END_TOLERANCE) this.following = true;
    else if (scrollTop < this.readerPosition) this.following = false;
    this.readerPosition = scrollTop;
  }

  protected keepEnd(): void {
    if (!this.following) return;
    const libretto = this.libretto.nativeElement;
    libretto.scrollTop = libretto.scrollHeight;
    this.readerPosition = libretto.scrollTop;
  }
}

function plainText(html: string): string {
  const spaced = html.replace(/></g, '> <');
  const text = new DOMParser().parseFromString(spaced, 'text/html').body.textContent ?? '';
  return text.replace(/\s+/g, ' ').trim();
}
