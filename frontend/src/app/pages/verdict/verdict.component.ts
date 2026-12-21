import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ConsultationStore } from '../../core/consultation.store';
import { zoneFor } from '../../core/zones';
import { GaugeComponent } from '../../shared/gauge/gauge.component';

@Component({
  selector: 'app-verdict',
  standalone: true,
  imports: [GaugeComponent, RouterLink],
  templateUrl: './verdict.component.html',
  styleUrl: './verdict.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sheet' },
})
export class VerdictComponent {
  protected readonly store = inject(ConsultationStore);
  private readonly router = inject(Router);

  protected readonly zone = computed(() => zoneFor(this.store.score() ?? 0));
  protected readonly messageCount = computed(() => {
    const count = this.store.scores().length;
    return count === 1 ? '1 messaggio' : `${count} messaggi`;
  });
  protected readonly history = computed(() => this.store.scores().join(', '));

  // store.error is shared with the consulto: each action keeps only the message it caused.
  protected readonly portraitError = signal<string | null>(null);
  protected readonly resetError = signal<string | null>(null);
  private resetting = false;

  constructor() {
    // A measurement still in progress would discard the portrait, so painting waits for the verdict.
    effect(
      () => {
        if (this.store.verdictReady()) untracked(() => this.paint());
      },
      { allowSignalWrites: true },
    );
  }

  protected async paint(): Promise<void> {
    this.portraitError.set(null);
    if (this.store.portrait()) return;
    await this.store.paintPortrait();
    if (!this.store.portrait()) this.portraitError.set(this.store.error());
  }

  protected onImageError(): void {
    this.portraitError.set('Il ritratto si è perso per strada. Riprovate.');
  }

  protected async startOver(): Promise<void> {
    if (this.resetting) return;
    this.resetting = true;
    this.resetError.set(null);
    const cleared = await this.store.reset();
    this.resetting = false;
    if (cleared) await this.router.navigateByUrl('/');
    else this.resetError.set(this.store.error());
  }
}
