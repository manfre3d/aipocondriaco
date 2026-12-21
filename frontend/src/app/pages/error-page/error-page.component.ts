import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GaugeComponent } from '../../shared/gauge/gauge.component';

@Component({
  selector: 'app-error-page',
  standalone: true,
  imports: [RouterLink, GaugeComponent],
  templateUrl: './error-page.component.html',
  styleUrl: './error-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'sheet' },
})
export class ErrorPageComponent {}
