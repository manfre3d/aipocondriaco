import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ConsultationApi } from './consultation.api';
import { Message, PatientRecord, Portrait } from './models';

const STORAGE_KEY = 'aipocondriaco.consulto';
const GREETING: Message = {
  role: 'doctor',
  text: '<p>Buongiorno. Ho già un brutto presentimento. Mi dica tutto: età, abitudini, il sintomo più piccolo che ha notato. Soprattutto quello.</p>',
};

interface Snapshot {
  messages: Message[];
  scores: number[];
  record: PatientRecord;
  portrait: Portrait | null;
}

/** State of the consultation, shared by the consulto and referto pages and kept across reloads. */
@Injectable({ providedIn: 'root' })
export class ConsultationStore {
  private readonly api = inject(ConsultationApi);
  private readonly saved = readSnapshot();

  private readonly _messages = signal<Message[]>(this.saved?.messages ?? [GREETING]);
  private readonly _scores = signal<number[]>(this.saved?.scores ?? []);
  private readonly _record = signal<PatientRecord>(this.saved?.record ?? {});
  private readonly _portrait = signal<Portrait | null>(this.saved?.portrait ?? null);
  private readonly _streaming = signal(false);
  private readonly _measuring = signal(false);
  private readonly _painting = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly messages = this._messages.asReadonly();
  readonly scores = this._scores.asReadonly();
  readonly record = this._record.asReadonly();
  readonly portrait = this._portrait.asReadonly();
  /** The doctor is replying: the last message is his, possibly still empty. */
  readonly streaming = this._streaming.asReadonly();
  /** The reply is complete, score and patient record are being updated. */
  readonly measuring = this._measuring.asReadonly();
  readonly painting = this._painting.asReadonly();
  readonly error = this._error.asReadonly();

  readonly busy = computed(() => this._streaming() || this._measuring());
  /** Null until the first measurement. */
  readonly score = computed(() => this._scores().at(-1) ?? null);
  /** A serious reply ends the comedy until reset. */
  readonly suspended = computed(() => this._messages().some((message) => message.serious));
  readonly verdictReady = computed(() => this._scores().length > 0 && !this.busy());

  /** Resolves to false when the message could not be delivered, so the page can restore the draft. */
  async send(text: string): Promise<boolean> {
    const message = text.trim();
    if (!message || this.busy()) return false;

    const previous = this._messages();
    this._error.set(null);
    this._messages.set([...previous, { role: 'patient', text: message }, { role: 'doctor', text: '' }]);
    this._streaming.set(true);

    try {
      await this.receiveReply(message);
    } catch {
      this._messages.set(previous);
      this._error.set('Il Dottore è svenuto prima di rispondere. Riprovate.');
      return false;
    } finally {
      this._streaming.set(false);
    }

    this.save();
    if (!this._messages().at(-1)?.serious) {
      await this.measure();
      this.save();
    }
    return true;
  }

  /** The error belongs to the page that caused it: a page that opens starts without one. */
  clearError(): void {
    this._error.set(null);
  }

  async paintPortrait(): Promise<void> {
    if (this._portrait() || this._painting()) return;
    this._error.set(null);
    this._painting.set(true);
    try {
      this._portrait.set(await firstValueFrom(this.api.getPortrait()));
      this.save();
    } catch {
      this._error.set('Il ritrattista ha posato i pennelli. Riprovate.');
    } finally {
      this._painting.set(false);
    }
  }

  async reset(): Promise<boolean> {
    if (this.busy() || this._painting()) return false;
    this._error.set(null);
    try {
      await firstValueFrom(this.api.reset());
    } catch {
      this._error.set('Il Dottore si rifiuta di dimenticarvi. Riprovate.');
      return false;
    }
    this._messages.set([GREETING]);
    this._scores.set([]);
    this._record.set({});
    this._portrait.set(null);
    localStorage.removeItem(STORAGE_KEY);
    return true;
  }

  private async receiveReply(message: string): Promise<void> {
    const showAtOnce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let reply: Message = { role: 'doctor', text: '' };

    for await (const event of this.api.streamReply(message, this.suspended())) {
      reply = 'delta' in event ? { ...reply, text: reply.text + event.delta } : { ...reply, serious: true };
      if (!showAtOnce) this.replaceLastMessage(reply);
    }
    this.replaceLastMessage(reply);
  }

  private replaceLastMessage(message: Message): void {
    this._messages.update((messages) => [...messages.slice(0, -1), message]);
  }

  private async measure(): Promise<void> {
    this._measuring.set(true);
    this._portrait.set(null);
    try {
      const score = await firstValueFrom(this.api.getHealthScore());
      this._scores.update((scores) => [...scores, score]);
      this._record.set(await firstValueFrom(this.api.getPatientRecord()));
    } catch {
      this._error.set('Il misuratore si è inceppato. Il consulto può continuare.');
    } finally {
      this._measuring.set(false);
    }
  }

  private save(): void {
    const snapshot: Snapshot = {
      messages: this._messages(),
      scores: this._scores(),
      record: this._record(),
      portrait: this._portrait(),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Generated portraits are base64 and can exceed the quota: the page can ask for a new one.
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...snapshot, portrait: null }));
    }
  }
}

function readSnapshot(): Snapshot | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    return null;
  }
}
